/**
 * SAP client — STUB.
 *
 * SAP is NOT live in this build. This client never fabricates a SAP response:
 * when SAP_MODE is not "live" (or required settings are missing) every call
 * throws DependencyUnavailableError, so callers and the outbox treat the work
 * as pending/undelivered rather than silently "succeeding". When a real SAP
 * endpoint is provisioned, implement the HTTP calls behind `isLive()` and the
 * methods below; the rest of the system already routes through this seam.
 */
import { config } from '../../config/index.js';
import { DependencyUnavailableError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';

const log = logger.child({ module: 'sap' });

export function isLive() {
  return config.sap.mode === 'live' && Boolean(config.sap.baseUrl);
}

function notLive(operation) {
  log.warn({ operation, mode: config.sap.mode }, 'SAP call attempted while not live (stub)');
  throw new DependencyUnavailableError('SAP integration is not live (stub mode); no data was sent or fabricated', {
    operation,
    mode: config.sap.mode,
  });
}

export const sapClient = {
  /** Post an inward/stock document to SAP. */
  async postInwardDocument(_doc) {
    if (!isLive()) return notLive('postInwardDocument');
    // TODO(real-sap): implement authenticated HTTP call when endpoint exists.
    throw new DependencyUnavailableError('SAP live client not yet implemented');
  },

  /** Push an invoice / credit note to SAP (or an e-invoice provider). */
  async postInvoice(_invoice) {
    if (!isLive()) return notLive('postInvoice');
    throw new DependencyUnavailableError('SAP live client not yet implemented');
  },

  /** Fetch a document status from SAP. */
  async getDocumentStatus(_ref) {
    if (!isLive()) return notLive('getDocumentStatus');
    throw new DependencyUnavailableError('SAP live client not yet implemented');
  },
};

export default sapClient;
