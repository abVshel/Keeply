import type { DocumentStatus, ReminderDays } from '@/types';

/**
 * Fallback threshold (in days) used to flag a document as `expiring_soon`
 * when an `expiration_date` is set but `reminder_days` is NULL.
 */
export const DEFAULT_EXPIRING_SOON_DAYS = 30;

export const VALID_REMINDER_DAYS: readonly ReminderDays[] = [30, 14, 7, 1] as const;

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidReminderDays(value: unknown): value is ReminderDays {
  return value === 30 || value === 14 || value === 7 || value === 1;
}

/**
 * Normalizes a `Date` to local midnight (00:00:00.000) so calendar-day comparisons
 * are immune to time-of-day and DST hour differences.
 */
export function toLocalStartOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Parses an ISO date string (`YYYY-MM-DD` or full ISO-8601 timestamp) into a
 * local midnight `Date`. Returns `null` if invalid.
 */
export function parseISODateToLocalStartOfDay(isoDate: string | null | undefined): Date | null {
  if (!isoDate || typeof isoDate !== 'string') {
    return null;
  }

  const trimmed = isoDate.trim();
  if (!trimmed) {
    return null;
  }

  const dateOnlyMatch = ISO_DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const candidate = new Date(year, month - 1, day);

    // Reject rolled-over dates such as 2026-02-30
    if (
      candidate.getFullYear() !== year ||
      candidate.getMonth() !== month - 1 ||
      candidate.getDate() !== day
    ) {
      return null;
    }

    return candidate;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return toLocalStartOfDay(parsed);
}

export function isValidExpirationDate(isoDate: string | null | undefined): boolean {
  if (isoDate === null || isoDate === undefined || isoDate === '') {
    return true;
  }
  return parseISODateToLocalStartOfDay(isoDate) !== null;
}

/**
 * Returns the whole number of calendar days between `referenceDate` and `expirationDate`.
 * Positive = future, 0 = expires today, negative = already expired.
 * Returns `null` when `expirationDate` is absent (BR-07) or invalid.
 */
export function getDaysUntilExpiration(
  expirationDate: string | null | undefined,
  referenceDate: Date = new Date()
): number | null {
  const expirationDay = parseISODateToLocalStartOfDay(expirationDate);
  if (!expirationDay) {
    return null;
  }

  const today = toLocalStartOfDay(referenceDate);

  // Use UTC-normalized midnight timestamps for both calendar days to eliminate DST 23h/25h drift
  const expirationUtcMs = Date.UTC(
    expirationDay.getFullYear(),
    expirationDay.getMonth(),
    expirationDay.getDate()
  );
  const todayUtcMs = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());

  return Math.round((expirationUtcMs - todayUtcMs) / MS_PER_DAY);
}

/**
 * Pure function to dynamically compute document status (BR-07 & BR-08):
 * - No `expiration_date` -> `'active'` (BR-07)
 * - `expiration_date` strictly before current calendar day -> `'expired'` (BR-08)
 * - Within `reminder_days` (or `DEFAULT_EXPIRING_SOON_DAYS` when `reminder_days` is null) -> `'expiring_soon'` (BR-08)
 * - Otherwise -> `'active'`
 */
export function calculateDocumentStatus(
  expirationDate: string | null | undefined,
  reminderDays?: ReminderDays | number | null,
  referenceDate: Date = new Date()
): DocumentStatus {
  if (!expirationDate) {
    return 'active';
  }

  const daysRemaining = getDaysUntilExpiration(expirationDate, referenceDate);
  if (daysRemaining === null) {
    return 'active';
  }

  if (daysRemaining < 0) {
    return 'expired';
  }

  const thresholdDays =
    reminderDays !== null && reminderDays !== undefined && Number.isFinite(reminderDays)
      ? Math.max(0, Math.floor(reminderDays))
      : DEFAULT_EXPIRING_SOON_DAYS;

  if (daysRemaining <= thresholdDays) {
    return 'expiring_soon';
  }

  return 'active';
}

/**
 * Computes the exact local `Date` when a reminder notification should fire
 * (`reminderDays` before `expirationDate` at `hour:minute` local time).
 * Returns `null` if the trigger timestamp is already in the past or inputs are invalid.
 */
export function getReminderTriggerDate(
  expirationDate: string | null | undefined,
  reminderDays: ReminderDays | null | undefined,
  hour = 9,
  minute = 0,
  now: Date = new Date()
): Date | null {
  if (!expirationDate || !reminderDays || !isValidReminderDays(reminderDays)) {
    return null;
  }

  const expirationDay = parseISODateToLocalStartOfDay(expirationDate);
  if (!expirationDay) {
    return null;
  }

  const triggerDate = new Date(
    expirationDay.getFullYear(),
    expirationDay.getMonth(),
    expirationDay.getDate() - reminderDays,
    hour,
    minute,
    0,
    0
  );

  if (triggerDate.getTime() <= now.getTime()) {
    return null;
  }

  return triggerDate;
}

/**
 * Formats an expiration date string into canonical `YYYY-MM-DD` for consistent SQLite storage.
 */
export function normalizeExpirationDateISO(isoDate: string | null | undefined): string | null {
  if (!isoDate) {
    return null;
  }
  const parsed = parseISODateToLocalStartOfDay(isoDate);
  if (!parsed) {
    return null;
  }
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
