import type { SupportedFileType } from '@/types';

export const ALLOWED_FILE_EXTENSIONS: readonly SupportedFileType[] = [
  'pdf',
  'jpg',
  'jpeg',
  'png',
] as const;

export const ALLOWED_MIME_TYPES: readonly string[] = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
] as const;

/** Maximum allowed file size per document: 20 MB (BR-17). */
export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
export const MAX_FILE_SIZE_LABEL = '20 MB';

export const FILE_TYPE_TO_MIME: Record<SupportedFileType, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

const MIME_TO_FILE_TYPE: Record<string, SupportedFileType> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
};

export class FileValidationError extends Error {
  readonly code: 'UNSUPPORTED_TYPE' | 'FILE_EMPTY' | 'FILE_TOO_LARGE' | 'INVALID_FILE';

  constructor(
    code: 'UNSUPPORTED_TYPE' | 'FILE_EMPTY' | 'FILE_TOO_LARGE' | 'INVALID_FILE',
    message: string
  ) {
    super(message);
    this.name = 'FileValidationError';
    this.code = code;
  }
}

export interface FileValidationInput {
  fileName?: string | null;
  uri: string;
  mimeType?: string | null;
  fileSize?: number | null;
}

export interface ValidatedFileMeta {
  fileName: string;
  fileType: SupportedFileType;
  mimeType: string;
}

/**
 * Extracts lowercase extension without leading dot from a file name or URI.
 */
export function extractFileExtension(fileNameOrUri: string): string | null {
  if (!fileNameOrUri) {
    return null;
  }

  const cleanPath = fileNameOrUri.split('?')[0].split('#')[0];
  const lastSegment = cleanPath.split('/').pop()?.split('\\').pop() ?? cleanPath;
  const lastDotIndex = lastSegment.lastIndexOf('.');

  if (lastDotIndex <= 0 || lastDotIndex === lastSegment.length - 1) {
    return null;
  }

  return lastSegment.slice(lastDotIndex + 1).toLowerCase();
}

export function isSupportedFileType(value: string | null | undefined): value is SupportedFileType {
  if (!value) {
    return false;
  }
  return (ALLOWED_FILE_EXTENSIONS as readonly string[]).includes(value.toLowerCase());
}

/**
 * Resolves a valid `SupportedFileType` (BR-02) from file name, URI, or MIME type.
 * If an explicit extension exists and is NOT supported, returns `null` rather than
 * trusting a spoofed MIME type.
 */
export function resolveSupportedFileType(
  fileName: string | null | undefined,
  uri: string,
  mimeType?: string | null
): SupportedFileType | null {
  const extFromName = fileName ? extractFileExtension(fileName) : null;
  if (extFromName !== null) {
    return isSupportedFileType(extFromName) ? (extFromName.toLowerCase() as SupportedFileType) : null;
  }

  const extFromUri = extractFileExtension(uri);
  if (extFromUri !== null) {
    return isSupportedFileType(extFromUri) ? (extFromUri.toLowerCase() as SupportedFileType) : null;
  }

  if (mimeType) {
    const normalizedMime = mimeType.split(';')[0].trim().toLowerCase();
    return MIME_TO_FILE_TYPE[normalizedMime] ?? null;
  }

  return null;
}

/**
 * Validates file byte size against BR-17 limits (non-empty and <= 20 MB).
 */
export function validateFileSize(
  fileSize: number | null | undefined,
  maxBytes: number = MAX_FILE_SIZE_BYTES
): { valid: true } | { valid: false; code: 'FILE_EMPTY' | 'FILE_TOO_LARGE'; message: string } {
  if (fileSize === null || fileSize === undefined || !Number.isFinite(fileSize)) {
    return { valid: true };
  }

  if (fileSize <= 0) {
    return {
      valid: false,
      code: 'FILE_EMPTY',
      message: 'Selected file is empty (0 bytes) and cannot be stored.',
    };
  }

  if (fileSize > maxBytes) {
    return {
      valid: false,
      code: 'FILE_TOO_LARGE',
      message: `File exceeds the maximum allowed size of ${MAX_FILE_SIZE_LABEL} (${formatFileSize(fileSize)}).`,
    };
  }

  return { valid: true };
}

/**
 * Sanitizes a user-facing file name while preserving its supported extension.
 */
export function sanitizeFileName(
  fileName: string | null | undefined,
  fileType: SupportedFileType
): string {
  const rawName = (fileName ?? '').trim();
  const baseWithoutDir = rawName.split('/').pop()?.split('\\').pop() ?? '';
  const lastDot = baseWithoutDir.lastIndexOf('.');
  const rawBase = lastDot > 0 ? baseWithoutDir.slice(0, lastDot) : baseWithoutDir;

  const cleanedBase = rawBase
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);

  const safeBase = cleanedBase || 'document';
  return `${safeBase}.${fileType}`;
}

/**
 * Validates both file type (BR-02) and declared file size (BR-17), returning normalized
 * metadata or throwing `FileValidationError`.
 */
export function assertValidDocumentFile(input: FileValidationInput): ValidatedFileMeta {
  if (!input.uri || typeof input.uri !== 'string' || !input.uri.trim()) {
    throw new FileValidationError('INVALID_FILE', 'Document file URI is required.');
  }

  const fileType = resolveSupportedFileType(input.fileName, input.uri, input.mimeType);
  if (!fileType) {
    throw new FileValidationError(
      'UNSUPPORTED_TYPE',
      'Unsupported file format. Only PDF, JPG, JPEG, and PNG files are allowed.'
    );
  }

  if (input.fileSize !== undefined && input.fileSize !== null) {
    const sizeCheck = validateFileSize(input.fileSize);
    if (!sizeCheck.valid) {
      throw new FileValidationError(sizeCheck.code, sizeCheck.message);
    }
  }

  return {
    fileName: sanitizeFileName(input.fileName, fileType),
    fileType,
    mimeType: FILE_TYPE_TO_MIME[fileType],
  };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}
