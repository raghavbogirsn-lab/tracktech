import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env, integrationAvailability } from './config/env';
import { isSupabaseRestCatalogActive } from './lib/supabase-catalog';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import adminRoutes from './routes/admin.routes';
import authRoutes from './routes/auth.routes';
import bookingRoutes from './routes/booking.routes';
import foodRoutes from './routes/food.routes';
import passengerRoutes from './routes/passenger.routes';
import stationRoutes from './routes/station.routes';
import supportRoutes from './routes/support.routes';
import trainRoutes from './routes/train.routes';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  const allowedOrigins = new Set(
    [
      env.FRONTEND_URL,
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
      process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : '',
      process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : '',
    ].filter(Boolean)
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (
          !origin ||
          allowedOrigins.has(origin) ||
          /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
        ) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser(env.COOKIE_SECRET));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'test' ? 1000 : 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    const databaseConfigured = Boolean(env.DATABASE_URL);
    const publicCatalogActive = isSupabaseRestCatalogActive();
    res.json({
      success: true,
      data: {
        service: 'Track Tech Backend API',
        status: databaseConfigured ? 'OK' : publicCatalogActive ? 'PUBLIC_READ_ONLY' : 'DEGRADED',
        databaseConfigured,
        publicCatalogActive,
        environment: env.NODE_ENV,
        integrations: integrationAvailability,
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api', (req, res, next) => {
    if (!env.DATABASE_URL) {
      const isPublicCatalogRoute =
        req.method === 'GET' &&
        (req.path.startsWith('/trains') ||
          req.path.startsWith('/stations') ||
          req.path === '/food/partners' ||
          req.path.startsWith('/bookings/pnr/'));

      if (isPublicCatalogRoute && isSupabaseRestCatalogActive()) {
        next();
        return;
      }

      res.status(503).json({
        success: false,
        error: {
          code: 'DATABASE_NOT_CONFIGURED',
          message:
            'DATABASE_URL is not configured in this deployment. Public railway search works, while login and bookings require adding DATABASE_URL (or connecting Supabase integration) in Vercel Project Settings -> Environment Variables.',
        },
      });
      return;
    }
    next();
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/trains', trainRoutes);
  app.use('/api/stations', stationRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/passenger', passengerRoutes);
  app.use('/api/food', foodRoutes);
  app.use('/api/support', supportRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
