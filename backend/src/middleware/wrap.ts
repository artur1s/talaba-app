import type { NextFunction, RequestHandler, Response } from 'express';
import type { AuthedRequest } from './auth';

// Express 4 does not catch errors thrown in async handlers; this forwards them to errorHandler.
export const wrap =
  (fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req as AuthedRequest, res, next).catch(next);
  };
