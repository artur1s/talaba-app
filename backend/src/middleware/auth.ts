import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { HttpError } from './error';

export type Role = 'student' | 'admin' | 'business';

export interface AuthedRequest extends Request {
  user?: { id: number; role: Role };
}

export function signToken(user: { id: number; role: Role }): string {
  return jwt.sign({ role: user.role }, config.jwtSecret, {
    subject: String(user.id),
    expiresIn: config.jwtExpiresInSeconds,
    algorithm: 'HS256',
  });
}

// Reads "Authorization: Bearer <token>" and sets req.user. The role comes from the token,
// so a role change only takes effect when the token expires (documented limitation).
export function authenticate(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Authentication required'));
  }
  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || !payload.sub) throw new Error('bad payload');
    const role = payload.role;
    if (role !== 'student' && role !== 'admin' && role !== 'business') throw new Error('bad role');
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || id <= 0) throw new Error('bad subject');
    req.user = { id, role };
    return next();
  } catch {
    return next(new HttpError(401, 'Invalid or expired token'));
  }
}

export const requireRole =
  (role: Role) => (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, 'Authentication required'));
    if (req.user.role !== role) return next(new HttpError(403, 'Forbidden'));
    return next();
  };
