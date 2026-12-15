import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  CATEGORY_COLOR_PALETTE,
  CATEGORY_ICON_OPTIONS,
  type PixelCategoryIconKey,
} from '@/constants/categories';
import { Y2KColors, Y2KFonts } from '@/constants/theme';
import type { CategoryWithCount, CreateCategoryInput, UpdateCategoryInput } from '@/types';

import { CategoryPixelIcon } from './PixelIcons';
import { RetroButton } from './RetroButton';
import { RetroConfirmDialog } from './RetroConfirmDialog';
import { RetroWindow } from './RetroWindow';

interface CategoryManagerModalProps {
  visible: boolean;
  categories: CategoryWithCount[];
  onClose: () => void;
  onCreateCategory: (input: CreateCategoryInput) => Promise<unknown>;
  onUpdateCategory: (id: string, input: UpdateCategoryInput) => Promise<unknown>;
  onDeleteCategory: (id: string) => Promise<void>;
}

export function CategoryManagerModal({
  visible,
  categories,
  onClose,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
}: CategoryManagerModalProps) {
  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(CATEGORY_COLOR_PALETTE[0]);
  const [selectedIcon, setSelectedIcon] = useState<PixelCategoryIconKey>('folder');
  const [editingCategory, setEditingCategory] = useState<CategoryWithCount | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [confirmTarget, setConfirmTarget] = useState<CategoryWithCount | null>(null);
  const [blockedTarget, setBlockedTarget] = useState<CategoryWithCount | null>(null);

  const resetForm = () => {
    setName('');
    setSelectedColor(CATEGORY_COLOR_PALETTE[0]);
    setSelectedIcon('folder');
    setEditingCategory(null);
    setErrorMsg(null);
  };

  const handleStartEdit = (cat: CategoryWithCount) => {
    setEditingCategory(cat);
    setName(cat.name);
    setSelectedColor(cat.color);
    setSelectedIcon((cat.icon as PixelCategoryIconKey) || 'folder');
    setErrorMsg(null);
  };

  const handleSaveCategory = async () => {
    setErrorMsg(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Category name cannot be empty.');
      return;
    }

    setBusy(true);
    try {
      if (editingCategory) {
        await onUpdateCategory(editingCategory.id, {
          name: trimmed,
          color: selectedColor,
          icon: selectedIcon,
        });
      } else {
        await onCreateCategory({
          name: trimmed,
          color: selectedColor,
          icon: selectedIcon,
        });
      }
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Category save failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestDelete = (cat: CategoryWithCount) => {
    setErrorMsg(null);
    // BR-06: Block deletion if category still contains documents
    if (cat.document_count > 0) {
      setBlockedTarget(cat);
      return;
    }
    setConfirmTarget(cat);
  };

  const handleConfirmDelete = async () => {
    if (!confirmTarget) return;
    setBusy(true);
    try {
      await onDeleteCategory(confirmTarget.id);
      if (editingCategory?.id === confirmTarget.id) {
        resetForm();
      }
      setConfirmTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete category.');
      setConfirmTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          <RetroWindow
            title="CATEGORIES"
            titleColor={Y2KColors.lilac}
            onClose={onClose}
            contentStyle={styles.windowContent}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollContent}>
              {errorMsg ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              {/* Create / Rename Custom Category Box */}
              <View style={styles.editorBox}>
                <Text style={styles.sectionTitle}>
                  {editingCategory
                    ? `RENAME CUSTOM: ${editingCategory.name.toUpperCase()}`
                    : '+ NEW CUSTOM FOLDER'}
                </Text>

                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Custom category name (e.g. Insurance, Travel)"
                  placeholderTextColor={Y2KColors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.subLabel}>ACCENT COLOR</Text>
                <View style={styles.swatchesRow}>
                  {CATEGORY_COLOR_PALETTE.map((hex) => (
                    <Pressable
                      key={hex}
                      onPress={() => setSelectedColor(hex)}
                      style={[
                        styles.colorSwatch,
                        { backgroundColor: hex },
                        selectedColor === hex && styles.colorSwatchActive,
                      ]}
                    />
                  ))}
                </View>

                <Text style={styles.subLabel}>PIXEL ICON</Text>
                <View style={styles.swatchesRow}>
                  {CATEGORY_ICON_OPTIONS.map((iconKey) => (
                    <Pressable
                      key={iconKey}
                      onPress={() => setSelectedIcon(iconKey)}
                      style={[
                        styles.iconChoice,
                        selectedIcon === iconKey && styles.iconChoiceActive,
                      ]}>
                      <CategoryPixelIcon
                        icon={iconKey}
                        size={18}
                        accentColor={selectedColor}
                      />
                    </Pressable>
                  ))}
                </View>

                <View style={styles.editorActions}>
                  {editingCategory ? (
                    <RetroButton
                      label="CANCEL"
                      variant="neutral"
                      size="sm"
                      onPress={resetForm}
                      disabled={busy}
                    />
                  ) : null}
                  <RetroButton
                    label={editingCategory ? 'UPDATE' : '+ ADD FOLDER'}
                    variant="mint"
                    size="sm"
                    onPress={handleSaveCategory}
                    disabled={busy}
                  />
                </View>
              </View>

              {/* Category List */}
              <Text style={styles.sectionTitle}>ALL FOLDERS ({categories.length})</Text>
              <View style={styles.listCol}>
                {categories.map((cat) => (
                  <View key={cat.id} style={styles.catRow}>
                    <View style={[styles.catBadge, { backgroundColor: cat.color }]}>
                      <CategoryPixelIcon icon={cat.icon} size={18} accentColor={cat.color} />
                    </View>
                    <View style={styles.catInfo}>
                      <Text style={styles.catName}>{cat.name}</Text>
                      <Text style={styles.catMeta}>
                        {cat.document_count} file(s) • {cat.is_default ? 'SYSTEM' : 'CUSTOM'}
                      </Text>
                    </View>

                    {cat.is_default ? (
                      <View style={styles.lockedTag}>
                        <Text style={styles.lockedTagText}>DEFAULT</Text>
                      </View>
                    ) : (
                      <View style={styles.rowBtns}>
                        <RetroButton
                          label="EDIT"
                          variant="butter"
                          size="sm"
                          onPress={() => handleStartEdit(cat)}
                        />
                        <RetroButton
                          label="DEL"
                          variant="coral"
                          size="sm"
                          onPress={() => handleRequestDelete(cat)}
                        />
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </ScrollView>
          </RetroWindow>
        </View>

        {/* BR-06 Non-empty Category Deletion Block */}
        <RetroConfirmDialog
          visible={Boolean(blockedTarget)}
          windowTitle="CANNOT DELETE"
          heading="FOLDER NOT EMPTY!"
          titleColor={Y2KColors.coral}
          singleAction
          message={
            blockedTarget
              ? `"${blockedTarget.name}" still contains ${blockedTarget.document_count} document(s). Reassign or delete its documents before removing this category.`
              : ''
          }
          onConfirm={() => setBlockedTarget(null)}
          onCancel={() => setBlockedTarget(null)}
        />

        {/* Empty Custom Category Deletion Confirmation */}
        <RetroConfirmDialog
          visible={Boolean(confirmTarget)}
          windowTitle="DELETE FOLDER"
          heading="WARNING — ARE YOU SURE?"
          message={
            confirmTarget
              ? `Permanently delete custom category "${confirmTarget.name}"?`
              : ''
          }
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmTarget(null)}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Y2KColors.overlay,
    justifyContent: 'center',
    padding: 14,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '90%',
    alignSelf: 'center',
  },
  windowContent: {
    padding: 0,
    maxHeight: 540,
  },
  scrollContent: {
    padding: 14,
    gap: 12,
  },
  errorBox: {
    backgroundColor: '#FCE1E1',
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 9,
  },
  errorText: {
    fontFamily: Y2KFonts.bodySemiBold,
    fontSize: 12.5,
    color: Y2KColors.ink,
  },
  editorBox: {
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 12,
    gap: 8,
  },
  sectionTitle: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 8.5,
    color: Y2KColors.ink,
  },
  subLabel: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7.5,
    color: Y2KColors.textSecondary,
    marginTop: 2,
  },
  input: {
    backgroundColor: Y2KColors.surface,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: Y2KFonts.body,
    fontSize: 13.5,
    color: Y2KColors.ink,
  },
  swatchesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  colorSwatch: {
    width: 26,
    height: 26,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
  },
  colorSwatchActive: {
    transform: [{ scale: 1.12 }],
    borderWidth: 3,
  },
  iconChoice: {
    width: 34,
    height: 34,
    backgroundColor: Y2KColors.surface,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChoiceActive: {
    backgroundColor: Y2KColors.butter,
    borderWidth: 2.5,
  },
  editorActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
  listCol: {
    gap: 8,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Y2KColors.surface,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 9,
  },
  catBadge: {
    width: 34,
    height: 34,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catInfo: {
    flex: 1,
  },
  catName: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 13.5,
    color: Y2KColors.ink,
  },
  catMeta: {
    fontFamily: Y2KFonts.body,
    fontSize: 11.5,
    color: Y2KColors.textSecondary,
  },
  lockedTag: {
    backgroundColor: Y2KColors.chrome,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  lockedTagText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.textSecondary,
  },
  rowBtns: {
    flexDirection: 'row',
    gap: 6,
  },
});
