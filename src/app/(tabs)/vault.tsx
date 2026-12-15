import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  CategoryManagerModal,
  CategoryPixelIcon,
  DesktopBackground,
  DocumentFormModal,
  FileTypePixelBadge,
  PixelSearchIcon,
  RetroButton,
  RetroWindow,
  ScanSuccessAnimation,
  StarFavoriteIcon,
  StatusBadge,
  TabVaultPixelIcon,
} from '@/components/y2k';
import { Y2KColors, Y2KFonts } from '@/constants/theme';
import { useCategoryStore } from '@/store/useCategoryStore';
import { useDocumentStore } from '@/store/useDocumentStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import type { FileTypeFilter } from '@/types';
import { formatFileSize } from '@/utils/fileValidator';

const FILE_TYPE_CHIPS: { label: string; value: FileTypeFilter }[] = [
  { label: 'ALL', value: 'all' },
  { label: 'PDF', value: 'pdf' },
  { label: 'JPG', value: 'jpg' },
  { label: 'PNG', value: 'png' },
];

export default function VaultExplorerScreen() {
  const router = useRouter();
  const documents = useDocumentStore((s) => s.documents);
  const selectedCategoryId = useDocumentStore((s) => s.selectedCategoryId);
  const searchQuery = useDocumentStore((s) => s.searchQuery);
  const fileTypeFilter = useDocumentStore((s) => s.fileTypeFilter);
  const favoritesOnly = useDocumentStore((s) => s.favoritesOnly);
  const sortBy = useDocumentStore((s) => s.sortBy);

  const loadDocuments = useDocumentStore((s) => s.loadDocuments);
  const addDocument = useDocumentStore((s) => s.addDocument);
  const toggleFavorite = useDocumentStore((s) => s.toggleFavorite);
  const setSelectedCategoryId = useDocumentStore((s) => s.setSelectedCategoryId);
  const setSearchQuery = useDocumentStore((s) => s.setSearchQuery);
  const setFileTypeFilter = useDocumentStore((s) => s.setFileTypeFilter);
  const setFavoritesOnly = useDocumentStore((s) => s.setFavoritesOnly);
  const setSortBy = useDocumentStore((s) => s.setSortBy);
  const resetFilters = useDocumentStore((s) => s.resetFilters);

  const categories = useCategoryStore((s) => s.categories);
  const createCategory = useCategoryStore((s) => s.createCategory);
  const updateCategory = useCategoryStore((s) => s.updateCategory);
  const deleteCategory = useCategoryStore((s) => s.deleteCategory);

  const defaultReminderDays = useSettingsStore((s) => s.defaultReminderDays);

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [catManagerOpen, setCatManagerOpen] = useState(false);
  const [showSuccessAnim, setShowSuccessAnim] = useState(false);

  useEffect(() => {
    loadDocuments().catch(() => undefined);
  }, [
    selectedCategoryId,
    searchQuery,
    fileTypeFilter,
    favoritesOnly,
    sortBy,
    loadDocuments,
  ]);

  const isNewest = sortBy !== 'created_asc';
  const hasActiveFilter =
    Boolean(selectedCategoryId) ||
    Boolean(searchQuery.trim()) ||
    fileTypeFilter !== 'all' ||
    favoritesOnly;

  return (
    <DesktopBackground>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}>
          {/* 1. Explorer Toolbar & Search Window */}
          <RetroWindow
            title="DOCUMENT VAULT"
            titleColor={Y2KColors.butter}
            icon={<TabVaultPixelIcon size={16} />}
            bodyColor={Y2KColors.surface}>
            {/* Top Action Strip */}
            <View style={styles.toolbarRow}>
              <RetroButton
                label="+ ADD"
                variant="mint"
                size="sm"
                onPress={() => setAddModalOpen(true)}
              />
              <RetroButton
                label="FOLDERS"
                variant="lilac"
                size="sm"
                onPress={() => setCatManagerOpen(true)}
              />
              <View style={styles.spacer} />
              <Pressable
                onPress={() => setViewMode((v) => (v === 'list' ? 'grid' : 'list'))}
                style={styles.smallToggle}>
                <Text style={styles.smallToggleText}>
                  {viewMode === 'list' ? 'VIEW: LIST' : 'VIEW: GRID'}
                </Text>
              </Pressable>
            </View>

            {/* Retro Search Box */}
            <View style={styles.searchBar}>
              <PixelSearchIcon size={16} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search title, filename, or notes..."
                placeholderTextColor={Y2KColors.textMuted}
                style={styles.searchInput}
              />
              {searchQuery.length > 0 ? (
                <Pressable onPress={() => setSearchQuery('')} style={styles.clearBtn}>
                  <Text style={styles.clearBtnText}>CLR</Text>
                </Pressable>
              ) : null}
            </View>

            {/* Category Filter Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipStrip}>
              <Pressable
                onPress={() => setSelectedCategoryId(null)}
                style={[
                  styles.filterChip,
                  selectedCategoryId === null && styles.filterChipSelected,
                ]}>
                <Text style={styles.filterChipLabel}>ALL FOLDERS</Text>
              </Pressable>
              {categories.map((cat) => {
                const active = selectedCategoryId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setSelectedCategoryId(active ? null : cat.id)}
                    style={[
                      styles.filterChip,
                      active && { backgroundColor: cat.color, borderWidth: 2 },
                    ]}>
                    <CategoryPixelIcon icon={cat.icon} size={14} accentColor={cat.color} />
                    <Text style={styles.filterChipLabel}>
                      {cat.name} ({cat.document_count})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* File Type + Favorites + Sort Row */}
            <View style={styles.secondaryFilterRow}>
              <View style={styles.typeGroup}>
                {FILE_TYPE_CHIPS.map((chip) => {
                  const active = fileTypeFilter === chip.value;
                  return (
                    <Pressable
                      key={chip.value}
                      onPress={() => setFileTypeFilter(chip.value)}
                      style={[
                        styles.miniChip,
                        active && styles.miniChipActive,
                      ]}>
                      <Text style={styles.miniChipText}>{chip.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.rightControls}>
                <Pressable
                  onPress={() => setFavoritesOnly(!favoritesOnly)}
                  style={[
                    styles.miniChip,
                    styles.favChip,
                    favoritesOnly && styles.miniChipFavActive,
                  ]}>
                  <StarFavoriteIcon size={12} filled={favoritesOnly} />
                  <Text style={styles.miniChipText}>FAV</Text>
                </Pressable>

                <Pressable
                  onPress={() => setSortBy(isNewest ? 'created_asc' : 'created_desc')}
                  style={styles.miniChip}>
                  <Text style={styles.miniChipText}>
                    {isNewest ? 'NEWEST' : 'OLDEST'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </RetroWindow>

          {/* 2. Documents Explorer Window */}
          <RetroWindow
            title={`FILES (${documents.length})`}
            titleColor={Y2KColors.periwinkle}
            rightAccessory={
              hasActiveFilter ? (
                <Pressable onPress={resetFilters} style={styles.resetPill}>
                  <Text style={styles.resetPillText}>RESET</Text>
                </Pressable>
              ) : undefined
            }
            bodyColor={Y2KColors.surface}>
            {documents.length === 0 ? (
              <View style={styles.emptyState}>
                <TabVaultPixelIcon size={30} />
                <Text style={styles.emptyHeading}>NO MATCHING FILES</Text>
                <Text style={styles.emptySub}>
                  {hasActiveFilter
                    ? 'Try clearing your search or category/type filters.'
                    : 'Add a PDF or image from your device to start building your vault.'}
                </Text>
                {hasActiveFilter ? (
                  <RetroButton
                    label="CLEAR FILTERS"
                    variant="neutral"
                    size="sm"
                    onPress={resetFilters}
                  />
                ) : (
                  <RetroButton
                    label="+ ADD DOCUMENT"
                    variant="mint"
                    size="sm"
                    onPress={() => setAddModalOpen(true)}
                  />
                )}
              </View>
            ) : viewMode === 'list' ? (
              <View style={styles.listCol}>
                {documents.map((doc) => (
                  <Pressable
                    key={doc.id}
                    onPress={() =>
                      router.push({
                        pathname: '/document/[id]',
                        params: { id: doc.id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.docCardList,
                      pressed && styles.cardPressed,
                    ]}>
                    <View style={styles.cardTopRow}>
                      <View style={styles.badgesLeft}>
                        <FileTypePixelBadge fileType={doc.file_type} />
                        <View
                          style={[
                            styles.categoryTag,
                            { backgroundColor: doc.category_color },
                          ]}>
                          <CategoryPixelIcon
                            icon={doc.category_icon}
                            size={12}
                            accentColor={doc.category_color}
                          />
                          <Text style={styles.categoryTagText}>{doc.category_name}</Text>
                        </View>
                      </View>

                      <Pressable
                        hitSlop={10}
                        onPress={(e) => {
                          e.stopPropagation();
                          toggleFavorite(doc.id).catch(() => undefined);
                        }}>
                        <StarFavoriteIcon size={18} filled={doc.is_favorite} />
                      </Pressable>
                    </View>

                    <Text numberOfLines={1} style={styles.docTitle}>
                      {doc.title}
                    </Text>

                    <View style={styles.cardFooterRow}>
                      <Text numberOfLines={1} style={styles.docMeta}>
                        {formatFileSize(doc.file_size)}
                        {doc.expiration_date
                          ? ` • Exp: ${doc.expiration_date}`
                          : ' • No expiry'}
                      </Text>
                      <StatusBadge
                        status={doc.status}
                        daysUntilExpiration={doc.days_until_expiration}
                        blink={doc.status !== 'active'}
                      />
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : (
              <View style={styles.gridWrap}>
                {documents.map((doc) => (
                  <Pressable
                    key={doc.id}
                    onPress={() =>
                      router.push({
                        pathname: '/document/[id]',
                        params: { id: doc.id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.docCardGrid,
                      pressed && styles.cardPressed,
                    ]}>
                    <View style={styles.cardTopRow}>
                      <FileTypePixelBadge fileType={doc.file_type} />
                      <Pressable
                        hitSlop={8}
                        onPress={(e) => {
                          e.stopPropagation();
                          toggleFavorite(doc.id).catch(() => undefined);
                        }}>
                        <StarFavoriteIcon size={16} filled={doc.is_favorite} />
                      </Pressable>
                    </View>

                    <Text numberOfLines={2} style={styles.gridTitle}>
                      {doc.title}
                    </Text>

                    <Text numberOfLines={1} style={styles.gridCategory}>
                      {doc.category_name}
                    </Text>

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
          initialCategoryId={selectedCategoryId}
          defaultReminderDays={defaultReminderDays}
          onClose={() => setAddModalOpen(false)}
          onSubmitCreate={async (input) => {
            await addDocument(input);
            setShowSuccessAnim(true);
          }}
        />

        <CategoryManagerModal
          visible={catManagerOpen}
          categories={categories}
          onClose={() => setCatManagerOpen(false)}
          onCreateCategory={createCategory}
          onUpdateCategory={updateCategory}
          onDeleteCategory={deleteCategory}
        />

        <ScanSuccessAnimation
          visible={showSuccessAnim}
          title="ADDED TO VAULT!"
          message="Document verified and stored inside your encrypted local directory."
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
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  spacer: {
    flex: 1,
  },
  smallToggle: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    backgroundColor: Y2KColors.chrome,
  },
  smallToggleText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.ink,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    backgroundColor: Y2KColors.surface,
    paddingHorizontal: 10,
    height: 42,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: Y2KFonts.body,
    fontSize: 13.5,
    color: Y2KColors.ink,
    paddingVertical: 0,
  },
  clearBtn: {
    backgroundColor: Y2KColors.chrome,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  clearBtnText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.ink,
  },
  chipStrip: {
    gap: 7,
    paddingBottom: 10,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    backgroundColor: Y2KColors.surfaceAlt,
  },
  filterChipSelected: {
    backgroundColor: Y2KColors.periwinkle,
    borderWidth: 2,
  },
  filterChipLabel: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 12,
    color: Y2KColors.ink,
  },
  secondaryFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  typeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    backgroundColor: Y2KColors.chrome,
  },
  miniChipActive: {
    backgroundColor: Y2KColors.periwinkle,
    borderWidth: 2,
  },
  favChip: {
    backgroundColor: Y2KColors.surface,
  },
  miniChipFavActive: {
    backgroundColor: Y2KColors.butter,
    borderWidth: 2,
  },
  miniChipText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.ink,
  },
  resetPill: {
    backgroundColor: Y2KColors.butter,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  resetPillText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 6.5,
    color: Y2KColors.ink,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 14,
    gap: 10,
  },
  emptyHeading: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 9,
    color: Y2KColors.ink,
  },
  emptySub: {
    fontFamily: Y2KFonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: Y2KColors.textSecondary,
    textAlign: 'center',
  },
  listCol: {
    gap: 10,
  },
  docCardList: {
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    padding: 11,
    gap: 7,
  },
  cardPressed: {
    backgroundColor: Y2KColors.chrome,
    transform: [{ translateX: 1 }, { translateY: 1 }],
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  categoryTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
  },
  categoryTagText: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 11,
    color: Y2KColors.ink,
  },
  docTitle: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 15,
    color: Y2KColors.ink,
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  docMeta: {
    flex: 1,
    fontFamily: Y2KFonts.body,
    fontSize: 12,
    color: Y2KColors.textSecondary,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  docCardGrid: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    padding: 10,
    gap: 7,
  },
  gridTitle: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 13.5,
    lineHeight: 18,
    color: Y2KColors.ink,
    minHeight: 36,
  },
  gridCategory: {
    fontFamily: Y2KFonts.body,
    fontSize: 11.5,
    color: Y2KColors.textSecondary,
  },
});
