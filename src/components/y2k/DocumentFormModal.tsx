import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Y2KColors, Y2KFonts } from '@/constants/theme';
import {
  pickDocumentFromDevice,
  pickImageFromLibrary,
  type PickedDocumentAsset,
} from '@/services/fileService';
import type {
  CategoryWithCount,
  CreateDocumentInput,
  DocumentWithMeta,
  ReminderDays,
  UpdateDocumentInput,
} from '@/types';
import { isValidExpirationDate, VALID_REMINDER_DAYS } from '@/utils/expirationHelper';
import {
  assertValidDocumentFile,
  formatFileSize,
  MAX_FILE_SIZE_LABEL,
} from '@/utils/fileValidator';

import { CategoryPixelIcon, StarFavoriteIcon } from './PixelIcons';
import { RetroButton } from './RetroButton';
import { RetroWindow } from './RetroWindow';

interface DocumentFormModalProps {
  visible: boolean;
  mode: 'create' | 'edit';
  categories: CategoryWithCount[];
  initialDocument?: DocumentWithMeta | null;
  initialCategoryId?: string | null;
  defaultReminderDays?: ReminderDays | null;
  onClose: () => void;
  onSubmitCreate?: (input: CreateDocumentInput) => Promise<void>;
  onSubmitEdit?: (id: string, input: UpdateDocumentInput) => Promise<void>;
}

function addMonthsISO(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function DocumentFormModal({
  visible,
  mode,
  categories,
  initialDocument,
  initialCategoryId,
  defaultReminderDays = 30,
  onClose,
  onSubmitCreate,
  onSubmitEdit,
}: DocumentFormModalProps) {
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [expirationDate, setExpirationDate] = useState('');
  const [reminderDays, setReminderDays] = useState<ReminderDays | null>(defaultReminderDays);
  const [notes, setNotes] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [pickedFile, setPickedFile] = useState<PickedDocumentAsset | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setErrorMsg(null);
    setSubmitting(false);

    if (mode === 'edit' && initialDocument) {
      setTitle(initialDocument.title);
      setCategoryId(initialDocument.category_id);
      setExpirationDate(initialDocument.expiration_date ?? '');
      setReminderDays(initialDocument.reminder_days);
      setNotes(initialDocument.notes ?? '');
      setIsFavorite(initialDocument.is_favorite);
      setPickedFile(null);
    } else {
      setTitle('');
      setCategoryId(initialCategoryId ?? categories[0]?.id ?? 'cat_identity');
      setExpirationDate('');
      setReminderDays(defaultReminderDays);
      setNotes('');
      setIsFavorite(false);
      setPickedFile(null);
    }
  }, [
    visible,
    mode,
    initialDocument,
    initialCategoryId,
    categories,
    defaultReminderDays,
  ]);

  const handlePickDocument = async () => {
    setErrorMsg(null);
    try {
      const asset = await pickDocumentFromDevice();
      if (!asset) return;
      assertValidDocumentFile({
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
      });
      setPickedFile(asset);
      if (!title.trim()) {
        const cleanTitle = asset.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        setTitle(cleanTitle);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not select document.');
    }
  };

  const handlePickGallery = async () => {
    setErrorMsg(null);
    try {
      const asset = await pickImageFromLibrary();
      if (!asset) return;
      assertValidDocumentFile({
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
      });
      setPickedFile(asset);
      if (!title.trim()) {
        const cleanTitle = asset.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        setTitle(cleanTitle);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not select image.');
    }
  };

  const handleSave = async () => {
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Document title is required (BR-03).');
      return;
    }

    if (!categoryId) {
      setErrorMsg('Please select a category.');
      return;
    }

    if (mode === 'create' && !pickedFile) {
      setErrorMsg('Please attach a PDF, JPG, or PNG file first (BR-02).');
      return;
    }

    const trimmedExp = expirationDate.trim();
    if (trimmedExp && !isValidExpirationDate(trimmedExp)) {
      setErrorMsg('Expiration date must use valid YYYY-MM-DD format.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'create' && pickedFile && onSubmitCreate) {
        await onSubmitCreate({
          title: trimmedTitle,
          category_id: categoryId,
          source_uri: pickedFile.uri,
          file_name: pickedFile.fileName,
          mime_type: pickedFile.mimeType,
          file_size: pickedFile.fileSize,
          expiration_date: trimmedExp || null,
          reminder_days: trimmedExp ? reminderDays : null,
          notes: notes.trim() || null,
          is_favorite: isFavorite,
        });
      } else if (mode === 'edit' && initialDocument && onSubmitEdit) {
        await onSubmitEdit(initialDocument.id, {
          title: trimmedTitle,
          category_id: categoryId,
          source_uri: pickedFile?.uri,
          file_name: pickedFile?.fileName,
          mime_type: pickedFile?.mimeType,
          file_size: pickedFile?.fileSize,
          expiration_date: trimmedExp || null,
          reminder_days: trimmedExp ? reminderDays : null,
          notes: notes.trim() || null,
          is_favorite: isFavorite,
        });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save document.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}>
        <View style={styles.modalCard}>
          <RetroWindow
            title={mode === 'create' ? 'ADD DOCUMENT' : 'EDIT DOCUMENT'}
            titleColor={mode === 'create' ? Y2KColors.mint : Y2KColors.periwinkle}
            onClose={onClose}
            contentStyle={styles.windowContent}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollBody}>
              {errorMsg ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              {/* File Attachment Section */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {mode === 'create'
                    ? `1. SELECT FILE (MAX ${MAX_FILE_SIZE_LABEL})`
                    : '1. REPLACE FILE (OPTIONAL)'}
                </Text>
                <View style={styles.pickerRow}>
                  <RetroButton
                    label="FILE / PDF"
                    variant="butter"
                    size="sm"
                    onPress={handlePickDocument}
                    style={styles.flexBtn}
                    fullWidth
                  />
                  <RetroButton
                    label="GALLERY IMG"
                    variant="lilac"
                    size="sm"
                    onPress={handlePickGallery}
                    style={styles.flexBtn}
                    fullWidth
                  />
                </View>

                {pickedFile ? (
                  <View style={styles.selectedFileBox}>
                    <Text numberOfLines={1} style={styles.selectedFileName}>
                      {pickedFile.fileName}
                    </Text>
                    <Text style={styles.selectedFileMeta}>
                      {pickedFile.fileSize ? formatFileSize(pickedFile.fileSize) : 'Ready to import'}
                    </Text>
                  </View>
                ) : mode === 'edit' && initialDocument ? (
                  <View style={styles.selectedFileBox}>
                    <Text numberOfLines={1} style={styles.selectedFileName}>
                      Current: {initialDocument.file_name}
                    </Text>
                    <Text style={styles.selectedFileMeta}>
                      {formatFileSize(initialDocument.file_size)} ({initialDocument.file_type.toUpperCase()})
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Document Title */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelWithAction}>
                  <Text style={styles.fieldLabel}>2. DOCUMENT TITLE *</Text>
                  <Pressable
                    onPress={() => setIsFavorite((prev) => !prev)}
                    style={styles.favToggle}>
                    <StarFavoriteIcon size={16} filled={isFavorite} />
                    <Text style={styles.favToggleText}>
                      {isFavorite ? 'FAVORITED' : 'MARK FAV'}
                    </Text>
                  </Pressable>
                </View>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. National ID Card (KTP) / Passport"
                  placeholderTextColor={Y2KColors.textMuted}
                  style={styles.input}
                />
              </View>

              {/* Category Selector */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>3. CATEGORY *</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}>
                  {categories.map((cat) => {
                    const selected = cat.id === categoryId;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setCategoryId(cat.id)}
                        style={[
                          styles.catChip,
                          { backgroundColor: selected ? cat.color : Y2KColors.surface },
                          selected && styles.catChipSelected,
                        ]}>
                        <CategoryPixelIcon
                          icon={cat.icon}
                          size={16}
                          accentColor={cat.color}
                        />
                        <Text style={styles.catChipText}>{cat.name}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Expiration Date */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>4. EXPIRATION DATE (OPTIONAL)</Text>
                <TextInput
                  value={expirationDate}
                  onChangeText={setExpirationDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={Y2KColors.textMuted}
                  autoCapitalize="none"
                  style={styles.input}
                />
                <View style={styles.presetsRow}>
                  {[
                    { label: '+6M', months: 6 },
                    { label: '+1Y', months: 12 },
                    { label: '+5Y', months: 60 },
                  ].map((preset) => (
                    <Pressable
                      key={preset.label}
                      onPress={() => setExpirationDate(addMonthsISO(preset.months))}
                      style={styles.presetChip}>
                      <Text style={styles.presetChipText}>{preset.label}</Text>
                    </Pressable>
                  ))}
                  <Pressable
                    onPress={() => setExpirationDate('')}
                    style={[styles.presetChip, styles.presetClear]}>
                    <Text style={styles.presetChipText}>NONE</Text>
                  </Pressable>
                </View>
              </View>

              {/* Reminder Lead Days */}
              {expirationDate.trim().length > 0 ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>5. REMINDER ALERT</Text>
                  <View style={styles.presetsRow}>
                    <Pressable
                      onPress={() => setReminderDays(null)}
                      style={[
                        styles.presetChip,
                        reminderDays === null && styles.presetChipActive,
                      ]}>
                      <Text style={styles.presetChipText}>OFF</Text>
                    </Pressable>
                    {VALID_REMINDER_DAYS.map((days) => (
                      <Pressable
                        key={days}
                        onPress={() => setReminderDays(days)}
                        style={[
                          styles.presetChip,
                          reminderDays === days && styles.presetChipActive,
                        ]}>
                        <Text style={styles.presetChipText}>{days}D</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {/* Notes */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>NOTES (OPTIONAL)</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Document number, issuer, renewal instructions..."
                  placeholderTextColor={Y2KColors.textMuted}
                  multiline
                  numberOfLines={3}
                  style={[styles.input, styles.textArea]}
                />
              </View>

              <View style={styles.footerActions}>
                <RetroButton
                  label="CANCEL"
                  variant="neutral"
                  onPress={onClose}
                  disabled={submitting}
                  style={styles.flexBtn}
                  fullWidth
                />
                <RetroButton
                  label={submitting ? 'SAVING...' : 'SAVE FILE'}
                  variant="mint"
                  onPress={handleSave}
                  disabled={submitting}
                  style={styles.flexBtn}
                  fullWidth
                />
              </View>
            </ScrollView>
          </RetroWindow>
        </View>
      </KeyboardAvoidingView>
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
    maxHeight: '92%',
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  windowContent: {
    padding: 0,
    maxHeight: 560,
  },
  scrollBody: {
    padding: 14,
    gap: 14,
  },
  errorBox: {
    backgroundColor: '#FCE1E1',
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 10,
  },
  errorText: {
    fontFamily: Y2KFonts.bodySemiBold,
    fontSize: 12.5,
    color: Y2KColors.ink,
  },
  fieldGroup: {
    gap: 6,
  },
  labelWithAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 8,
    lineHeight: 13,
    color: Y2KColors.ink,
  },
  favToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    backgroundColor: Y2KColors.surfaceAlt,
  },
  favToggleText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.ink,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flexBtn: {
    flex: 1,
  },
  selectedFileBox: {
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  selectedFileName: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 13,
    color: Y2KColors.ink,
  },
  selectedFileMeta: {
    fontFamily: Y2KFonts.body,
    fontSize: 11.5,
    color: Y2KColors.textSecondary,
  },
  input: {
    backgroundColor: Y2KColors.surface,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontFamily: Y2KFonts.body,
    fontSize: 14,
    color: Y2KColors.ink,
  },
  textArea: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
  },
  catChipSelected: {
    transform: [{ translateY: -1 }],
  },
  catChipText: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 12.5,
    color: Y2KColors.ink,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  presetChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    backgroundColor: Y2KColors.chrome,
  },
  presetChipActive: {
    backgroundColor: Y2KColors.butter,
    borderWidth: 2,
  },
  presetClear: {
    backgroundColor: Y2KColors.surface,
  },
  presetChipText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7.5,
    color: Y2KColors.ink,
  },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
