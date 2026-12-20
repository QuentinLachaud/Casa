import { z } from 'zod';

export const maxAttachmentBytes = 768 * 1024;
export const maxHouseholdAttachmentBytes = 20 * 1024 * 1024;
export const attachmentTypes = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'text/plain'
] as const;
export const attachmentTypeSchema = z.enum(attachmentTypes);
export const attachmentInfoSchema = z.object({
  filename: z.string().min(1).max(180),
  mimeType: attachmentTypeSchema,
  sizeBytes: z.number().int().min(1).max(maxAttachmentBytes),
  version: z.string().uuid(),
  uploadedAt: z.string()
});
export type AttachmentInfo = z.infer<typeof attachmentInfoSchema>;
