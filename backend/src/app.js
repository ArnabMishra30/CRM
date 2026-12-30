/**
 * Express application assembly.
 *
 * Middleware order matters:
 *   trust proxy -> correlation id -> access log -> security headers -> CORS
 *   -> body/cookie parsing -> rate limit -> routes -> 404 -> error handler.
 *
 * Exported as a factory so tests can build an app without starting a listener.
 */
import express from 'express';
import cookieParser from 'cookie-parser';
import { config } from './config/index.js';
import { requestContext } from './middlewares/requestContext.js';
import { httpLogger } from './middlewares/httpLogger.js';
import { securityHeaders, corsMiddleware } from './middlewares/security.js';
import { generalLimiter } from './middlewares/rateLimit.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  // Behind a reverse proxy in production; needed for correct req.ip + secure cookies.
  app.set('trust proxy', config.isProd ? 1 : false);
  app.disable('x-powered-by');

  app.use(requestContext);
  app.use(httpLogger);
  app.use(securityHeaders);
  app.use(corsMiddleware);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());

  // Rate limit everything except the health/readiness probes.
  app.use((req, res, next) => {
    if (req.path === '/api/v1/health' || req.path === '/api/v1/ready') return next();
    return generalLimiter(req, res, next);
  });

  app.use(config.apiBasePath, apiRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp;
