import express from 'express';
import dotenv from 'dotenv';
import multer from 'multer';
import path from 'path';
import {
  createReport,
  deleteReportById,
  getReportDetail,
  getReportOwnership,
  getReportPhoto,
  getReportStats,
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  type IssueCategory,
  type IssuePriority,
  type IssueStatus,
  listAllUsers,
  listReports,
  toggleReportConfirmation,
  updateReportByAdmin,
  updateReportByOwner,
  updateUserProfile,
  updateUserRole,
} from './src/db/queries.ts';
import {
  ensureSchemaReady,
  verifyDatabaseConnection,
} from './src/db/schema-init.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAdmin,
  requireAuth,
} from './src/middleware/auth.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('etag', false);
app.use(express.json({ limit: '1mb' }));

// Prevent browser/proxy caching of user-scoped API responses across account switches
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('Vary', 'Authorization');
  next();
});

app.get('/api/health', async (_req, res) => {
  try {
    const ok = await verifyDatabaseConnection();
    res.json({ ok, database: ok ? 'connected' : 'unavailable' });
  } catch {
    res.status(503).json({ ok: false, database: 'unavailable' });
  }
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

function detectAllowedImageMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

function isReportCreator(
  reportOwner: { userId: number | null; userUid: string | null },
  dbUser: { id: number; uid: string }
): boolean {
  return (
    reportOwner.userId === dbUser.id && reportOwner.userUid === dbUser.uid
  );
}

// Current user session & profile
app.get('/api/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.dbUser });
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { displayName, neighborhood } = req.body ?? {};
    if (
      typeof displayName !== 'string' ||
      displayName.trim().length < 2 ||
      displayName.trim().length > 80
    ) {
      return res
        .status(400)
        .json({ error: 'Display name must be between 2 and 80 characters.' });
    }
    const cleanNeighborhood =
      typeof neighborhood === 'string' ? neighborhood.trim().slice(0, 100) : '';

    const updated = await updateUserProfile(
      req.dbUser!.id,
      displayName,
      cleanNeighborhood
    );
    res.json({ user: updated });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to update profile';
    res.status(500).json({ error: message });
  }
});

// Public community stats (or mine=true scoped strictly to authenticated user)
app.get('/api/stats', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const mine = req.query.mine === 'true';
    if (mine) {
      if (!req.dbUser) {
        return res
          .status(401)
          .json({ error: 'Sign in to view your personal report statistics.' });
      }
      const stats = await getReportStats({
        userId: req.dbUser.id,
        userUid: req.dbUser.uid,
      });
      return res.json(stats);
    }

    const stats = await getReportStats();
    res.json(stats);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to fetch statistics';
    res.status(500).json({ error: message });
  }
});

// Strictly authenticated personal dashboard statistics
app.get('/api/stats/mine', requireAuth, async (req: AuthRequest, res) => {
  try {
    const stats = await getReportStats({
      userId: req.dbUser!.id,
      userUid: req.dbUser!.uid,
    });
    res.json(stats);
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : 'Failed to fetch personal statistics';
    res.status(500).json({ error: message });
  }
});

// Strictly authenticated My Reports list endpoint
app.get('/api/reports/mine', requireAuth, async (req: AuthRequest, res) => {
  try {
    const search =
      typeof req.query.search === 'string' ? req.query.search : undefined;
    const category =
      typeof req.query.category === 'string' ? req.query.category : undefined;
    const status =
      typeof req.query.status === 'string' ? req.query.status : undefined;

    const items = await listReports({
      search,
      category,
      status,
      userId: req.dbUser!.id,
      userUid: req.dbUser!.uid,
      viewerId: req.dbUser!.id,
      viewerUid: req.dbUser!.uid,
      viewerRole: req.dbUser!.role,
    });

    res.json({ reports: items });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to load your reports';
    res.status(500).json({ error: message });
  }
});

// Strictly authenticated My Report detail endpoint (blocks accessing another user's report)
app.get('/api/reports/mine/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'Invalid report ID.' });
    }

    const owner = await getReportOwnership(reportId);
    if (!owner) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    if (!isReportCreator(owner, req.dbUser!) && req.dbUser!.role !== 'admin') {
      return res.status(403).json({
        error: 'You are not authorized to access another user\'s report.',
      });
    }

    const detail = await getReportDetail(reportId, {
      id: req.dbUser!.id,
      uid: req.dbUser!.uid,
      role: req.dbUser!.role,
    });

    res.json({ report: detail });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to load report';
    res.status(500).json({ error: message });
  }
});

// List public community reports (or mine=true strictly scoped to authenticated user)
app.get('/api/reports', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const search =
      typeof req.query.search === 'string' ? req.query.search : undefined;
    const category =
      typeof req.query.category === 'string' ? req.query.category : undefined;
    const status =
      typeof req.query.status === 'string' ? req.query.status : undefined;
    const mine = req.query.mine === 'true';

    if (mine && !req.dbUser) {
      return res
        .status(401)
        .json({ error: 'Sign in to view your submitted reports.' });
    }

    const items = await listReports({
      search,
      category,
      status,
      userId: mine ? req.dbUser!.id : undefined,
      userUid: mine ? req.dbUser!.uid : undefined,
      viewerId: req.dbUser?.id,
      viewerUid: req.dbUser?.uid,
      viewerRole: req.dbUser?.role,
    });

    res.json({ reports: items });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to load reports';
    res.status(500).json({ error: message });
  }
});

// Report detail with audit timeline (if ?mine=true, strictly enforces creator ownership)
app.get('/api/reports/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'Invalid report ID.' });
    }

    const mineOnly = req.query.mine === 'true';
    if (mineOnly) {
      if (!req.dbUser) {
        return res
          .status(401)
          .json({ error: 'Sign in to view your submitted report.' });
      }
      const owner = await getReportOwnership(reportId);
      if (!owner) {
        return res.status(404).json({ error: 'Report not found.' });
      }
      if (!isReportCreator(owner, req.dbUser) && req.dbUser.role !== 'admin') {
        return res.status(403).json({
          error: 'You are not authorized to access another user\'s report.',
        });
      }
    }

    const detail = await getReportDetail(reportId, {
      id: req.dbUser?.id,
      uid: req.dbUser?.uid,
      role: req.dbUser?.role,
    });
    if (!detail) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    res.json({ report: detail });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to load report';
    res.status(500).json({ error: message });
  }
});

// Serve stored uploaded photo safely
app.get('/api/reports/:id/photo', async (req, res) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).send('Invalid report ID');
    }

    const photo = await getReportPhoto(reportId);
    if (!photo) {
      return res.status(404).send('Photo not found');
    }

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    const contentType = allowed.includes(photo.mimeType)
      ? photo.mimeType
      : 'application/octet-stream';

    const buffer = Buffer.from(photo.dataBase64, 'base64');
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch {
    res.status(500).send('Unable to load photo');
  }
});

// Submit a new community issue report (always saved with creator's authenticated user ID & UID)
app.post(
  '/api/reports',
  requireAuth,
  (req, res, next) => {
    upload.single('photo')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          return res
            .status(400)
            .json({ error: 'Photo must be 5 MB or smaller.' });
        }
        return res.status(400).json({ error: 'Invalid photo upload.' });
      }
      next();
    });
  },
  async (req: AuthRequest, res) => {
    try {
      const { title, category, location, description, priority } = req.body ?? {};

      if (
        typeof title !== 'string' ||
        title.trim().length < 4 ||
        title.trim().length > 140
      ) {
        return res
          .status(400)
          .json({ error: 'Title must be between 4 and 140 characters.' });
      }

      if (!ISSUE_CATEGORIES.includes(category as IssueCategory)) {
        return res.status(400).json({ error: 'Please select a valid category.' });
      }

      if (
        typeof location !== 'string' ||
        location.trim().length < 3 ||
        location.trim().length > 160
      ) {
        return res
          .status(400)
          .json({ error: 'Location must be between 3 and 160 characters.' });
      }

      if (
        typeof description !== 'string' ||
        description.trim().length < 10 ||
        description.trim().length > 2000
      ) {
        return res.status(400).json({
          error: 'Description must be between 10 and 2000 characters.',
        });
      }

      const validPriority: IssuePriority = ISSUE_PRIORITIES.includes(
        priority as IssuePriority
      )
        ? (priority as IssuePriority)
        : 'Normal';

      let photoPayload: { mimeType: string; dataBase64: string } | undefined;
      if (req.file) {
        const detectedMime = detectAllowedImageMime(req.file.buffer);
        if (!detectedMime) {
          return res.status(400).json({
            error: 'Only JPEG, PNG, or WebP images are supported.',
          });
        }
        photoPayload = {
          mimeType: detectedMime,
          dataBase64: req.file.buffer.toString('base64'),
        };
      }

      const created = await createReport({
        userId: req.dbUser!.id,
        userUid: req.dbUser!.uid,
        reporterName: req.dbUser!.displayName,
        title: title.trim(),
        category: category as IssueCategory,
        location: location.trim(),
        description: description.trim(),
        priority: validPriority,
        photo: photoPayload,
      });

      res.status(201).json({ report: created });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to create report';
      res.status(500).json({ error: message });
    }
  }
);

// Prevent community users from modifying another user's report
async function handleOwnerReportUpdate(req: AuthRequest, res: express.Response) {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'Invalid report ID.' });
    }

    const owner = await getReportOwnership(reportId);
    if (!owner) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    if (!isReportCreator(owner, req.dbUser!)) {
      return res.status(403).json({
        error: 'You are not authorized to modify another user\'s report.',
      });
    }

    if (owner.status !== 'Reported') {
      return res.status(403).json({
        error: 'Reports cannot be modified after administrator triage has started.',
      });
    }

    const { title, category, location, description, priority } = req.body ?? {};

    if (
      title !== undefined &&
      (typeof title !== 'string' ||
        title.trim().length < 4 ||
        title.trim().length > 140)
    ) {
      return res
        .status(400)
        .json({ error: 'Title must be between 4 and 140 characters.' });
    }

    if (
      category !== undefined &&
      !ISSUE_CATEGORIES.includes(category as IssueCategory)
    ) {
      return res.status(400).json({ error: 'Please select a valid category.' });
    }

    if (
      location !== undefined &&
      (typeof location !== 'string' ||
        location.trim().length < 3 ||
        location.trim().length > 160)
    ) {
      return res
        .status(400)
        .json({ error: 'Location must be between 3 and 160 characters.' });
    }

    if (
      description !== undefined &&
      (typeof description !== 'string' ||
        description.trim().length < 10 ||
        description.trim().length > 2000)
    ) {
      return res.status(400).json({
        error: 'Description must be between 10 and 2000 characters.',
      });
    }

    if (
      priority !== undefined &&
      !ISSUE_PRIORITIES.includes(priority as IssuePriority)
    ) {
      return res.status(400).json({ error: 'Invalid priority value.' });
    }

    const updated = await updateReportByOwner({
      reportId,
      userId: req.dbUser!.id,
      userUid: req.dbUser!.uid,
      title: typeof title === 'string' ? title.trim() : undefined,
      category: category as IssueCategory | undefined,
      location: typeof location === 'string' ? location.trim() : undefined,
      description:
        typeof description === 'string' ? description.trim() : undefined,
      priority: priority as IssuePriority | undefined,
    });

    if (!updated) {
      return res.status(403).json({
        error: 'Unable to update report.',
      });
    }

    res.json({ report: updated });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to update report';
    res.status(500).json({ error: message });
  }
}

app.patch('/api/reports/:id', requireAuth, handleOwnerReportUpdate);
app.put('/api/reports/:id', requireAuth, handleOwnerReportUpdate);

// Confirm / upvote an existing report
app.post(
  '/api/reports/:id/confirm',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      const reportId = Number(req.params.id);
      if (!Number.isInteger(reportId) || reportId <= 0) {
        return res.status(400).json({ error: 'Invalid report ID.' });
      }

      const result = await toggleReportConfirmation(reportId, req.dbUser!.uid);
      if (!result) {
        return res.status(404).json({ error: 'Report not found.' });
      }

      res.json(result);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to confirm issue';
      res.status(500).json({ error: message });
    }
  }
);

// Delete report (admin or original creator while still in 'Reported' status)
app.delete('/api/reports/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'Invalid report ID.' });
    }

    const owner = await getReportOwnership(reportId);
    if (!owner) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    const isAdmin = req.dbUser!.role === 'admin';
    const isCreator = isReportCreator(owner, req.dbUser!);

    if (!isAdmin && !isCreator) {
      return res.status(403).json({
        error: 'You are not authorized to delete another user\'s report.',
      });
    }

    if (!isAdmin && owner.status !== 'Reported') {
      return res.status(403).json({
        error:
          'Only administrators can remove reports after triage has started.',
      });
    }

    await deleteReportById(reportId);
    res.json({ deleted: true });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to delete report';
    res.status(500).json({ error: message });
  }
});

// Admin: view all reports in Admin Dashboard
app.get(
  '/api/admin/reports',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    try {
      const search =
        typeof req.query.search === 'string' ? req.query.search : undefined;
      const category =
        typeof req.query.category === 'string' ? req.query.category : undefined;
      const status =
        typeof req.query.status === 'string' ? req.query.status : undefined;

      const items = await listReports({
        search,
        category,
        status,
        viewerId: req.dbUser!.id,
        viewerUid: req.dbUser!.uid,
        viewerRole: req.dbUser!.role,
      });

      res.json({ reports: items });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to load admin reports';
      res.status(500).json({ error: message });
    }
  }
);

// Admin: update status, priority, and public notes
app.patch(
  '/api/admin/reports/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    try {
      const reportId = Number(req.params.id);
      if (!Number.isInteger(reportId) || reportId <= 0) {
        return res.status(400).json({ error: 'Invalid report ID.' });
      }

      const { status, priority, adminNotes } = req.body ?? {};
      if (!ISSUE_STATUSES.includes(status as IssueStatus)) {
        return res.status(400).json({ error: 'Invalid status value.' });
      }

      const validPriority =
        priority && ISSUE_PRIORITIES.includes(priority as IssuePriority)
          ? (priority as IssuePriority)
          : undefined;

      const cleanNotes =
        typeof adminNotes === 'string' ? adminNotes.trim().slice(0, 1000) : undefined;

      const updated = await updateReportByAdmin({
        reportId,
        status: status as IssueStatus,
        priority: validPriority,
        adminNotes: cleanNotes,
        adminName: req.dbUser!.displayName,
        adminUid: req.dbUser!.uid,
      });

      if (!updated) {
        return res.status(404).json({ error: 'Report not found.' });
      }

      res.json({ report: updated });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to update report';
      res.status(500).json({ error: message });
    }
  }
);

// Admin: verify backend administrator authorization
app.get(
  '/api/admin/verify',
  requireAuth,
  requireAdmin,
  (req: AuthRequest, res) => {
    res.json({ verified: true, user: req.dbUser });
  }
);

// Admin: list users
app.get(
  '/api/admin/users',
  requireAuth,
  requireAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const userList = await listAllUsers();
      res.json({ users: userList });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to fetch users';
      res.status(500).json({ error: message });
    }
  }
);

// Admin: update user role
app.patch(
  '/api/admin/users/:id/role',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    try {
      const targetUserId = Number(req.params.id);
      if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
        return res.status(400).json({ error: 'Invalid user ID.' });
      }

      if (targetUserId === req.dbUser!.id) {
        return res
          .status(400)
          .json({ error: 'You cannot modify your own administrator role.' });
      }

      const { role } = req.body ?? {};
      if (role !== 'community' && role !== 'admin') {
        return res.status(400).json({ error: 'Invalid role value.' });
      }

      const updated = await updateUserRole(targetUserId, role);
      if (!updated) {
        return res.status(404).json({ error: 'User not found.' });
      }

      res.json({ user: updated });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to update user role';
      res.status(500).json({ error: message });
    }
  }
);

// Catch unknown API endpoints with JSON 404 instead of falling through to SPA HTML
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicLens server listening on port ${PORT}`);
  });

  // Initialize/verify schema asynchronously so the HTTP health probe is never blocked on boot
  ensureSchemaReady().catch((err) => {
    console.error(
      'Database schema initialization warning (check SUPABASE_DB_* or SQL_* environment variables):',
      err instanceof Error ? err.message : err
    );
  });
}

startServer();
