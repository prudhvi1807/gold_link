import path from 'node:path';
import cors from 'cors';
import express, { Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { PrismaClient } from '@prisma/client';
import { env } from './config/env';
import { prisma as defaultPrisma } from './config/prisma';
import { TokenVerifier } from './middleware/auth.middleware';
import { errorHandler } from './middleware/error.middleware';
import { createAdminRouter } from './routes/admin.routes';
import { createAuthRouter } from './routes/auth.routes';
import { createNotificationsRouter } from './routes/notifications.routes';
import { createOrdersRouter } from './routes/orders.routes';
import { createProductsRouter } from './routes/products.routes';
import { createRetailersRouter } from './routes/retailers.routes';

export interface AppDependencies {
  db?: PrismaClient;
  tokenVerifier?: TokenVerifier;
}

export function createApp(deps: AppDependencies = {}): Express {
  const db = deps.db ?? defaultPrisma;
  const tokenVerifier = deps.tokenVerifier;

  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOriginsList.includes(origin) || env.corsOriginsList.includes('*')) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 240,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  if (env.NODE_ENV !== 'test') {
    app.use(morgan('combined'));
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (env.STORAGE_DRIVER === 'local') {
    app.use('/uploads', express.static(path.resolve(env.LOCAL_UPLOAD_DIR)));
  }

  app.get('/health', (_req, res) => {
    res.json({
      service: 'goldlink-api',
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter(db, tokenVerifier));
  app.use('/api/retailers', createRetailersRouter(db, tokenVerifier));
  app.use('/api/products', createProductsRouter(db, tokenVerifier));
  app.use('/api/orders', createOrdersRouter(db, tokenVerifier));
  app.use('/api/notifications', createNotificationsRouter(db, tokenVerifier));
  app.use('/api/admin', createAdminRouter(db, tokenVerifier));

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'API endpoint not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
}

