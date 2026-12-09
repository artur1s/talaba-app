import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { errorHandler, notFound } from './middleware/error';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { businessRouter } from './routes/business';
import { favouritesRouter } from './routes/favourites';
import { publicRouter } from './routes/public';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  if (config.corsOrigins.length > 0) {
    app.use(cors({ origin: config.corsOrigins }));
  }
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Slows down password guessing. Disabled in tests so they are not throttled.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.nodeEnv === 'test',
  });

  app.use('/auth', authLimiter, authRouter);
  app.use('/admin', adminRouter);
  app.use('/favourites', favouritesRouter);
  app.use('/business', businessRouter);
  app.use(publicRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
