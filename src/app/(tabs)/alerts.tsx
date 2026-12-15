import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  DesktopBackground,
  FileTypePixelBadge,
  PixelCheckmarkIcon,
  RetroButton,
  RetroConfirmDialog,
  RetroWindow,
  SparklePixelIcon,
  StatusBadge,
  TabAlertsPixelIcon,
} from '@/components/y2k';
import { Y2KColors, Y2KFonts } from '@/constants/theme';
import {
  addNotificationLog,
  clearNotificationLogs,
  getNotificationLogs,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/services/reminderService';
import { useDocumentStore } from '@/store/useDocumentStore';
import type { NotificationLogRecord } from '@/types';

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.toISOString().slice(0, 10)} ${date.toTimeString().slice(0, 5)}`;
}

export default function AlertsCenterScreen() {
  const router = useRouter();
  const allDocuments = useDocumentStore((s) => s.allDocuments);

  const [logs, setLogs] = useState<NotificationLogRecord[]>([]);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const attentionDocs = useMemo(
    () =>
      allDocuments
        .filter((d) => d.status === 'expired' || d.status === 'expiring_soon')
        .sort(
          (a, b) =>
            (a.days_until_expiration ?? 9999) - (b.days_until_expiration ?? 9999)
        ),
    [allDocuments]
  );

  const syncAndLoadLogs = useCallback(async () => {
    try {
      const existing = await getNotificationLogs(120);
      const existingKeys = new Set(
        existing.map((item) => `${item.document_id ?? 'sys'}:${item.type}`)
      );

      let addedNew = false;
      for (const doc of attentionDocs) {
        if (doc.status !== 'expiring_soon' && doc.status !== 'expired') continue;
        const key = `${doc.id}:${doc.status}`;
        if (!existingKeys.has(key)) {
          const days = doc.days_until_expiration ?? 0;
          const title =
            doc.status === 'expired' ? 'Document Expired' : 'Document Expiring Soon';
          const body =
            doc.status === 'expired'
              ? `"${doc.title}" expired on ${doc.expiration_date}.`
              : `"${doc.title}" expires in ${days} day(s) (${doc.expiration_date}).`;
          await addNotificationLog({
            document_id: doc.id,
            title,
            body,
            type: doc.status,
          });
          addedNew = true;
        }
      }

      const refreshed = addedNew ? await getNotificationLogs(120) : existing;
      setLogs(refreshed);
    } catch (error) {
      console.warn('[Alerts] Failed to load notification logs:', error);
    }
  }, [attentionDocs]);

  useFocusEffect(
    useCallback(() => {
      syncAndLoadLogs();
    }, [syncAndLoadLogs])
  );

  const unreadCount = useMemo(
    () => logs.filter((l) => !l.is_read).length,
    [logs]
  );

  const handleTapLog = async (log: NotificationLogRecord) => {
    if (!log.is_read) {
      await markNotificationAsRead(log.id);
      setLogs((prev) =>
        prev.map((item) => (item.id === log.id ? { ...item, is_read: true } : item))
      );
    }
    if (log.document_id) {
      const targetExists = allDocuments.some((d) => d.id === log.document_id);
      if (targetExists) {
        router.push({
          pathname: '/document/[id]',
          params: { id: log.document_id },
        });
      }
    }
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsAsRead();
    setLogs((prev) => prev.map((item) => ({ ...item, is_read: true })));
  };

  const handleClearHistory = async () => {
    await clearNotificationLogs();
    setLogs([]);
    setConfirmClearOpen(false);
  };

  return (
    <DesktopBackground>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>
          {/* 1. Active Expiring / Expired Documents */}
          <RetroWindow
            title={`UPCOMING ALERTS (${attentionDocs.length})`}
            titleColor={Y2KColors.coral}
            icon={<TabAlertsPixelIcon size={16} />}
            bodyColor={Y2KColors.surface}>
            {attentionDocs.length === 0 ? (
              <View style={styles.emptyBlock}>
                <SparklePixelIcon size={22} color={Y2KColors.mint} />
                <Text style={styles.emptyTitle}>NO URGENT DOCUMENTS</Text>
                <Text style={styles.emptyDesc}>
                  Every document in your vault is currently active and up to date.
                </Text>
              </View>
            ) : (
              <View style={styles.listCol}>
                {attentionDocs.map((doc) => (
                  <Pressable
                    key={doc.id}
                    onPress={() =>
                      router.push({
                        pathname: '/document/[id]',
                        params: { id: doc.id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.alertCard,
                      doc.status === 'expired' ? styles.alertCardExpired : styles.alertCardSoon,
                      pressed && styles.cardPressed,
                    ]}>
                    <View style={styles.alertTopRow}>
                      <FileTypePixelBadge fileType={doc.file_type} />
                      <StatusBadge
                        status={doc.status}
                        daysUntilExpiration={doc.days_until_expiration}
                        blink
                        showDays
                      />
                    </View>
                    <Text numberOfLines={1} style={styles.alertDocTitle}>
                      {doc.title}
                    </Text>
                    <Text style={styles.alertDocMeta}>
                      Folder: {doc.category_name} • Due: {doc.expiration_date}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </RetroWindow>

          {/* 2. Notification Log History */}
          <RetroWindow
            title={`ALERT HISTORY (${logs.length})`}
            titleColor={Y2KColors.butter}
            bodyColor={Y2KColors.surface}>
            {logs.length > 0 ? (
              <View style={styles.logToolbar}>
                <RetroButton
                  label="MARK ALL READ"
                  variant="mint"
                  size="sm"
                  icon={<PixelCheckmarkIcon size={12} />}
                  onPress={handleMarkAllRead}
                  disabled={unreadCount === 0}
                />
                <RetroButton
                  label="CLEAR LOG"
                  variant="neutral"
                  size="sm"
                  onPress={() => setConfirmClearOpen(true)}
                />
              </View>
            ) : null}

            {logs.length === 0 ? (
              <View style={styles.emptyBlock}>
                <TabAlertsPixelIcon size={24} />
                <Text style={styles.emptyTitle}>LOG HISTORY EMPTY</Text>
                <Text style={styles.emptyDesc}>
                  System and expiration notifications will be recorded here automatically.
                </Text>
              </View>
            ) : (
              <View style={styles.listCol}>
                {logs.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => handleTapLog(item)}
                    style={({ pressed }) => [
                      styles.logCard,
                      !item.is_read && styles.logCardUnread,
                      pressed && styles.cardPressed,
                    ]}>
                    <View style={styles.logHeader}>
                      <View style={styles.logTitleRow}>
                        {!item.is_read ? <View style={styles.unreadDot} /> : null}
                        <Text style={styles.logTitle}>{item.title}</Text>
                      </View>
                      <Text style={styles.logTime}>{formatTimestamp(item.created_at)}</Text>
                    </View>
                    <Text style={styles.logBody}>{item.body}</Text>
                    <View style={styles.logFooter}>
                      <Text style={styles.logHint}>
                        {item.document_id ? 'TAP TO OPEN DOCUMENT >' : 'SYSTEM EVENT'}
                      </Text>
                      {!item.is_read ? (
                        <Pressable
                          hitSlop={8}
                          onPress={(e) => {
                            e.stopPropagation();
                            markNotificationAsRead(item.id).then(() => {
                              setLogs((prev) =>
                                prev.map((l) =>
                                  l.id === item.id ? { ...l, is_read: true } : l
                                )
                              );
                            });
                          }}
                          style={styles.readChip}>
                          <Text style={styles.readChipText}>MARK READ</Text>
                        </Pressable>
                      ) : (
                        <Text style={styles.readDoneText}>READ</Text>
                      )}
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </RetroWindow>
        </ScrollView>

        <RetroConfirmDialog
          visible={confirmClearOpen}
          windowTitle="CLEAR HISTORY"
          heading="WARNING — CLEAR ALERTS?"
          message="Clear all alert history entries? Your vault documents will not be affected."
          onConfirm={handleClearHistory}
          onCancel={() => setConfirmClearOpen(false)}
        />
      </SafeAreaView>
    </DesktopBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 16,
  },
  emptyBlock: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
    gap: 7,
  },
  emptyTitle: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 8.5,
    color: Y2KColors.ink,
  },
  emptyDesc: {
    fontFamily: Y2KFonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: Y2KColors.textSecondary,
    textAlign: 'center',
  },
  listCol: {
    gap: 10,
  },
  alertCard: {
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    padding: 11,
    gap: 5,
  },
  alertCardSoon: {
    backgroundColor: '#FDF6D4',
  },
  alertCardExpired: {
    backgroundColor: '#FCE1E1',
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ translateX: 1 }, { translateY: 1 }],
  },
  alertTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  alertDocTitle: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 14.5,
    color: Y2KColors.ink,
  },
  alertDocMeta: {
    fontFamily: Y2KFonts.body,
    fontSize: 12,
    color: Y2KColors.textSecondary,
  },
  logToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  logCard: {
    backgroundColor: Y2KColors.surface,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 10,
    gap: 5,
  },
  logCardUnread: {
    backgroundColor: Y2KColors.surfaceAlt,
  },
  logHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  logTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    backgroundColor: Y2KColors.coral,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
  },
  logTitle: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 13.5,
    color: Y2KColors.ink,
  },
  logTime: {
    fontFamily: Y2KFonts.body,
    fontSize: 11,
    color: Y2KColors.textMuted,
  },
  logBody: {
    fontFamily: Y2KFonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: Y2KColors.textSecondary,
  },
  logFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  logHint: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 6.8,
    color: Y2KColors.periwinkle,
  },
  readChip: {
    backgroundColor: Y2KColors.mint,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
  },
  readChipText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 6.5,
    color: Y2KColors.ink,
  },
  readDoneText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 6.5,
    color: Y2KColors.textMuted,
  },
});
