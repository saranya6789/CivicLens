import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/queries.ts';

export interface DbUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  neighborhood: string;
  role: string;
  createdAt: Date;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUserRecord;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    const email = decodedToken.email || '';
    const fallbackName =
      decodedToken.name ||
      (email ? email.split('@')[0] : 'Community Member');
    req.dbUser = await getOrCreateUser(
      decodedToken.uid,
      email,
      fallbackName,
      decodedToken.email_verified === true
    );
    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    const email = decodedToken.email || '';
    const fallbackName =
      decodedToken.name ||
      (email ? email.split('@')[0] : 'Community Member');
    req.dbUser = await getOrCreateUser(
      decodedToken.uid,
      email,
      fallbackName,
      decodedToken.email_verified === true
    );
  } catch {
    // Proceed as guest if optional token is invalid
  }
  next();
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.dbUser || req.dbUser.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator permissions required' });
  }
  next();
};
