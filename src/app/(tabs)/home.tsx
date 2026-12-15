import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  CategoryPixelIcon,
  DesktopBackground,
  DocumentFormModal,
  FileTypePixelBadge,
  PixelLockIcon,
  RetroButton,
  RetroWindow,
  ScanSuccessAnimation,
  SparklePixelIcon,
  StarFavoriteIcon,
  StatusBadge,
  TabHomePixelIcon,
  TabScanPixelIcon,
  TabVaultPixelIcon,
} from '@/components/y2k';
import { Y2KColors, Y2KFonts } from '@/constants/theme';
import { useCategoryStore } from '@/store/useCategoryStore';
import { useDocumentStore } from '@/store/useDocumentStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { formatFileSize } from '@/utils/fileValidator';

export default function HomeDashboardScreen() {
  const router = useRouter();
  const allDocuments = useDocumentStore((s) => s.allDocuments);
  const addDocument = useDocumentStore((s) => s.addDocument);
  const setSelectedCategoryId = useDocumentStore((s) => s.setSelectedCategoryId);
  const loadDocuments = useDocumentStore((s) => s.loadDocuments);
  const categories = useCategoryStore((s) => s.categories);
  const appLockEnabled = useSettingsStore((s) => s.appLockEnabled);
  const defaultReminderDays = useSettingsStore((s) => s.defaultReminderDays);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [showSuccessAnim, setShowSuccessAnim] = useState(false);

  const stats = useMemo(() => {
    let expiringSoon = 0;
    let expired = 0;
    for (const doc of allDocuments) {
      if (doc.status === 'expiring_soon') expiringSoon++;
      if (doc.status === 'expired') expired++;
    }
    return {
      total: allDocuments.length,
      expiringSoon,
      expired,
    };
  }, [allDocuments]);

  const expiringDocs = useMemo(
    () =>
      allDocuments
        .filter((d) => d.status === 'expiring_soon' || d.status === 'expired')
        .sort(
          (a, b) =>
            (a.days_until_expiration ?? 9999) - (b.days_until_expiration ?? 9999)
        )
        .slice(0, 5),
    [allDocuments]
  );

  const recentDocs = useMemo(() => allDocuments.slice(0, 5), [allDocuments]);

  const handleOpenCategoryInVault = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    loadDocuments({ categoryId }).catch(() => undefined);
    router.navigate('/(tabs)/vault');
  };

  return (
    <DesktopBackground>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>
          {/* 1. System Header Window */}
          <RetroWindow
            title="KEEPLY VAULT"
            titleColor={Y2KColors.periwinkle}
            icon={<TabHomePixelIcon size={16} accentColor="#FFFFFF" />}
            bodyColor={Y2KColors.surface}>
            <View style={styles.greetingRow}>
              <View style={styles.greetingLeft}>
                <View style={styles.statusPill}>
                  <PixelLockIcon
                    size={13}
                    unlocked={!appLockEnabled}
                    accentColor={appLockEnabled ? Y2KColors.mint : Y2KColors.butter}
                  />
                  <Text style={styles.statusPillText}>
                    {appLockEnabled ? 'PIN PROTECTED' : 'OFFLINE READY'}
                  </Text>
                </View>
                <Text style={styles.greetingTitle}>WELCOME BACK</Text>
                <Text style={styles.greetingSubtitle}>
                  Your personal documents, stored offline and secure.
                </Text>
              </View>
              <SparklePixelIcon size={24} />
            </View>

            {/* Quick Actions */}
            <View style={styles.quickActionsRow}>
              <RetroButton
                label="+ ADD FILE"
                variant="butter"
                size="md"
                icon={<TabVaultPixelIcon size={16} />}
                onPress={() => setAddModalOpen(true)}
                style={styles.quickActionBtn}
                fullWidth
              />
              <RetroButton
                label="SCAN DOC"
                variant="mint"
                size="md"
                icon={<TabScanPixelIcon size={16} />}
                onPress={() => router.navigate('/(tabs)/scan')}
                style={styles.quickActionBtn}
                fullWidth
              />
            </View>
          </RetroWindow>

          {/* 2. Retro Statistics Cards */}
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: Y2KColors.surface }]}>
              <Text style={styles.statNumber}>{stats.total}</Text>
              <Text style={styles.statCaption}>TOTAL FILES</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#FDF6D4' }]}>
              <Text style={styles.statNumber}>{stats.expiringSoon}</Text>
              <Text style={styles.statCaption}>EXPIRING</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#FCE1E1' }]}>
              <Text style={styles.statNumber}>{stats.expired}</Text>
              <Text style={styles.statCaption}>EXPIRED</Text>
            </View>
          </View>

          {/* 3. Category Folder Counts Summary */}
          <RetroWindow
            title="CATEGORIES"
            titleColor={Y2KColors.lilac}
            bodyColor={Y2KColors.surface}>
            <View style={styles.categoryGrid}>
              {categories.map((cat) => (
                <Pressable
                  key={cat.id}
                  onPress={() => handleOpenCategoryInVault(cat.id)}
                  style={({ pressed }) => [
                    styles.categoryTile,
                    pressed && styles.tilePressed,
                  ]}>
                  <View style={[styles.catIconBox, { backgroundColor: cat.color }]}>
                    <CategoryPixelIcon icon={cat.icon} size={18} accentColor={cat.color} />
                  </View>
                  <View style={styles.catTileTextCol}>
                    <Text numberOfLines={1} style={styles.catTileName}>
                      {cat.name}
                    </Text>
                    <Text style={styles.catTileCount}>{cat.document_count} files</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </RetroWindow>

          {/* 4. Expiring Soon / Attention Window */}
          <RetroWindow
            title="EXPIRING SOON"
            titleColor={stats.expired > 0 ? Y2KColors.coral : Y2KColors.butter}
            bodyColor={Y2KColors.surface}>
            {expiringDocs.length === 0 ? (
              <View style={styles.emptyBox}>
                <SparklePixelIcon size={20} color={Y2KColors.mint} />
                <Text style={styles.emptyTitle}>ALL DOCUMENTS CLEAR</Text>
                <Text style={styles.emptyDesc}>
                  No documents are expired or approaching expiration right now.
                </Text>
              </View>
            ) : (
              <View style={styles.docList}>
                {expiringDocs.map((doc) => (
                  <Pressable
                    key={doc.id}
                    onPress={() =>
                      router.push({
                        pathname: '/document/[id]',
                        params: { id: doc.id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.docRow,
                      pressed && styles.tilePressed,
                    ]}>
                    <FileTypePixelBadge fileType={doc.file_type} />
                    <View style={styles.docMain}>
                      <Text numberOfLines={1} style={styles.docTitle}>
                        {doc.title}
                      </Text>
                      <Text style={styles.docMeta}>
                        {doc.category_name} • Exp: {doc.expiration_date}
                      </Text>
                    </View>
                    <StatusBadge
                      status={doc.status}
                      daysUntilExpiration={doc.days_until_expiration}
                      blink
                      showDays
                    />
                  </Pressable>
                ))}
              </View>
            )}
          </RetroWindow>

          {/* 5. Recently Added Window */}
          <RetroWindow
            title="RECENT FILES"
            titleColor={Y2KColors.mint}
            bodyColor={Y2KColors.surface}>
            {recentDocs.length === 0 ? (
              <View style={styles.emptyBox}>
                <TabVaultPixelIcon size={24} />
                <Text style={styles.emptyTitle}>VAULT IS EMPTY</Text>
                <Text style={styles.emptyDesc}>
                  Tap + ADD FILE or SCAN DOC above to store your first important document.
                </Text>
              </View>
            ) : (
              <View style={styles.docList}>
                {recentDocs.map((doc) => (
                  <Pressable
                    key={doc.id}
                    onPress={() =>
                      router.push({
                        pathname: '/document/[id]',
                        params: { id: doc.id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.docRow,
                      pressed && styles.tilePressed,
                    ]}>
                    <FileTypePixelBadge fileType={doc.file_type} />
                    <View style={styles.docMain}>
                      <View style={styles.titleLine}>
                        <Text numberOfLines={1} style={styles.docTitle}>
                          {doc.title}
                        </Text>
                        {doc.is_favorite ? <StarFavoriteIcon size={13} filled /> : null}
                      </View>
                      <Text style={styles.docMeta}>
                        {doc.category_name} • {formatFileSize(doc.file_size)}
                      </Text>
                    </View>
                    <StatusBadge status={doc.status} />
                  </Pressable>
                ))}
              </View>
            )}
          </RetroWindow>
        </ScrollView>

        <DocumentFormModal
          visible={addModalOpen}
          mode="create"
          categories={categories}
          defaultReminderDays={defaultReminderDays}
          onClose={() => setAddModalOpen(false)}
          onSubmitCreate={async (input) => {
            await addDocument(input);
            setShowSuccessAnim(true);
          }}
        />

        <ScanSuccessAnimation
          visible={showSuccessAnim}
          title="DOCUMENT STORED!"
          message="Your file was copied securely into Keeply's local vault."
          onDismiss={() => setShowSuccessAnim(false)}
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
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  greetingLeft: {
    flex: 1,
    gap: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusPillText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.ink,
  },
  greetingTitle: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 10,
    lineHeight: 16,
    color: Y2KColors.ink,
  },
  greetingSubtitle: {
    fontFamily: Y2KFonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: Y2KColors.textSecondary,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickActionBtn: {
    flex: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderColor: Y2KColors.ink,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
  },
  statNumber: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 18,
    color: Y2KColors.ink,
  },
  statCaption: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.textSecondary,
    textAlign: 'center',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryTile: {
    width: '48.5%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
  },
  tilePressed: {
    backgroundColor: Y2KColors.chrome,
    transform: [{ translateX: 1 }, { translateY: 1 }],
  },
  catIconBox: {
    width: 32,
    height: 32,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catTileTextCol: {
    flex: 1,
  },
  catTileName: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 13,
    color: Y2KColors.ink,
  },
  catTileCount: {
    fontFamily: Y2KFonts.body,
    fontSize: 11.5,
    color: Y2KColors.textSecondary,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    gap: 6,
  },
  emptyTitle: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 8.5,
    color: Y2KColors.ink,
    textAlign: 'center',
  },
  emptyDesc: {
    fontFamily: Y2KFonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: Y2KColors.textSecondary,
    textAlign: 'center',
  },
  docList: {
    gap: 8,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 9,
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
  },
  docMain: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  docTitle: {
    flexShrink: 1,
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 13.5,
    color: Y2KColors.ink,
  },
  docMeta: {
    fontFamily: Y2KFonts.body,
    fontSize: 11.5,
    color: Y2KColors.textSecondary,
  },
});
