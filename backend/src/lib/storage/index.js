/**
 * Storage port + factory.
 *
 * The rest of the app depends ONLY on this port shape, never on a concrete
 * driver:
 *   put({ buffer, key })          -> { key, sizeBytes }   (fails if key exists)
 *   createReadStream(key)         -> Readable
 *   stat(key)                     -> { exists, sizeBytes }
 *   remove(key)                   -> void
 *
 * getStorage() returns the adapter selected by config.storage.driver. Today only
 * 'local' ships; adding an S3-compatible adapter is a new file + one case here.
 * No cloud/object-storage provider is contacted unless such an adapter is added
 * AND configured with real credentials — the app never claims remote storage it
 * does not have.
 */
import { config } from '../../config/index.js';
import { createLocalStorageAdapter } from './localStorageAdapter.js';

let singleton = null;

export function getStorage() {
  if (singleton) return singleton;
  switch (config.storage.driver) {
    case 'local':
      singleton = createLocalStorageAdapter({ baseDir: config.storage.localDir });
      break;
    default:
      throw new Error(`Unknown STORAGE_DRIVER: ${config.storage.driver}`);
  }
  return singleton;
}

/**
 * Best-effort magic-byte sniff for the file types we accept. Returns the
 * detected MIME or null. We NEVER trust the client-declared Content-Type alone;
 * the declared type must also match the sniffed type.
 */
export function sniffMime(buffer) {
  if (!buffer || buffer.length < 4) return null;
  const b = buffer;
  // JPEG: FF D8 FF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  // PDF: 25 50 44 46 (%PDF)
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'application/pdf';
  // WEBP: "RIFF"...."WEBP"
  if (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

/** Map an accepted MIME to a safe file extension (never from the client name). */
export function extForMime(mime) {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'application/pdf':
      return 'pdf';
    default:
      return 'bin';
  }
}

export default getStorage;
