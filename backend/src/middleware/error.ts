import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: 'Not found' });
}

// Express recognises error handlers by their four parameters; keep `_next`.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Invalid request',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  const e = err as { code?: string; type?: string };
  if (e.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  if (e.code === '23505') {
    return res.status(409).json({ error: 'Already exists' });
  }
  if (e.code === '23503') {
    return res.status(400).json({ error: 'Referenced record does not exist' });
  }
  if (e.code === '23514') {
    return res.status(400).json({ error: 'Invalid values (for example the end date is before the start date)' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
}
