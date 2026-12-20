import { z } from 'zod';
import type { RequestContext } from '../domain';
import { CasaError } from '../errors';
import {
  attachmentInfoSchema,
  attachmentTypeSchema,
  maxAttachmentBytes,
  maxHouseholdAttachmentBytes,
  type AttachmentInfo
} from '../../shared/documentVault';

const columns =
  'filename,mime_type AS mimeType,size_bytes AS sizeBytes,version,uploaded_at AS uploadedAt';
const idSchema = z.string().uuid();
function invalid(message: string): never {
  throw new CasaError('invalid', message);
}

export function attachmentName(header: string | null) {
  if (!header) return invalid('Choose a filename.');
  let name: string;
  try {
    name = decodeURIComponent(header).trim();
  } catch {
    return invalid('Invalid filename.');
  }
  if (
    !name ||
    name.length > 180 ||
    /[\u0000-\u001f\u007f/\\]/.test(name) ||
    name === '.' ||
    name === '..'
  )
    return invalid('Invalid filename.');
  return name;
}

export function validateAttachment(bytes: Uint8Array, mime: AttachmentInfo['mimeType']) {
  const starts = (signature: number[]) => signature.every((value, index) => bytes[index] === value);
  if (!bytes.length || bytes.length > maxAttachmentBytes)
    invalid('File must be between 1 byte and 768 KiB.');
  if (mime === 'application/pdf' && !starts([37, 80, 68, 70, 45]))
    invalid('The file is not a PDF.');
  if (mime === 'image/png' && !starts([137, 80, 78, 71, 13, 10, 26, 10]))
    invalid('The file is not a PNG.');
  if (mime === 'image/jpeg' && !starts([255, 216, 255])) invalid('The file is not a JPEG.');
  if (mime === 'text/plain') {
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return invalid('Text must be valid UTF-8.');
    }
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))
      invalid('Text contains unsupported control characters.');
  }
}

async function readBounded(request: Request) {
  const length = request.headers.get('Content-Length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > maxAttachmentBytes))
    return invalid('File must be at most 768 KiB.');
  if (!request.body) return invalid('Choose a file.');
  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxAttachmentBytes);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > maxAttachmentBytes) {
        await reader.cancel();
        return invalid('File must be at most 768 KiB.');
      }
      buffer.set(value, offset);
      offset += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  if (offset === 0) return invalid('Choose a non-empty file.');
  return buffer.slice(0, offset);
}
function encode(bytes: Uint8Array) {
  let raw = '';
  for (let offset = 0; offset < bytes.length; offset += 8192)
    raw += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  return btoa(raw);
}
function disposition(filename: string) {
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (character) => '%' + character.charCodeAt(0).toString(16).toUpperCase()
  );
  return 'attachment; filename="document"; filename*=UTF-8\'\'' + encoded;
}

export class DocumentVaultService {
  constructor(private readonly db: D1Database) {}
  private async assertDocument(context: RequestContext, id: string) {
    idSchema.parse(id);
    const row = await this.db
      .prepare('SELECT id FROM household_documents WHERE household_id=? AND id=?')
      .bind(context.householdId, id)
      .first();
    if (!row) throw new CasaError('not-found', 'Document not found.');
  }
  async info(context: RequestContext, id: string): Promise<AttachmentInfo | null> {
    await this.assertDocument(context, id);
    const row = await this.db
      .prepare(
        'SELECT ' + columns + ' FROM document_attachments WHERE household_id=? AND document_id=?'
      )
      .bind(context.householdId, id)
      .first<AttachmentInfo>();
    return row ? attachmentInfoSchema.parse(row) : null;
  }
  async upload(context: RequestContext, id: string, request: Request): Promise<AttachmentInfo> {
    await this.assertDocument(context, id);
    const filename = attachmentName(request.headers.get('X-Casa-Filename'));
    const parsed = attachmentTypeSchema.safeParse(
      request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase()
    );
    if (!parsed.success) return invalid('Only PDF, PNG, JPEG and UTF-8 text files are supported.');
    const bytes = await readBounded(request);
    validateAttachment(bytes, parsed.data);
    const value: AttachmentInfo = {
      filename,
      mimeType: parsed.data,
      sizeBytes: bytes.length,
      version: crypto.randomUUID(),
      uploadedAt: new Date().toISOString()
    };
    const result = await this.db
      .prepare(
        'INSERT INTO document_attachments (document_id,household_id,filename,mime_type,size_bytes,content_base64,version,uploaded_at) SELECT d.id,d.household_id,?,?,?,?,?,? FROM household_documents d WHERE d.id=? AND d.household_id=? AND (SELECT coalesce(sum(size_bytes),0) FROM document_attachments WHERE household_id=?) + ? <= ? ON CONFLICT(document_id) DO NOTHING'
      )
      .bind(
        value.filename,
        value.mimeType,
        value.sizeBytes,
        encode(bytes),
        value.version,
        value.uploadedAt,
        id,
        context.householdId,
        context.householdId,
        value.sizeBytes,
        maxHouseholdAttachmentBytes
      )
      .run();
    if (result.meta.changes !== 1)
      throw new CasaError(
        'conflict',
        'This document already has a file, was removed, or the household storage limit was reached.'
      );
    return value;
  }
  async download(context: RequestContext, id: string) {
    await this.assertDocument(context, id);
    const row = await this.db
      .prepare(
        'SELECT ' +
          columns +
          ',content_base64 AS contentBase64 FROM document_attachments WHERE household_id=? AND document_id=?'
      )
      .bind(context.householdId, id)
      .first<AttachmentInfo & { contentBase64: string }>();
    if (!row) throw new CasaError('not-found', 'No file attached.');
    const meta = attachmentInfoSchema.parse(row);
    const bytes = Uint8Array.from(atob(row.contentBase64), (character) => character.charCodeAt(0));
    if (bytes.length !== meta.sizeBytes)
      throw new CasaError('conflict', 'Stored file could not be verified.');
    return new Response(bytes.buffer, {
      headers: {
        'Content-Type': meta.mimeType,
        'Content-Disposition': disposition(meta.filename),
        'Content-Length': String(bytes.length),
        ETag: `"${meta.version}"`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': 'sandbox',
        'Cross-Origin-Resource-Policy': 'same-origin'
      }
    });
  }
  async remove(context: RequestContext, id: string, version: unknown) {
    await this.assertDocument(context, id);
    const expected = idSchema.parse(version);
    const result = await this.db
      .prepare(
        'DELETE FROM document_attachments WHERE household_id=? AND document_id=? AND version=?'
      )
      .bind(context.householdId, id, expected)
      .run();
    if (result.meta.changes !== 1)
      throw new CasaError('conflict', 'Attachment changed or was removed. Refresh and try again.');
  }
}
