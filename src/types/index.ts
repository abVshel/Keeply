export type SupportedFileType = 'pdf' | 'jpg' | 'jpeg' | 'png';

export type DocumentStatus = 'active' | 'expiring_soon' | 'expired';

export type ReminderDays = 30 | 14 | 7 | 1;

export type NotificationLogType = 'expiring_soon' | 'expired' | 'system';

export type ThemePreference = 'system' | 'light' | 'dark';

export type FileTypeFilter = 'all' | 'pdf' | 'jpg' | 'png';

export type DocumentSortOption =
  | 'updated_desc'
  | 'created_desc'
  | 'created_asc'
  | 'title_asc'
  | 'expiration_asc';

/**
 * Raw SQLite row representation for `categories`.
 */
export interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  is_default: number;
  created_at: string;
}

/**
 * Domain model for a document category.
 */
export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  is_default: boolean;
  created_at: string;
}

export interface CategoryWithCount extends Category {
  document_count: number;
}

export interface CreateCategoryInput {
  name: string;
  icon: string;
  color: string;
}

export interface UpdateCategoryInput {
  name?: string;
  icon?: string;
  color?: string;
}

/**
 * Raw SQLite row representation for `documents`.
 */
export interface DocumentRow {
  id: string;
  title: string;
  category_id: string;
  file_name: string;
  file_uri: string;
  file_type: SupportedFileType;
  file_size: number;
  expiration_date: string | null;
  reminder_days: ReminderDays | null;
  notification_id: string | null;
  notes: string | null;
  is_favorite: number;
  created_at: string;
  updated_at: string;
}

/**
 * Domain model for a stored document.
 */
export interface DocumentRecord {
  id: string;
  title: string;
  category_id: string;
  file_name: string;
  file_uri: string;
  file_type: SupportedFileType;
  file_size: number;
  expiration_date: string | null;
  reminder_days: ReminderDays | null;
  notification_id: string | null;
  notes: string | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Document enriched with dynamic expiration status and joined category metadata.
 */
export interface DocumentWithMeta extends DocumentRecord {
  status: DocumentStatus;
  days_until_expiration: number | null;
  category_name: string;
  category_icon: string;
  category_color: string;
}

export interface DocumentQueryFilter {
  categoryId?: string | null;
  searchQuery?: string;
  fileType?: FileTypeFilter;
  status?: DocumentStatus | 'all';
  favoritesOnly?: boolean;
  sortBy?: DocumentSortOption;
}

export interface CreateDocumentInput {
  title: string;
  category_id: string;
  source_uri: string;
  file_name: string;
  mime_type?: string | null;
  file_size?: number | null;
  expiration_date?: string | null;
  reminder_days?: ReminderDays | null;
  notes?: string | null;
  is_favorite?: boolean;
}

export interface UpdateDocumentInput {
  title?: string;
  category_id?: string;
  source_uri?: string;
  file_name?: string;
  mime_type?: string | null;
  file_size?: number | null;
  expiration_date?: string | null;
  reminder_days?: ReminderDays | null;
  notes?: string | null;
  is_favorite?: boolean;
}

/**
 * Raw SQLite row representation for `notifications_log`.
 */
export interface NotificationLogRow {
  id: string;
  document_id: string | null;
  title: string;
  body: string;
  type: NotificationLogType;
  is_read: number;
  created_at: string;
}

/**
 * Domain model for `notifications_log`.
 */
export interface NotificationLogRecord {
  id: string;
  document_id: string | null;
  title: string;
  body: string;
  type: NotificationLogType;
  is_read: boolean;
  created_at: string;
}

export interface CreateNotificationLogInput {
  document_id?: string | null;
  title: string;
  body: string;
  type: NotificationLogType;
}

export interface StoredVaultFile {
  fileName: string;
  storedFileName: string;
  fileUri: string;
  fileType: SupportedFileType;
  fileSize: number;
  mimeType: string;
}

export interface SecuritySettings {
  appLockEnabled: boolean;
  biometricEnabled: boolean;
  autoLockEnabled: boolean;
  notificationsEnabled: boolean;
  hasPin: boolean;
}

export interface BiometricCapabilities {
  hasHardware: boolean;
  isEnrolled: boolean;
  supportedTypes: number[];
  securityLevel: number;
}
