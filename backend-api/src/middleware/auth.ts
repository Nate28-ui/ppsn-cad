import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthUser {
  sub: string;
  tenantId: string;
  role: string;
  email: string;
  displayName: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'missing_or_invalid_auth_header' });
  }

  const token = authHeader.substring('Bearer '.length).trim();
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    console.error('JWT_SECRET not set');
    return res.status(500).json({ error: 'server_misconfigured' });
  }

  try {
    const decoded = jwt.verify(token, jwtSecret) as AuthUser;
    req.user = decoded;
    return next();
  } catch (err) {
    console.error('JWT verification failed:', err);
    return res.status(401).json({ error: 'invalid_token' });
  }
}
