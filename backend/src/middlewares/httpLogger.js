/**
 * HTTP access logging (pino-http), reusing the request correlation id and the
 * redaction rules from the root logger. Health/readiness probes are logged at
 * trace so they do not drown out real traffic.
 */
import pinoHttp from 'pino-http';
import { logger } from '../lib/logger.js';

export const httpLogger = pinoHttp({
  logger,
  // Reuse the id assigned by requestContext so one request = one id everywhere.
  genReqId: (req, res) => res.locals.requestId,
  customLogLevel(req, res, err) {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    if (req.url === '/api/v1/health' || req.url === '/api/v1/ready') return 'trace';
    return 'info';
  },
  customSuccessMessage(req, res) {
    return `${req.method} ${req.url} ${res.statusCode}`;
  },
  serializers: {
    req(req) {
      return { method: req.method, url: req.url };
    },
    res(res) {
      return { statusCode: res.statusCode };
    },
  },
});
