/**
 * Local-disk storage adapter.
 *
 * Implements the storage port (put / createReadStream / stat / remove) against a
 * single base directory on the local filesystem. Intended for development and
 * single-node deployments; the SAME port is implemented later by an
 * S3-compatible adapter without changing any caller.
 *
 * Safety:
 *   - Keys are generated server-side by the attachment service, never taken from
 *     the client. This adapter additionally REFUSES any key that, once resolved,
 *     escapes the base directory (path-traversal defence-in-depth).
 *   - Files are written with restrictive-by-default fs semantics; nothing here is
 *     ever served from a public/static mount — reads go through an authenticated
 *     controller that streams bytes.
 */
import { createReadStream as fsCreateReadStream } from 'node:fs';
import { mkdir, writeFile, stat as fsStat, unlink } from 'node:fs/promises';
import path from 'node:path';

export function createLocalStorageAdapter({ baseDir }) {
  const root = path.resolve(process.cwd(), baseDir);

  /** Resolve a storage key to an absolute path, refusing anything outside root. */
  function resolveKey(key) {
    if (typeof key !== 'string' || key.length === 0) {
      throw new Error('storage key must be a non-empty string');
    }
    // Normalised, forward-slash key only; reject absolute or parent segments.
    if (key.startsWith('/') || key.startsWith('\\') || key.includes('..') || path.isAbsolute(key)) {
      throw new Error('illegal storage key');
    }
    const abs = path.resolve(root, key);
    const rel = path.relative(root, abs);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      throw new Error('storage key escapes base directory');
    }
    return abs;
  }

  return {
    driver: 'local',

    async put({ buffer, key }) {
      const abs = resolveKey(key);
      await mkdir(path.dirname(abs), { recursive: true });
      await writeFile(abs, buffer, { flag: 'wx' }); // wx: fail if the key already exists
      return { key, sizeBytes: buffer.length };
    },

    createReadStream(key) {
      const abs = resolveKey(key);
      return fsCreateReadStream(abs);
    },

    async stat(key) {
      const abs = resolveKey(key);
      try {
        const s = await fsStat(abs);
        return { exists: true, sizeBytes: s.size };
      } catch {
        return { exists: false, sizeBytes: 0 };
      }
    },

    async remove(key) {
      const abs = resolveKey(key);
      try {
        await unlink(abs);
      } catch {
        /* already gone — idempotent */
      }
    },
  };
}

export default createLocalStorageAdapter;
