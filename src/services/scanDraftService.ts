import { Directory, File, Paths } from 'expo-file-system';

import { FileValidationError } from '@/utils/fileValidator';

/**
 * Persistent scan draft. ML Kit's scanner runs in a separate Android Activity; on low-memory
 * devices Android may kill/recreate the app while it is open, wiping all React state and
 * restarting at Home. The draft (staged image + form fields) lives in `documentDirectory`
 * so it can be restored when the app comes back.
 */
export interface ScanDraft {
  stagedUri: string | null;
  fileName: string | null;
  mimeType: string | null;
  inFlight: boolean;
  title: string;
  categoryId: string;
  expirationDate: string;
  reminderDays: number | null;
  notes: string;
  isFavorite: boolean;
  updatedAt: string;
}

const DRAFT_DIR = 'scan_drafts';
const DRAFT_FILE = 'draft.json';

function getDraftDirectory(): Directory {
  const dir = new Directory(Paths.document, DRAFT_DIR);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export function emptyDraft(): ScanDraft {
  return {
    stagedUri: null,
    fileName: null,
    mimeType: null,
    inFlight: false,
    title: '',
    categoryId: '',
    expirationDate: '',
    reminderDays: null,
    notes: '',
    isFavorite: false,
    updatedAt: new Date().toISOString(),
  };
}

export async function loadScanDraft(): Promise<ScanDraft | null> {
  try {
    const file = new File(getDraftDirectory(), DRAFT_FILE);
    if (!file.exists) {
      return null;
    }
    const parsed = JSON.parse(await file.text()) as ScanDraft;
    if (parsed.stagedUri && !new File(parsed.stagedUri).exists) {
      parsed.stagedUri = null;
    }
    return parsed;
  } catch (error) {
    console.warn('[scanDraft] load failed:', error);
    return null;
  }
}

/** Synchronous-ish check used by the root redirect (async wrapper). */
export async function hasPendingScanDraft(): Promise<boolean> {
  const draft = await loadScanDraft();
  return Boolean(draft && (draft.inFlight || draft.stagedUri));
}

export async function saveScanDraft(draft: ScanDraft): Promise<void> {
  try {
    const file = new File(getDraftDirectory(), DRAFT_FILE);
    file.create({ overwrite: true });
    file.write(JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }));
  } catch (error) {
    console.warn('[scanDraft] save failed:', error);
  }
}

export async function clearScanDraft(): Promise<void> {
  try {
    const dir = new Directory(Paths.document, DRAFT_DIR);
    if (dir.exists) {
      dir.delete();
    }
  } catch (error) {
    console.warn('[scanDraft] clear failed:', error);
  }
}

/**
 * Copies the scanner's temporary output (cache / content URI that may vanish when the scanner
 * Activity closes) into persistent `documentDirectory/scan_drafts/`. Throws on failure.
 */
export async function stageScanFile(
  sourceUri: string,
  fileName: string
): Promise<{ uri: string; size: number }> {
  const response = await fetch(sourceUri);
  if (!response.ok && response.status !== 0) {
    throw new FileValidationError('INVALID_FILE', `Cannot read scanned image (${response.status}).`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength === 0) {
    throw new FileValidationError('FILE_EMPTY', 'Scanned image is empty (0 bytes).');
  }

  const target = new File(getDraftDirectory(), fileName);
  target.create({ overwrite: true });
  await target.write(bytes);
  if (!target.exists || target.size === 0) {
    throw new FileValidationError('INVALID_FILE', 'Failed to persist scanned image.');
  }
  return { uri: target.uri, size: bytes.byteLength };
}
