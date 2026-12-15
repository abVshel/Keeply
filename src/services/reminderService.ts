import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getDatabase, runInTransaction } from '@/db/database';
import type {
  CreateNotificationLogInput,
  DocumentRecord,
  NotificationLogRecord,
  NotificationLogRow,
} from '@/types';
import { getReminderTriggerDate } from '@/utils/expirationHelper';
import { generateId } from '@/utils/idGenerator';

export const KEEPLY_REMINDER_CHANNEL_ID = 'keeply-reminders';

let notificationHandlerConfigured = false;

/**
 * Detects the Expo Go client, where several `expo-notifications` native modules
 * (e.g. Android notification channels) are unavailable or crash.
 */
export function isExpoGo(): boolean {
  return (
    Constants.executionEnvironment === 'storeClient' || Constants.appOwnership === 'expo'
  );
}

function shouldSkipNotificationNative(): boolean {
  return Platform.OS === 'web';
}

function mapNotificationLogRow(row: NotificationLogRow): NotificationLogRecord {
  return {
    ...row,
    is_read: row.is_read === 1,
  };
}

/**
 * Configures foreground notification presentation and ensures the Android
 * notification channel exists. Safe to call multiple times.
 */
export async function initializeNotifications(): Promise<void> {
  if (shouldSkipNotificationNative()) {
    return;
  }

  if (!notificationHandlerConfigured) {
    try {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      notificationHandlerConfigured = true;
    } catch (error) {
      console.warn('[reminderService] setNotificationHandler failed:', error);
    }
  }

  // Android channels crash with NullPointerException inside Expo Go; skip there.
  if (Platform.OS === 'android' && !isExpoGo()) {
    try {
      await Notifications.setNotificationChannelAsync(KEEPLY_REMINDER_CHANNEL_ID, {
        name: 'Document Expiration Reminders',
        description: 'Alerts for documents expiring soon or expired.',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#2563EB',
        showBadge: true,
      });
    } catch (error) {
      console.warn('[reminderService] setNotificationChannelAsync failed:', error);
    }
  }
}

/**
 * Requests OS permission to schedule/display local notifications.
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (shouldSkipNotificationNative()) {
    return false;
  }

  try {
    await initializeNotifications();

    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) {
      return true;
    }

    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch (error) {
    console.warn('[reminderService] requestNotificationPermissions failed:', error);
    return false;
  }
}

/**
 * Checks whether local notification permission is currently granted without prompting.
 */
export async function hasNotificationPermission(): Promise<boolean> {
  if (shouldSkipNotificationNative()) {
    return false;
  }

  try {
    const status = await Notifications.getPermissionsAsync();
    return status.granted;
  } catch (error) {
    console.warn('[reminderService] getPermissionsAsync failed:', error);
    return false;
  }
}

/**
 * Schedules a local expiration reminder notification (BR-09) if permissions are granted
 * and the calculated trigger date is in the future. Returns the notification ID or `null`.
 */
export async function scheduleDocumentReminder(
  document: Pick<DocumentRecord, 'id' | 'title' | 'expiration_date' | 'reminder_days'>
): Promise<string | null> {
  if (shouldSkipNotificationNative()) {
    return null;
  }

  if (!document.expiration_date || !document.reminder_days) {
    return null;
  }

  const triggerDate = getReminderTriggerDate(document.expiration_date, document.reminder_days);
  if (!triggerDate) {
    return null;
  }

  try {
    const permitted = await hasNotificationPermission();
    if (!permitted) {
      return null;
    }

    await initializeNotifications();

    const dayLabel = document.reminder_days === 1 ? '1 day' : `${document.reminder_days} days`;
    const useChannel = Platform.OS === 'android' && !isExpoGo();
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Document Expiring Soon',
        body: `"${document.title}" expires in ${dayLabel} (${document.expiration_date}).`,
        data: {
          documentId: document.id,
          type: 'expiring_soon',
        },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: useChannel ? KEEPLY_REMINDER_CHANNEL_ID : undefined,
      },
    });

    return notificationId;
  } catch (error) {
    console.warn('[reminderService] scheduleNotificationAsync failed:', error);
    return null;
  }
}

/**
 * Cancels a previously scheduled local notification safely.
 */
export async function cancelDocumentReminder(
  notificationId: string | null | undefined
): Promise<void> {
  if (Platform.OS === 'web' || !notificationId) {
    return;
  }

  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (error) {
    console.warn('[reminderService] Failed to cancel scheduled notification:', notificationId, error);
  }
}

/**
 * Cancels all pending scheduled notifications in Keeply.
 */
export async function cancelAllScheduledReminders(): Promise<void> {
  if (shouldSkipNotificationNative()) {
    return;
  }
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('[reminderService] cancelAllScheduledNotificationsAsync failed:', error);
  }
}

export async function getNotificationLogs(limit = 100): Promise<NotificationLogRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<NotificationLogRow>(
    `SELECT id, document_id, title, body, type, is_read, created_at
     FROM notifications_log
     ORDER BY created_at DESC
     LIMIT ?;`,
    [limit]
  );
  return rows.map(mapNotificationLogRow);
}

export async function getUnreadNotificationCount(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ unread_count: number }>(
    `SELECT COUNT(*) AS unread_count FROM notifications_log WHERE is_read = 0;`
  );
  return row?.unread_count ?? 0;
}

export async function addNotificationLog(
  input: CreateNotificationLogInput
): Promise<NotificationLogRecord> {
  const id = generateId('notif');
  const createdAt = new Date().toISOString();

  await runInTransaction(async (db) => {
    await db.runAsync(
      `INSERT INTO notifications_log (id, document_id, title, body, type, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?);`,
      [id, input.document_id ?? null, input.title, input.body, input.type, createdAt]
    );
  });

  return {
    id,
    document_id: input.document_id ?? null,
    title: input.title,
    body: input.body,
    type: input.type,
    is_read: false,
    created_at: createdAt,
  };
}

export async function markNotificationAsRead(id: string): Promise<void> {
  await runInTransaction(async (db) => {
    await db.runAsync(`UPDATE notifications_log SET is_read = 1 WHERE id = ?;`, [id]);
  });
}

export async function markAllNotificationsAsRead(): Promise<void> {
  await runInTransaction(async (db) => {
    await db.runAsync(`UPDATE notifications_log SET is_read = 1 WHERE is_read = 0;`);
  });
}

export async function clearNotificationLogs(): Promise<void> {
  await runInTransaction(async (db) => {
    await db.runAsync(`DELETE FROM notifications_log;`);
  });
}
