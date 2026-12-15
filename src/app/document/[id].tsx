import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  CategoryPixelIcon,
  DesktopBackground,
  DocumentFormModal,
  FileTypePixelBadge,
  PixelExpandIcon,
  RetroButton,
  RetroConfirmDialog,
  RetroLoadingBar,
  RetroWindow,
  ScanSuccessAnimation,
  StarFavoriteIcon,
  StatusBadge,
  ZoomableImageViewer,
} from '@/components/y2k';
import { Y2KColors, Y2KFonts } from '@/constants/theme';
import { getDocumentById } from '@/services/documentService';
import {
  fileExistsInVault,
  openVaultFilePreview,
  pickDocumentFromDevice,
  pickImageFromLibrary,
  shareVaultFile,
} from '@/services/fileService';
import { useCategoryStore } from '@/store/useCategoryStore';
import { useDocumentStore } from '@/store/useDocumentStore';
import type { DocumentWithMeta } from '@/types';
import {
  assertValidDocumentFile,
  FILE_TYPE_TO_MIME,
  formatFileSize,
} from '@/utils/fileValidator';

function formatReadableDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
}

export default function DocumentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const categories = useCategoryStore((s) => s.categories);
  const updateDocument = useDocumentStore((s) => s.updateDocument);
  const deleteDocument = useDocumentStore((s) => s.deleteDocument);
  const toggleFavorite = useDocumentStore((s) => s.toggleFavorite);

  const [doc, setDoc] = useState<DocumentWithMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [replacePickerOpen, setReplacePickerOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [isInlineZoomed, setIsInlineZoomed] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [replaceSuccessOpen, setReplaceSuccessOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const fetched = await getDocumentById(id);
      setDoc(fetched);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load document.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleToggleFavorite = async () => {
    if (!doc) return;
    try {
      const updated = await toggleFavorite(doc.id);
      setDoc(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update favorite.');
    }
  };

  const handleShare = async () => {
    if (!doc) return;
    setErrorMsg(null);
    try {
      await shareVaultFile(
        doc.file_uri,
        FILE_TYPE_TO_MIME[doc.file_type],
        `Share ${doc.title}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to share document.');
    }
  };

  const handleOpenPdf = async () => {
    if (!doc) return;
    setErrorMsg(null);
    try {
      await openVaultFilePreview(
        doc.file_uri,
        doc.title,
        FILE_TYPE_TO_MIME[doc.file_type]
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not open PDF viewer.');
    }
  };

  const handleReplaceFromSource = async (source: 'file' | 'gallery') => {
    if (!doc) return;
    setReplacePickerOpen(false);
    setErrorMsg(null);
    try {
      const asset =
        source === 'file'
          ? await pickDocumentFromDevice()
          : await pickImageFromLibrary();
      if (!asset) return;

      assertValidDocumentFile({
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
      });

      const updated = await updateDocument(doc.id, {
        source_uri: asset.uri,
        file_name: asset.fileName,
        mime_type: asset.mimeType,
        file_size: asset.fileSize,
      });
      setDoc(updated);
      setReplaceSuccessOpen(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to replace document file.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!doc) return;
    try {
      await deleteDocument(doc.id);
      setConfirmDeleteOpen(false);
      router.back();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete document.');
      setConfirmDeleteOpen(false);
    }
  };

  if (loading) {
    return (
      <DesktopBackground>
        <SafeAreaView style={styles.centeredArea}>
          <View style={styles.loadingCard}>
            <RetroWindow title="LOADING DOCUMENT" titleColor={Y2KColors.periwinkle}>
              <RetroLoadingBar label="READING VAULT RECORD..." />
            </RetroWindow>
          </View>
        </SafeAreaView>
      </DesktopBackground>
    );
  }

  if (!doc) {
    return (
      <DesktopBackground>
        <SafeAreaView style={styles.centeredArea}>
          <View style={styles.loadingCard}>
            <RetroWindow title="NOT FOUND" titleColor={Y2KColors.coral}>
              <View style={styles.notFoundCol}>
                <Text style={styles.notFoundTitle}>FILE NOT FOUND</Text>
                <Text style={styles.notFoundSub}>
                  This document may have been deleted from the vault.
                </Text>
                <RetroButton
                  label="< BACK TO VAULT"
                  variant="neutral"
                  onPress={() => router.back()}
                />
              </View>
            </RetroWindow>
          </View>
        </SafeAreaView>
      </DesktopBackground>
    );
  }

  const isImage = doc.file_type !== 'pdf';
  const existsOnDisk = fileExistsInVault(doc.file_uri);

  return (
    <DesktopBackground>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
        {/* Top Desktop Bar */}
        <View style={styles.topNav}>
          <RetroButton
            label="< BACK"
            variant="neutral"
            size="sm"
            onPress={() => router.back()}
          />
          <View style={styles.topNavRight}>
            <FileTypePixelBadge fileType={doc.file_type} />
            <Pressable
              onPress={handleToggleFavorite}
              style={styles.favButtonBox}>
              <StarFavoriteIcon size={18} filled={doc.is_favorite} />
              <Text style={styles.favButtonText}>
                {doc.is_favorite ? 'FAV' : 'STAR'}
              </Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          scrollEnabled={!isInlineZoomed}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>
          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {/* 1. Preview Window */}
          <RetroWindow
            title="DOCUMENT PREVIEW"
            titleColor={isImage ? Y2KColors.periwinkle : Y2KColors.coral}
            bodyColor={Y2KColors.surface}>
            {isImage ? (
              <View style={styles.previewWrap}>
                <View style={styles.imageViewport}>
                  <ZoomableImageViewer
                    uri={doc.file_uri}
                    onSingleTap={() => setLightboxOpen(true)}
                    onZoomStateChange={setIsInlineZoomed}
                  />
                  <Pressable
                    onPress={() => setLightboxOpen(true)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Open fullscreen preview"
                    style={({ pressed }) => [
                      styles.expandBtn,
                      pressed && styles.expandBtnPressed,
                    ]}>
                    <PixelExpandIcon size={15} />
                  </Pressable>
                </View>
                <Text style={styles.previewHint}>
                  Pinch with two fingers to zoom • Double-tap to reset
                </Text>
              </View>
            ) : (
              <View style={styles.pdfCard}>
                <View style={styles.pdfHeader}>
                  <FileTypePixelBadge fileType="pdf" />
                  <Text style={styles.pdfSizeText}>{formatFileSize(doc.file_size)}</Text>
                </View>
                <Text style={styles.pdfFileName}>{doc.file_name}</Text>
                <Text style={styles.pdfSub}>
                  {existsOnDisk
                    ? 'Stored offline inside Keeply private vault directory.'
                    : 'Warning: Local file missing from vault storage.'}
                </Text>
                <RetroButton
                  label="OPEN PDF DOCUMENT"
                  variant="butter"
                  size="md"
                  onPress={handleOpenPdf}
                  fullWidth
                />
              </View>
            )}
          </RetroWindow>

          {/* 2. Metadata Properties Window */}
          <RetroWindow
            title="DETAILS"
            titleColor={Y2KColors.mint}
            bodyColor={Y2KColors.surface}>
            <View style={styles.headerMeta}>
              <Text style={styles.docTitle}>{doc.title}</Text>
              <View style={styles.badgesLine}>
                <StatusBadge
                  status={doc.status}
                  daysUntilExpiration={doc.days_until_expiration}
                  blink={doc.status !== 'active'}
                  showDays
                />
                <View
                  style={[
                    styles.catPill,
                    { backgroundColor: doc.category_color },
                  ]}>
                  <CategoryPixelIcon
                    icon={doc.category_icon}
                    size={14}
                    accentColor={doc.category_color}
                  />
                  <Text style={styles.catPillText}>{doc.category_name}</Text>
                </View>
              </View>
            </View>

            <View style={styles.metaTable}>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>EXPIRATION</Text>
                <Text style={styles.metaVal}>
                  {doc.expiration_date ?? 'No Expiration (Permanent)'}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>REMINDER</Text>
                <Text style={styles.metaVal}>
                  {doc.expiration_date && doc.reminder_days
                    ? `${doc.reminder_days} day(s) before expiry`
                    : 'Disabled'}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>FILE FORMAT</Text>
                <Text style={styles.metaVal}>
                  {doc.file_type.toUpperCase()} ({formatFileSize(doc.file_size)})
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>ADDED ON</Text>
                <Text style={styles.metaVal}>{formatReadableDateTime(doc.created_at)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>LAST UPDATED</Text>
                <Text style={styles.metaVal}>{formatReadableDateTime(doc.updated_at)}</Text>
              </View>
            </View>

            {doc.notes ? (
              <View style={styles.notesBox}>
                <Text style={styles.notesLabel}>NOTES</Text>
                <Text style={styles.notesBody}>{doc.notes}</Text>
              </View>
            ) : null}
          </RetroWindow>

          {/* 3. File Operations Window */}
          <RetroWindow
            title="ACTIONS"
            titleColor={Y2KColors.lilac}
            bodyColor={Y2KColors.surface}>
            <View style={styles.actionsGrid}>
              <RetroButton
                label="EDIT INFO"
                variant="primary"
                size="md"
                onPress={() => setEditModalOpen(true)}
                style={styles.halfBtn}
                fullWidth
              />
              <RetroButton
                label="REPLACE FILE"
                variant="butter"
                size="md"
                onPress={() => setReplacePickerOpen(true)}
                style={styles.halfBtn}
                fullWidth
              />
            </View>
            <View style={[styles.actionsGrid, { marginTop: 10 }]}>
              <RetroButton
                label="SHARE FILE"
                variant="mint"
                size="md"
                onPress={handleShare}
                style={styles.halfBtn}
                fullWidth
              />
              <RetroButton
                label="DELETE"
                variant="coral"
                size="md"
                onPress={() => setConfirmDeleteOpen(true)}
                style={styles.halfBtn}
                fullWidth
              />
            </View>
          </RetroWindow>
        </ScrollView>

        {/* Edit Metadata Modal */}
        <DocumentFormModal
          visible={editModalOpen}
          mode="edit"
          categories={categories}
          initialDocument={doc}
          onClose={() => setEditModalOpen(false)}
          onSubmitEdit={async (docId, input) => {
            const updated = await updateDocument(docId, input);
            setDoc(updated);
          }}
        />

        {/* Replace File Source Modal (BR-11) */}
        <Modal
          visible={replacePickerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setReplacePickerOpen(false)}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setReplacePickerOpen(false)}>
            <Pressable style={styles.replaceCard} onPress={(e) => e.stopPropagation()}>
              <RetroWindow
                title="REPLACE FILE"
                titleColor={Y2KColors.butter}
                onClose={() => setReplacePickerOpen(false)}>
                <View style={styles.replaceCol}>
                  <Text style={styles.replaceDesc}>
                    Choose a new PDF or image to replace the stored vault file. The previous file will be deleted safely once the SQLite update succeeds.
                  </Text>
                  <RetroButton
                    label="PICK PDF / DOCUMENT"
                    variant="butter"
                    size="md"
                    onPress={() => handleReplaceFromSource('file')}
                    fullWidth
                  />
                  <RetroButton
                    label="PICK IMAGE FROM GALLERY"
                    variant="lilac"
                    size="md"
                    onPress={() => handleReplaceFromSource('gallery')}
                    fullWidth
                  />
                  <RetroButton
                    label="CANCEL"
                    variant="neutral"
                    size="sm"
                    onPress={() => setReplacePickerOpen(false)}
                    fullWidth
                  />
                </View>
              </RetroWindow>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Fullscreen Pinch-to-Zoom Lightbox Modal */}
        {isImage ? (
          <Modal
            visible={lightboxOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setLightboxOpen(false)}>
            <GestureHandlerRootView style={styles.lightboxBackdrop}>
              <SafeAreaView style={styles.lightboxSafe}>
                <View style={styles.lightboxToolbar}>
                  <Text style={styles.lightboxTitle}>FULLSCREEN PREVIEW</Text>
                  <RetroButton
                    label="CLOSE [X]"
                    variant="coral"
                    size="sm"
                    onPress={() => setLightboxOpen(false)}
                  />
                </View>

                <View style={styles.lightboxCanvasWrap}>
                  <ZoomableImageViewer
                    uri={doc.file_uri}
                    style={styles.lightboxCanvas}
                  />
                </View>

                <View style={styles.lightboxFooter}>
                  <Text style={styles.lightboxHint}>
                    Pinch with two fingers to zoom • Double-tap to reset
                  </Text>
                </View>
              </SafeAreaView>
            </GestureHandlerRootView>
          </Modal>
        ) : null}

        {/* Delete Confirmation Dialog (BR-12) */}
        <RetroConfirmDialog
          visible={confirmDeleteOpen}
          windowTitle="DELETE DOCUMENT"
          heading="WARNING — ARE YOU SURE?"
          message={`Permanently delete "${doc.title}" and erase its private file from Keeply Vault? This action cannot be undone.`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmDeleteOpen(false)}
        />

        <ScanSuccessAnimation
          visible={replaceSuccessOpen}
          title="FILE REPLACED!"
          message="New document file stored and previous vault copy safely cleaned up."
          onDismiss={() => setReplaceSuccessOpen(false)}
        />
      </SafeAreaView>
    </DesktopBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  centeredArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingCard: {
    width: '100%',
    maxWidth: 380,
  },
  notFoundCol: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  notFoundTitle: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 10,
    color: Y2KColors.ink,
  },
  notFoundSub: {
    fontFamily: Y2KFonts.body,
    fontSize: 13,
    color: Y2KColors.textSecondary,
    textAlign: 'center',
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
  },
  topNavRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  favButtonBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Y2KColors.surface,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  favButtonText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7.5,
    color: Y2KColors.ink,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 32,
    gap: 16,
  },
  errorBanner: {
    backgroundColor: '#FCE1E1',
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 10,
  },
  errorText: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 12.5,
    color: Y2KColors.ink,
  },
  previewWrap: {
    gap: 8,
  },
  imageViewport: {
    width: '100%',
    height: 290,
    backgroundColor: Y2KColors.ink,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    overflow: 'hidden',
    position: 'relative',
  },
  expandBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    backgroundColor: Y2KColors.butter,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandBtnPressed: {
    transform: [{ translateX: 1 }, { translateY: 1 }],
  },
  previewHint: {
    fontFamily: Y2KFonts.body,
    fontSize: 12,
    color: Y2KColors.textSecondary,
    textAlign: 'center',
  },
  pdfCard: {
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 14,
    gap: 10,
  },
  pdfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pdfSizeText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 8,
    color: Y2KColors.textSecondary,
  },
  pdfFileName: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 15,
    color: Y2KColors.ink,
  },
  pdfSub: {
    fontFamily: Y2KFonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: Y2KColors.textSecondary,
  },
  headerMeta: {
    gap: 8,
    marginBottom: 12,
  },
  docTitle: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 19,
    lineHeight: 25,
    color: Y2KColors.ink,
  },
  badgesLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
  },
  catPillText: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 11.5,
    color: Y2KColors.ink,
  },
  metaTable: {
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    backgroundColor: Y2KColors.surfaceAlt,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Y2KColors.desktopGrid,
    gap: 10,
  },
  metaKey: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.textSecondary,
  },
  metaVal: {
    flex: 1,
    textAlign: 'right',
    fontFamily: Y2KFonts.bodySemiBold,
    fontSize: 12.5,
    color: Y2KColors.ink,
  },
  notesBox: {
    marginTop: 12,
    backgroundColor: '#FDF6D4',
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 11,
    gap: 4,
  },
  notesLabel: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7.5,
    color: Y2KColors.ink,
  },
  notesBody: {
    fontFamily: Y2KFonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    color: Y2KColors.ink,
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  halfBtn: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Y2KColors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  replaceCard: {
    width: '100%',
    maxWidth: 380,
  },
  replaceCol: {
    gap: 10,
  },
  replaceDesc: {
    fontFamily: Y2KFonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: Y2KColors.textSecondary,
    marginBottom: 4,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 16, 22, 0.95)',
  },
  lightboxSafe: {
    flex: 1,
  },
  lightboxToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: Y2KColors.chrome,
    borderBottomWidth: 2,
    borderBottomColor: Y2KColors.ink,
  },
  lightboxTitle: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 9,
    color: Y2KColors.ink,
  },
  lightboxCanvasWrap: {
    flex: 1,
    padding: 8,
  },
  lightboxCanvas: {
    width: '100%',
    height: '100%',
  },
  lightboxFooter: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(24, 24, 27, 0.85)',
    borderTopWidth: 2,
    borderTopColor: Y2KColors.ink,
    alignItems: 'center',
  },
  lightboxHint: {
    fontFamily: Y2KFonts.body,
    fontSize: 12,
    color: '#E3E7F4',
    textAlign: 'center',
  },
});
