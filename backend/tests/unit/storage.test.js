/**
 * Unit tests for the storage safety layer and attachment serializer:
 *   - MIME magic-byte sniffing (never trust the client Content-Type alone)
 *   - server-side extension mapping
 *   - local adapter path-traversal refusal (defence in depth)
 *   - publicAttachment never leaks the private storage key
 *
 * No database and no real filesystem writes required (traversal is rejected
 * before any fs call; a legal missing key only stats).
 */
import { describe, it, expect } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import { sniffMime, extForMime } from '../../src/lib/storage/index.js';
import { createLocalStorageAdapter } from '../../src/lib/storage/localStorageAdapter.js';
import { publicAttachment } from '../../src/modules/attachment/attachment.service.js';

const bytes = (...b) => Buffer.from(b);

describe('sniffMime', () => {
  it('detects JPEG, PNG, PDF and WEBP from magic bytes', () => {
    expect(sniffMime(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg');
    expect(sniffMime(bytes(0x89, 0x50, 0x4e, 0x47))).toBe('image/png');
    expect(sniffMime(bytes(0x25, 0x50, 0x44, 0x46))).toBe('application/pdf');
    expect(sniffMime(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50))).toBe('image/webp');
  });

  it('returns null for an unknown / too-short buffer', () => {
    expect(sniffMime(bytes(0x00, 0x01))).toBeNull();
    expect(sniffMime(bytes(0x4d, 0x5a, 0x90, 0x00))).toBeNull(); // MZ (exe) is rejected
    expect(sniffMime(null)).toBeNull();
  });
});

describe('extForMime', () => {
  it('maps accepted mimes to safe extensions', () => {
    expect(extForMime('image/jpeg')).toBe('jpg');
    expect(extForMime('image/png')).toBe('png');
    expect(extForMime('image/webp')).toBe('webp');
    expect(extForMime('application/pdf')).toBe('pdf');
    expect(extForMime('application/x-msdownload')).toBe('bin');
  });
});

describe('localStorageAdapter path safety', () => {
  const adapter = createLocalStorageAdapter({ baseDir: path.join(os.tmpdir(), 'soms-storage-test') });

  it('refuses absolute keys', async () => {
    await expect(adapter.stat('/etc/passwd')).rejects.toThrow();
    await expect(adapter.stat('C:\\Windows\\system32')).rejects.toThrow();
  });

  it('refuses parent-traversal keys', async () => {
    await expect(adapter.stat('../secret')).rejects.toThrow();
    await expect(adapter.stat('a/../../b')).rejects.toThrow();
    await expect(adapter.put({ buffer: bytes(1), key: '../evil.bin' })).rejects.toThrow();
  });

  it('refuses empty / non-string keys', async () => {
    await expect(adapter.stat('')).rejects.toThrow();
  });

  it('accepts a well-formed key (missing file stats as not-exists)', async () => {
    const res = await adapter.stat('2026/12/abc123.jpg');
    expect(res).toEqual({ exists: false, sizeBytes: 0 });
  });
});

describe('publicAttachment serializer', () => {
  it('exposes a content URL but never the private storage key', () => {
    const row = {
      id: 'att1',
      entityType: 'VISIT',
      entityId: 'v1',
      category: 'PHOTO',
      fileName: 'before.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 1234,
      checksum: 'deadbeef',
      fileKey: '2026/12/secret-key.jpg',
      uploadedByUserId: 'u1',
      createdAt: new Date('2026-12-18T00:00:00Z'),
    };
    const pub = publicAttachment(row);
    expect(pub.fileKey).toBeUndefined();
    expect(pub).not.toHaveProperty('fileKey');
    expect(pub.contentUrl).toBe('/api/v1/attachments/att1/content');
    expect(pub.fileName).toBe('before.jpg');
  });
});
