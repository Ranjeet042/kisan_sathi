// Express app: middleware chain, mounts routes, central error handler.

import express from 'express';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import passport from './config/passport.js';

import { config } from './config/env.js';
import apiRouter from './routes/index.js';
import { notFoundHandler, errorHandler } from './middleware/error.middleware.js';
import { sanitizeMongoInput } from './middleware/sanitize.middleware.js';

const app = express();

// Trust reverse proxy (Nginx) for secure rate-limiting
app.set('trust proxy', 1);

// Initialize passport
app.use(passport.initialize());

// Security + utility middleware.
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(compression());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeMongoInput);
app.use(
  cors({
    origin: config.CLIENT_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
if (config.env !== 'test') {
  app.use(morgan(config.env === 'development' ? 'dev' : 'combined'));
}

// Global rate limit — 300 req/min per IP for the API surface.
app.use(
  '/api',
  rateLimit({
    windowMs: 60_000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
      // Skip rate limiting for health check endpoint
      return req.path === '/healthz';
    },
  }),
);

// Mount the versioned API under /api.
app.use('/api', apiRouter);

// Healthcheck for orchestrators and uptime monitors.
app.get('/healthz', (req, res) => res.json({ ok: true, service: 'kisansathi-server' }));

// 404 + error handler should be the last middlewares.
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
