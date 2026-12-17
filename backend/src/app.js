import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env.js';
import { dbState } from './config/db.js';
import { corsMiddleware } from './config/cors.js';
import { sanitize } from './middleware/sanitize.js';
import { globalLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { publicRouter } from './modules/public/routes.js';
import { authRouter } from './modules/auth/routes.js';
import { usersRouter } from './modules/users/routes.js';
import { uploadsRouter } from './modules/uploads/routes.js';
import { donationsRouter } from './modules/donations/routes.js';
import { custodyRouter } from './modules/custody/routes.js';
import { notificationsRouter } from './modules/notifications/routes.js';
import { offersRouter } from './modules/matching/routes.js';
import { tasksRouter } from './modules/tasks/routes.js';
import { verificationRouter } from './modules/verification/routes.js';
import { complaintsRouter } from './modules/complaints/routes.js';
import { dashboardRouter } from './modules/dashboard/routes.js';
import { adminRouter } from './modules/admin/routes.js';
import { aiRouter } from './modules/ai/routes.js';
import { eventsRouter } from './modules/events/routes.js';
import { fridgesRouter } from './modules/fridges/routes.js';
import { impactRouter } from './modules/impact/routes.js';
import { insightsRouter } from './modules/insights/routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // Render terminates TLS one hop in front of us
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));

  // Before CORS so uptime checks always get an answer.
  app.get('/api/health', (_req, res) => {
    const db = dbState();
    res.json({ status: db === 'connected' ? 'ok' : 'degraded', db, uptime: Math.round(process.uptime()) });
  });

  app.use(corsMiddleware);
  app.use(compression());
  app.use(globalLimiter);
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());
  app.use(sanitize);

  const api = express.Router();
  api.use('/public', publicRouter);
  api.use('/auth', authRouter);
  api.use('/users', usersRouter);
  api.use('/uploads', uploadsRouter);
  api.use('/donations', donationsRouter);
  api.use('/donations', custodyRouter);
  api.use('/notifications', notificationsRouter);
  api.use('/offers', offersRouter);
  api.use('/tasks', tasksRouter);
  api.use('/verification', verificationRouter);
  api.use('/complaints', complaintsRouter);
  api.use('/dashboard', dashboardRouter);
  api.use('/admin', adminRouter);
  api.use('/ai', aiRouter);
  api.use('/events', eventsRouter);
  api.use('/fridges', fridgesRouter);
  api.use('/impact', impactRouter);
  api.use('/insights', insightsRouter);
  app.use('/api', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
