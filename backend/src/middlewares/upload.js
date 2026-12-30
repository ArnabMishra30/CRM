/**
 * Multipart upload middleware.
 *
 * Uses multer with IN-MEMORY storage so the attachment service controls exactly
 * what gets written (through the storage port) after validation and magic-byte
 * sniffing — multer never writes to disk itself. Size and file-count limits come
 * from config. Multer's own errors are translated into the standard AppError
 * envelope instead of surfacing as a generic 500.
 */
import multer from 'multer';
import { config } from '../config/index.js';
import { ValidationError, RuleViolationError } from '../lib/errors.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.storage.maxBytes, files: 1 },
  fileFilter(_req, file, cb) {
    // Cheap early reject on the declared type; the service still sniffs bytes.
    if (file.mimetype && !config.storage.allowedMime.includes(file.mimetype)) {
      cb(new RuleViolationError(`File type ${file.mimetype} is not allowed`));
      return;
    }
    cb(null, true);
  },
});

/** Single-file upload under the given field name, with error mapping. */
export function uploadSingle(field = 'file') {
  const handler = upload.single(field);
  return function wrapped(req, res, next) {
    handler(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new RuleViolationError(`File exceeds the maximum size of ${config.storage.maxBytes} bytes`));
        }
        return next(new ValidationError(`Upload error: ${err.code}`, { field: err.field }));
      }
      return next(err); // our own AppError (e.g. fileFilter) or unknown
    });
  };
}

export default uploadSingle;
