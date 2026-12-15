import { getDatabase, runInTransaction } from '@/db/database';
import {
  deleteFileFromVault,
  saveFileToVault,
} from '@/services/fileService';
import {
  cancelDocumentReminder,
  scheduleDocumentReminder,
} from '@/services/reminderService';
import type {
  CreateDocumentInput,
  DocumentQueryFilter,
  DocumentRecord,
  DocumentRow,
  DocumentWithMeta,
  ReminderDays,
  StoredVaultFile,
  UpdateDocumentInput,
} from '@/types';
import {
  calculateDocumentStatus,
  getDaysUntilExpiration,
  isValidExpirationDate,
  isValidReminderDays,
  normalizeExpirationDateISO,
} from '@/utils/expirationHelper';
import { generateId } from '@/utils/idGenerator';

export class DocumentServiceError extends Error {
  readonly code:
    | 'NOT_FOUND'
    | 'VALIDATION_ERROR'
    | 'CATEGORY_NOT_FOUND';

  constructor(
    code: 'NOT_FOUND' | 'VALIDATION_ERROR' | 'CATEGORY_NOT_FOUND',
    message: string
  ) {
    super(message);
    this.name = 'DocumentServiceError';
    this.code = code;
  }
}

type DocumentJoinedRow = DocumentRow & {
  category_name: string;
  category_icon: string;
  category_color: string;
};

function mapDocumentRow(row: DocumentRow): DocumentRecord {
  return {
    ...row,
    is_favorite: row.is_favorite === 1,
  };
}

function enrichDocumentRow(
  row: DocumentJoinedRow,
  referenceDate: Date = new Date()
): DocumentWithMeta {
  const base = mapDocumentRow(row);
  return {
    ...base,
    status: calculateDocumentStatus(base.expiration_date, base.reminder_days, referenceDate),
    days_until_expiration: getDaysUntilExpiration(base.expiration_date, referenceDate),
    category_name: row.category_name,
    category_icon: row.category_icon,
    category_color: row.category_color,
  };
}

function validateAndNormalizeReminder(
  expirationDate: string | null,
  reminderDays: ReminderDays | null | undefined
): ReminderDays | null {
  if (!expirationDate) {
    // BR-07 & BR-09: Without an expiration date, reminder lead time must be NULL
    return null;
  }

  if (reminderDays === null || reminderDays === undefined) {
    return null;
  }

  if (!isValidReminderDays(reminderDays)) {
    throw new DocumentServiceError(
      'VALIDATION_ERROR',
      'Reminder lead time must be 30, 14, 7, 1 days, or null.'
    );
  }

  return reminderDays;
}

const BASE_DOCUMENT_SELECT_SQL = `
  SELECT
    d.id,
    d.title,
    d.category_id,
    d.file_name,
    d.file_uri,
    d.file_type,
    d.file_size,
    d.expiration_date,
    d.reminder_days,
    d.notification_id,
    d.notes,
    d.is_favorite,
    d.created_at,
    d.updated_at,
    c.name AS category_name,
    c.icon AS category_icon,
    c.color AS category_color
  FROM documents d
  INNER JOIN categories c ON c.id = d.category_id
`;

/**
 * Queries documents with optional SQL filtering, dynamic expiration status computation (BR-08),
 * and sorting.
 */
export async function getDocuments(
  filter: DocumentQueryFilter = {}
): Promise<DocumentWithMeta[]> {
  const db = await getDatabase();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter.categoryId) {
    conditions.push('d.category_id = ?');
    params.push(filter.categoryId);
  }

  if (filter.favoritesOnly) {
    conditions.push('d.is_favorite = 1');
  }

  if (filter.fileType && filter.fileType !== 'all') {
    if (filter.fileType === 'jpg') {
      conditions.push("d.file_type IN ('jpg', 'jpeg')");
    } else {
      conditions.push('d.file_type = ?');
      params.push(filter.fileType);
    }
  }

  if (filter.searchQuery && filter.searchQuery.trim()) {
    const pattern = `%${filter.searchQuery.trim()}%`;
    conditions.push(
      '(d.title LIKE ? COLLATE NOCASE OR d.file_name LIKE ? COLLATE NOCASE OR COALESCE(d.notes, \'\') LIKE ? COLLATE NOCASE)'
    );
    params.push(pattern, pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderByClause = 'ORDER BY d.updated_at DESC';
  switch (filter.sortBy) {
    case 'created_desc':
      orderByClause = 'ORDER BY d.created_at DESC';
      break;
    case 'created_asc':
      orderByClause = 'ORDER BY d.created_at ASC';
      break;
    case 'title_asc':
      orderByClause = 'ORDER BY d.title COLLATE NOCASE ASC';
      break;
    case 'expiration_asc':
      orderByClause =
        'ORDER BY CASE WHEN d.expiration_date IS NULL THEN 1 ELSE 0 END ASC, d.expiration_date ASC, d.updated_at DESC';
      break;
    default:
      orderByClause = 'ORDER BY d.updated_at DESC';
      break;
  }

  const rows = await db.getAllAsync<DocumentJoinedRow>(
    `${BASE_DOCUMENT_SELECT_SQL} ${whereClause} ${orderByClause};`,
    params
  );

  const now = new Date();
  const enriched = rows.map((row) => enrichDocumentRow(row, now));

  if (filter.status && filter.status !== 'all') {
    return enriched.filter((doc) => doc.status === filter.status);
  }

  return enriched;
}

export async function getDocumentById(id: string): Promise<DocumentWithMeta | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<DocumentJoinedRow>(
    `${BASE_DOCUMENT_SELECT_SQL} WHERE d.id = ?;`,
    [id]
  );
  return row ? enrichDocumentRow(row) : null;
}

/**
 * Creates a new document record atomically across FileSystem and SQLite (BR-18).
 * If the SQLite transaction fails after copying the file to `vault/`, the copied file is removed.
 */
export async function createDocument(input: CreateDocumentInput): Promise<DocumentWithMeta> {
  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) {
    throw new DocumentServiceError('VALIDATION_ERROR', 'Document title is required.');
  }

  if (!isValidExpirationDate(input.expiration_date)) {
    throw new DocumentServiceError('VALIDATION_ERROR', 'Invalid expiration date format.');
  }

  const normalizedExpirationDate = normalizeExpirationDateISO(input.expiration_date);
  const normalizedReminderDays = validateAndNormalizeReminder(
    normalizedExpirationDate,
    input.reminder_days
  );

  const db = await getDatabase();
  const category = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM categories WHERE id = ?;`,
    [input.category_id]
  );
  if (!category) {
    throw new DocumentServiceError('CATEGORY_NOT_FOUND', 'Selected category does not exist.');
  }

  // Copy & validate file into FileSystem.documentDirectory/vault/ before DB insert
  const storedFile = await saveFileToVault({
    sourceUri: input.source_uri,
    fileName: input.file_name,
    mimeType: input.mime_type,
    fileSize: input.file_size,
  });

  const id = generateId('doc');
  const now = new Date().toISOString();
  const notes = input.notes?.trim() ? input.notes.trim() : null;
  const isFavoriteInt = input.is_favorite ? 1 : 0;

  try {
    await runInTransaction(async (txnDb) => {
      await txnDb.runAsync(
        `INSERT INTO documents (
          id, title, category_id, file_name, file_uri, file_type, file_size,
          expiration_date, reminder_days, notification_id, notes, is_favorite,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?);`,
        [
          id,
          trimmedTitle,
          input.category_id,
          storedFile.fileName,
          storedFile.fileUri,
          storedFile.fileType,
          storedFile.fileSize,
          normalizedExpirationDate,
          normalizedReminderDays,
          notes,
          isFavoriteInt,
          now,
          now,
        ]
      );
    });
  } catch (dbError) {
    // BR-18: Roll back FileSystem copy if SQLite transaction fails
    await deleteFileFromVault(storedFile.fileUri);
    throw dbError;
  }

  // Schedule reminder best-effort after DB commit
  if (normalizedExpirationDate && normalizedReminderDays) {
    const notificationId = await scheduleDocumentReminder({
      id,
      title: trimmedTitle,
      expiration_date: normalizedExpirationDate,
      reminder_days: normalizedReminderDays,
    });

    if (notificationId) {
      await runInTransaction(async (txnDb) => {
        await txnDb.runAsync(`UPDATE documents SET notification_id = ? WHERE id = ?;`, [
          notificationId,
          id,
        ]);
      });
    }
  }

  const created = await getDocumentById(id);
  if (!created) {
    throw new DocumentServiceError('NOT_FOUND', 'Failed to retrieve newly created document.');
  }
  return created;
}

/**
 * Updates document metadata and optionally replaces its underlying vault file (BR-11 & BR-18).
 * Safely deletes the old file ONLY after the SQLite transaction commits, and deletes the
 * newly copied file if the transaction rolls back.
 */
export async function updateDocument(
  id: string,
  input: UpdateDocumentInput
): Promise<DocumentWithMeta> {
  const existing = await getDocumentById(id);
  if (!existing) {
    throw new DocumentServiceError('NOT_FOUND', 'Document not found.');
  }

  const nextTitle = input.title !== undefined ? input.title.trim() : existing.title;
  if (!nextTitle) {
    throw new DocumentServiceError('VALIDATION_ERROR', 'Document title cannot be empty.');
  }

  const nextCategoryId = input.category_id ?? existing.category_id;
  if (input.category_id !== undefined && input.category_id !== existing.category_id) {
    const db = await getDatabase();
    const category = await db.getFirstAsync<{ id: string }>(
      `SELECT id FROM categories WHERE id = ?;`,
      [nextCategoryId]
    );
    if (!category) {
      throw new DocumentServiceError('CATEGORY_NOT_FOUND', 'Selected category does not exist.');
    }
  }

  if (input.expiration_date !== undefined && !isValidExpirationDate(input.expiration_date)) {
    throw new DocumentServiceError('VALIDATION_ERROR', 'Invalid expiration date format.');
  }

  const nextExpirationDate =
    input.expiration_date !== undefined
      ? normalizeExpirationDateISO(input.expiration_date)
      : existing.expiration_date;

  const rawNextReminder =
    input.reminder_days !== undefined ? input.reminder_days : existing.reminder_days;
  const nextReminderDays = validateAndNormalizeReminder(nextExpirationDate, rawNextReminder);

  const nextNotes =
    input.notes !== undefined
      ? input.notes?.trim()
        ? input.notes.trim()
        : null
      : existing.notes;
  const nextFavorite = input.is_favorite !== undefined ? input.is_favorite : existing.is_favorite;

  let replacementFile: StoredVaultFile | null = null;
  if (input.source_uri) {
    replacementFile = await saveFileToVault({
      sourceUri: input.source_uri,
      fileName: input.file_name ?? existing.file_name,
      mimeType: input.mime_type,
      fileSize: input.file_size,
    });
  }

  const nextFileName = replacementFile ? replacementFile.fileName : existing.file_name;
  const nextFileUri = replacementFile ? replacementFile.fileUri : existing.file_uri;
  const nextFileType = replacementFile ? replacementFile.fileType : existing.file_type;
  const nextFileSize = replacementFile ? replacementFile.fileSize : existing.file_size;
  const updatedAt = new Date().toISOString();

  const shouldRescheduleReminder =
    nextTitle !== existing.title ||
    nextExpirationDate !== existing.expiration_date ||
    nextReminderDays !== existing.reminder_days;

  try {
    await runInTransaction(async (txnDb) => {
      await txnDb.runAsync(
        `UPDATE documents
         SET title = ?,
             category_id = ?,
             file_name = ?,
             file_uri = ?,
             file_type = ?,
             file_size = ?,
             expiration_date = ?,
             reminder_days = ?,
             notes = ?,
             is_favorite = ?,
             updated_at = ?
         WHERE id = ?;`,
        [
          nextTitle,
          nextCategoryId,
          nextFileName,
          nextFileUri,
          nextFileType,
          nextFileSize,
          nextExpirationDate,
          nextReminderDays,
          nextNotes,
          nextFavorite ? 1 : 0,
          updatedAt,
          id,
        ]
      );
    });
  } catch (dbError) {
    // BR-18: Roll back newly copied replacement file if SQLite update failed
    if (replacementFile) {
      await deleteFileFromVault(replacementFile.fileUri);
    }
    throw dbError;
  }

  // BR-11: Delete old file safely AFTER SQLite transaction commits
  if (replacementFile && existing.file_uri !== replacementFile.fileUri) {
    await deleteFileFromVault(existing.file_uri);
  }

  if (shouldRescheduleReminder) {
    await cancelDocumentReminder(existing.notification_id);

    let nextNotificationId: string | null = null;
    if (nextExpirationDate && nextReminderDays) {
      nextNotificationId = await scheduleDocumentReminder({
        id,
        title: nextTitle,
        expiration_date: nextExpirationDate,
        reminder_days: nextReminderDays,
      });
    }

    if (nextNotificationId !== existing.notification_id) {
      await runInTransaction(async (txnDb) => {
        await txnDb.runAsync(`UPDATE documents SET notification_id = ? WHERE id = ?;`, [
          nextNotificationId,
          id,
        ]);
      });
    }
  }

  const updated = await getDocumentById(id);
  if (!updated) {
    throw new DocumentServiceError('NOT_FOUND', 'Failed to retrieve updated document.');
  }
  return updated;
}

/**
 * Toggles a document's favorite flag (BR-13) inside a SQLite transaction.
 */
export async function toggleDocumentFavorite(id: string): Promise<DocumentWithMeta> {
  const existing = await getDocumentById(id);
  if (!existing) {
    throw new DocumentServiceError('NOT_FOUND', 'Document not found.');
  }

  const nextFavorite = existing.is_favorite ? 0 : 1;
  const updatedAt = new Date().toISOString();

  await runInTransaction(async (txnDb) => {
    await txnDb.runAsync(
      `UPDATE documents SET is_favorite = ?, updated_at = ? WHERE id = ?;`,
      [nextFavorite, updatedAt, id]
    );
  });

  const updated = await getDocumentById(id);
  if (!updated) {
    throw new DocumentServiceError('NOT_FOUND', 'Document not found after favorite update.');
  }
  return updated;
}

/**
 * Deletes a document record inside a SQLite transaction and removes its local vault file
 * plus scheduled notification (BR-12 & BR-18).
 */
export async function deleteDocument(id: string): Promise<void> {
  const existing = await getDocumentById(id);
  if (!existing) {
    throw new DocumentServiceError('NOT_FOUND', 'Document not found.');
  }

  await runInTransaction(async (txnDb) => {
    await txnDb.runAsync(`DELETE FROM documents WHERE id = ?;`, [id]);
  });

  await deleteFileFromVault(existing.file_uri);
  await cancelDocumentReminder(existing.notification_id);
}
