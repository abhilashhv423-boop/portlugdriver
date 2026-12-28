import type {NextFunction, Request, Response} from 'express';
import type {DecodedIdToken} from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {adminAuth} from '../lib/firebase-admin.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

const MAX_BEARER_LENGTH = 4096;

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({error: 'Unauthorized: Sign-in required.'});
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > MAX_BEARER_LENGTH) {
    res.status(401).json({error: 'Unauthorized: Invalid credentials.'});
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (
      !decoded?.uid ||
      typeof decoded.uid !== 'string' ||
      decoded.aud !== firebaseConfig.projectId
    ) {
      res.status(401).json({error: 'Unauthorized: Invalid token claims.'});
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({error: 'Unauthorized: Session expired or invalid.'});
  }
};
