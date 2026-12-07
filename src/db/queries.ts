import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  reportConfirmations,
  reportPhotos,
  reports,
  statusHistory,
  users,
} from './schema.ts';

export const ISSUE_CATEGORIES = [
  'Pothole',
  'Broken Streetlight',
  'Garbage Accumulation',
  'Water Leakage',
  'Damaged Public Facility',
  'Other',
] as const;

export const ISSUE_STATUSES = [
  'Reported',
  'Under Review',
  'In Progress',
  'Resolved',
] as const;

export const ISSUE_PRIORITIES = ['Low', 'Normal', 'High'] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];
export type IssueStatus = (typeof ISSUE_STATUSES)[number];
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];

function serializeReportRow(
  row: typeof reports.$inferSelect,
  viewer: { id?: number; uid?: string; role?: string } | undefined,
  viewerConfirmed: boolean
) {
  const isOwner = Boolean(
    (typeof viewer?.id === 'number' && row.userId === viewer.id) ||
      (viewer?.uid && row.userUid === viewer.uid)
  );
  const canSeeOwnerId = isOwner || viewer?.role === 'admin';
  const { userUid: _hiddenUid, ...rest } = row;
  return {
    ...rest,
    userId: canSeeOwnerId ? row.userId : null,
    isOwner,
    viewerConfirmed,
  };
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  fallbackName: string,
  emailVerified = false
) {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();
    const shouldBeAdmin =
      emailVerified &&
      adminEmail.length > 0 &&
      normalizedEmail.length > 0 &&
      normalizedEmail === adminEmail;

    if (existing.length > 0) {
      const current = existing[0];
      const nextRole = shouldBeAdmin ? 'admin' : current.role;
      if (current.email !== email || current.role !== nextRole) {
        const updated = await db
          .update(users)
          .set({ email, role: nextRole })
          .where(eq(users.id, current.id))
          .returning();
        return updated[0];
      }
      return current;
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: fallbackName.trim() || 'Community Member',
        neighborhood: '',
        role: shouldBeAdmin ? 'admin' : 'community',
      })
      .onConflictDoNothing({ target: users.uid })
      .returning();

    if (inserted.length > 0) {
      return inserted[0];
    }

    const fallback = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);
    return fallback[0];
  } catch (error) {
    console.error('Failed to get or create user:', error);
    throw new Error('Unable to verify user account right now.', {
      cause: error,
    });
  }
}

export async function updateUserProfile(
  userId: number,
  displayName: string,
  neighborhood: string
) {
  try {
    const updated = await db
      .update(users)
      .set({
        displayName: displayName.trim(),
        neighborhood: neighborhood.trim(),
      })
      .where(eq(users.id, userId))
      .returning();
    return updated[0] || null;
  } catch (error) {
    console.error('Failed to update user profile:', error);
    throw new Error('Unable to update profile right now.', { cause: error });
  }
}

export async function listReports(filters: {
  search?: string;
  category?: string;
  status?: string;
  userId?: number;
  userUid?: string;
  viewerId?: number;
  viewerUid?: string;
  viewerRole?: string;
}) {
  try {
    const conditions = [];

    if (filters.category && filters.category !== 'All') {
      conditions.push(eq(reports.category, filters.category));
    }
    if (filters.status && filters.status !== 'All') {
      conditions.push(eq(reports.status, filters.status));
    }
    if (typeof filters.userId === 'number' && filters.userUid) {
      conditions.push(
        and(
          eq(reports.userId, filters.userId),
          eq(reports.userUid, filters.userUid)
        )
      );
    } else if (typeof filters.userId === 'number') {
      conditions.push(eq(reports.userId, filters.userId));
    } else if (filters.userUid) {
      conditions.push(eq(reports.userUid, filters.userUid));
    }

    if (filters.search && filters.search.trim().length > 0) {
      const q = `%${filters.search.trim()}%`;
      conditions.push(
        or(
          ilike(reports.title, q),
          ilike(reports.location, q),
          ilike(reports.description, q),
          ilike(reports.code, q),
          ilike(reports.category, q)
        )
      );
    }

    const rows = await db
      .select()
      .from(reports)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(reports.createdAt))
      .limit(200);

    let confirmedIds = new Set<number>();
    if (filters.viewerUid && rows.length > 0) {
      const confirmations = await db
        .select({ reportId: reportConfirmations.reportId })
        .from(reportConfirmations)
        .where(eq(reportConfirmations.userUid, filters.viewerUid));
      confirmedIds = new Set(confirmations.map((c) => c.reportId));
    }

    const viewer = {
      id: filters.viewerId,
      uid: filters.viewerUid,
      role: filters.viewerRole,
    };

    return rows.map((row) =>
      serializeReportRow(row, viewer, confirmedIds.has(row.id))
    );
  } catch (error) {
    console.error('Failed to list reports:', error);
    throw new Error('Unable to load community reports right now.', {
      cause: error,
    });
  }
}

export async function getReportOwnership(reportId: number) {
  try {
    const rows = await db
      .select({
        id: reports.id,
        userId: reports.userId,
        userUid: reports.userUid,
        status: reports.status,
      })
      .from(reports)
      .where(eq(reports.id, reportId))
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Failed to verify report ownership:', error);
    throw new Error('Unable to verify report ownership right now.', {
      cause: error,
    });
  }
}

export async function getReportDetail(
  reportId: number,
  viewer?: { id?: number; uid?: string; role?: string }
) {
  try {
    const rows = await db
      .select()
      .from(reports)
      .where(eq(reports.id, reportId))
      .limit(1);

    if (rows.length === 0) {
      return null;
    }

    const report = rows[0];
    const history = await db
      .select()
      .from(statusHistory)
      .where(eq(statusHistory.reportId, reportId))
      .orderBy(desc(statusHistory.createdAt));

    let viewerConfirmed = false;
    if (viewer?.uid) {
      const confirmation = await db
        .select({ id: reportConfirmations.id })
        .from(reportConfirmations)
        .where(
          and(
            eq(reportConfirmations.reportId, reportId),
            eq(reportConfirmations.userUid, viewer.uid)
          )
        )
        .limit(1);
      viewerConfirmed = confirmation.length > 0;
    }

    const safeHistory = history.map(({ changedByUid, ...entry }) => ({
      ...entry,
      changedByUid: viewer?.role === 'admin' ? changedByUid : null,
    }));

    return {
      ...serializeReportRow(report, viewer, viewerConfirmed),
      history: safeHistory,
    };
  } catch (error) {
    console.error('Failed to fetch report detail:', error);
    throw new Error('Unable to load report details right now.', {
      cause: error,
    });
  }
}

export async function getReportStats(scope?: {
  userId: number;
  userUid: string;
}) {
  try {
    const baseQuery = db
      .select({
        status: reports.status,
        category: reports.category,
      })
      .from(reports);

    const all = scope
      ? await baseQuery.where(
          and(
            eq(reports.userId, scope.userId),
            eq(reports.userUid, scope.userUid)
          )
        )
      : await baseQuery;

    const summary = {
      total: all.length,
      reported: 0,
      underReview: 0,
      inProgress: 0,
      resolved: 0,
      byCategory: {} as Record<string, number>,
    };

    for (const row of all) {
      if (row.status === 'Reported') summary.reported += 1;
      else if (row.status === 'Under Review') summary.underReview += 1;
      else if (row.status === 'In Progress') summary.inProgress += 1;
      else if (row.status === 'Resolved') summary.resolved += 1;

      summary.byCategory[row.category] =
        (summary.byCategory[row.category] || 0) + 1;
    }

    return summary;
  } catch (error) {
    console.error('Failed to compute report stats:', error);
    throw new Error('Unable to load community statistics right now.', {
      cause: error,
    });
  }
}

export async function createReport(input: {
  userId: number;
  userUid: string;
  reporterName: string;
  title: string;
  category: IssueCategory;
  location: string;
  description: string;
  priority: IssuePriority;
  photo?: { mimeType: string; dataBase64: string };
}) {
  try {
    const tempCode = `CL-${Date.now().toString(36).toUpperCase().slice(-5)}`;

    const created = await db.transaction(async (tx) => {
      const insertedRows = await tx
        .insert(reports)
        .values({
          code: tempCode,
          userId: input.userId,
          userUid: input.userUid,
          reporterName: input.reporterName,
          title: input.title,
          category: input.category,
          location: input.location,
          description: input.description,
          status: 'Reported',
          priority: input.priority,
          confirmationsCount: 1,
        })
        .returning();

      const report = insertedRows[0];
      const finalCode = `CL-${1000 + report.id}`;
      let photoUrl: string | null = null;

      if (input.photo) {
        await tx.insert(reportPhotos).values({
          reportId: report.id,
          mimeType: input.photo.mimeType,
          dataBase64: input.photo.dataBase64,
        });
        photoUrl = `/api/reports/${report.id}/photo`;
      }

      const updatedRows = await tx
        .update(reports)
        .set({
          code: finalCode,
          photoUrl,
        })
        .where(eq(reports.id, report.id))
        .returning();

      await tx.insert(statusHistory).values({
        reportId: report.id,
        status: 'Reported',
        note: 'Issue logged by community member.',
        changedByName: input.reporterName,
        changedByUid: input.userUid,
      });

      return updatedRows[0];
    });

    return serializeReportRow(
      created,
      { id: input.userId, uid: input.userUid, role: 'community' },
      false
    );
  } catch (error) {
    console.error('Failed to create report:', error);
    throw new Error('Unable to submit your report right now.', {
      cause: error,
    });
  }
}

export async function updateReportByOwner(input: {
  reportId: number;
  userId: number;
  userUid: string;
  title?: string;
  category?: IssueCategory;
  location?: string;
  description?: string;
  priority?: IssuePriority;
}) {
  try {
    const existingRows = await db
      .select()
      .from(reports)
      .where(
        and(
          eq(reports.id, input.reportId),
          eq(reports.userId, input.userId),
          eq(reports.userUid, input.userUid)
        )
      )
      .limit(1);

    if (existingRows.length === 0) {
      return null;
    }

    const current = existingRows[0];
    const updatedRows = await db
      .update(reports)
      .set({
        title: input.title ?? current.title,
        category: input.category ?? current.category,
        location: input.location ?? current.location,
        description: input.description ?? current.description,
        priority: input.priority ?? current.priority,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(reports.id, input.reportId),
          eq(reports.userId, input.userId),
          eq(reports.status, 'Reported')
        )
      )
      .returning();

    if (updatedRows.length === 0) {
      return null;
    }

    return serializeReportRow(
      updatedRows[0],
      { id: input.userId, uid: input.userUid, role: 'community' },
      false
    );
  } catch (error) {
    console.error('Failed to update report by owner:', error);
    throw new Error('Unable to update your report right now.', {
      cause: error,
    });
  }
}

export async function getReportPhoto(reportId: number) {
  try {
    const rows = await db
      .select()
      .from(reportPhotos)
      .where(eq(reportPhotos.reportId, reportId))
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Failed to fetch report photo:', error);
    throw new Error('Unable to load photo right now.', { cause: error });
  }
}

export async function toggleReportConfirmation(
  reportId: number,
  userUid: string
) {
  try {
    return await db.transaction(async (tx) => {
      const existingReport = await tx
        .select({ id: reports.id })
        .from(reports)
        .where(eq(reports.id, reportId))
        .limit(1);

      if (existingReport.length === 0) {
        return null;
      }

      const existing = await tx
        .select()
        .from(reportConfirmations)
        .where(
          and(
            eq(reportConfirmations.reportId, reportId),
            eq(reportConfirmations.userUid, userUid)
          )
        )
        .limit(1);

      let confirmed = false;
      if (existing.length > 0) {
        await tx
          .delete(reportConfirmations)
          .where(eq(reportConfirmations.id, existing[0].id));
        await tx
          .update(reports)
          .set({
            confirmationsCount: sql`GREATEST(${reports.confirmationsCount} - 1, 0)`,
          })
          .where(eq(reports.id, reportId));
        confirmed = false;
      } else {
        await tx.insert(reportConfirmations).values({
          reportId,
          userUid,
        });
        await tx
          .update(reports)
          .set({
            confirmationsCount: sql`${reports.confirmationsCount} + 1`,
          })
          .where(eq(reports.id, reportId));
        confirmed = true;
      }

      const updated = await tx
        .select({ confirmationsCount: reports.confirmationsCount })
        .from(reports)
        .where(eq(reports.id, reportId))
        .limit(1);

      return {
        confirmed,
        confirmationsCount: updated[0]?.confirmationsCount ?? 0,
      };
    });
  } catch (error) {
    console.error('Failed to toggle confirmation:', error);
    throw new Error('Unable to update issue confirmation right now.', {
      cause: error,
    });
  }
}

export async function updateReportByAdmin(input: {
  reportId: number;
  status: IssueStatus;
  priority?: IssuePriority;
  adminNotes?: string;
  adminName: string;
  adminUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(reports)
        .where(eq(reports.id, input.reportId))
        .limit(1);

      if (existing.length === 0) {
        return null;
      }

      const current = existing[0];
      const nextNotes =
        input.adminNotes !== undefined ? input.adminNotes : current.adminNotes;
      const nextPriority = input.priority || current.priority;

      const updatedRows = await tx
        .update(reports)
        .set({
          status: input.status,
          priority: nextPriority,
          adminNotes: nextNotes,
          updatedAt: new Date(),
        })
        .where(eq(reports.id, input.reportId))
        .returning();

      await tx.insert(statusHistory).values({
        reportId: input.reportId,
        status: input.status,
        note:
          input.adminNotes && input.adminNotes.trim().length > 0
            ? input.adminNotes.trim()
            : `Status updated to ${input.status}.`,
        changedByName: input.adminName,
        changedByUid: input.adminUid,
      });

      return serializeReportRow(
        updatedRows[0],
        { uid: input.adminUid, role: 'admin' },
        false
      );
    });
  } catch (error) {
    console.error('Failed to update report status:', error);
    throw new Error('Unable to update report status right now.', {
      cause: error,
    });
  }
}

export async function deleteReportById(reportId: number) {
  try {
    const deleted = await db
      .delete(reports)
      .where(eq(reports.id, reportId))
      .returning({ id: reports.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Failed to delete report:', error);
    throw new Error('Unable to delete report right now.', { cause: error });
  }
}

export async function listAllUsers() {
  try {
    return await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        neighborhood: users.neighborhood,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(200);
  } catch (error) {
    console.error('Failed to list users:', error);
    throw new Error('Unable to load users right now.', { cause: error });
  }
}

export async function updateUserRole(userId: number, role: 'community' | 'admin') {
  try {
    const updated = await db
      .update(users)
      .set({ role })
      .where(eq(users.id, userId))
      .returning();
    return updated[0] || null;
  } catch (error) {
    console.error('Failed to update user role:', error);
    throw new Error('Unable to update user role right now.', { cause: error });
  }
}
