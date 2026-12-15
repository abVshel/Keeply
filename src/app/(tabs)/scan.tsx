import { CameraView, type FlashMode, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TurboModuleRegistry,
  View,
} from 'react-native';
import type {
  ResponseType as ScannerResponseType,
  ScanDocumentOptions,
  ScanDocumentResponse,
  ScanDocumentResponseStatus as ScannerResponseStatus,
} from 'react-native-document-scanner-plugin';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  CategoryPixelIcon,
  DesktopBackground,
  DocumentEnhanceModal,
  RetroButton,
  RetroConfirmDialog,
  RetroWindow,
  ScanningBeamPreview,
  ScanSuccessAnimation,
  StarFavoriteIcon,
  TabScanPixelIcon,
} from '@/components/y2k';
import { Y2KColors, Y2KFonts } from '@/constants/theme';
import {
  pickImageFromLibrary,
  withSystemModalGuard,
  type PickedDocumentAsset,
} from '@/services/fileService';
import { isExpoGo } from '@/services/reminderService';
import {
  clearScanDraft,
  emptyDraft,
  loadScanDraft,
  saveScanDraft,
  stageScanFile,
} from '@/services/scanDraftService';
import { useCategoryStore } from '@/store/useCategoryStore';
import { useDocumentStore } from '@/store/useDocumentStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import type { ReminderDays, SupportedFileType } from '@/types';
import { isValidExpirationDate, VALID_REMINDER_DAYS } from '@/utils/expirationHelper';
import {
  assertValidDocumentFile,
  extractFileExtension,
  FILE_TYPE_TO_MIME,
  formatFileSize,
} from '@/utils/fileValidator';

type ExtendedScanDocumentOptions = ScanDocumentOptions & {
  letUserAdjustCrop?: boolean;
};

interface NativeScannerBinding {
  DocumentScanner: {
    scanDocument: (options?: ExtendedScanDocumentOptions) => Promise<ScanDocumentResponse>;
  };
  ResponseType: {
    ImageFilePath: ScannerResponseType;
    Base64: ScannerResponseType;
  };
  ScanDocumentResponseStatus: {
    Success: ScannerResponseStatus;
    Cancel: ScannerResponseStatus;
  };
}

/**
 * Safely resolves `react-native-document-scanner-plugin` (Google ML Kit) at runtime
 * ONLY on Standalone APK / Development Builds where the `DocumentScanner` TurboModule exists.
 * Avoids top-level `TurboModuleRegistry.getEnforcing` crashes inside Expo Go.
 */
function getNativeDocumentScanner(): NativeScannerBinding | null {
  if (Platform.OS === 'web' || isExpoGo()) {
    return null;
  }

  if (TurboModuleRegistry.get('DocumentScanner') == null) {
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pluginModule = require('react-native-document-scanner-plugin');
    const DocumentScanner = pluginModule?.default ?? pluginModule;
    if (!DocumentScanner || typeof DocumentScanner.scanDocument !== 'function') {
      return null;
    }

    return {
      DocumentScanner,
      ResponseType: pluginModule.ResponseType ?? {
        ImageFilePath: 'imageFilePath' as ScannerResponseType,
        Base64: 'base64' as ScannerResponseType,
      },
      ScanDocumentResponseStatus: pluginModule.ScanDocumentResponseStatus ?? {
        Success: 'success' as ScannerResponseStatus,
        Cancel: 'cancel' as ScannerResponseStatus,
      },
    };
  } catch (err) {
    console.warn('[Keeply] Native DocumentScanner module unavailable, using fallback:', err);
    return null;
  }
}

function normalizeScannedImageAsset(rawPath: string): PickedDocumentAsset {
  const trimmed = rawPath.trim();
  const normalizedUri =
    trimmed.startsWith('file://') || trimmed.startsWith('content://')
      ? trimmed
      : `file://${trimmed}`;

  const detectedExt = extractFileExtension(normalizedUri);
  const ext: SupportedFileType =
    detectedExt === 'png' ? 'png' : detectedExt === 'jpeg' ? 'jpeg' : 'jpg';

  return {
    uri: normalizedUri,
    fileName: `scan_${Date.now()}.${ext}`,
    mimeType: FILE_TYPE_TO_MIME[ext],
    fileSize: null,
  };
}

function addMonthsISO(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const EXPO_GO_FALLBACK_NOTICE =
  'Auto-edge & perspective scanner (Google ML Kit) is active in the release APK build. Using standard camera fallback in Expo Go.';

export default function ScanDocumentScreen() {
  const router = useRouter();
  const categories = useCategoryStore((s) => s.categories);
  const addDocument = useDocumentStore((s) => s.addDocument);
  const defaultReminderDays = useSettingsStore((s) => s.defaultReminderDays);

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);

  const hasNativeScanner = useMemo(() => getNativeDocumentScanner() !== null, []);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [flashMode, setFlashMode] = useState<FlashMode>('off');
  const [capturing, setCapturing] = useState(false);
  const [launchingScanner, setLaunchingScanner] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [scanEngineTag, setScanEngineTag] = useState<'ML KIT SCAN' | 'CAMERA' | 'GALLERY'>(
    'ML KIT SCAN'
  );

  const [capturedAsset, setCapturedAsset] = useState<PickedDocumentAsset | null>(null);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<string>('cat_identity');
  const [expirationDate, setExpirationDate] = useState('');
  const [reminderDays, setReminderDays] = useState<ReminderDays | null>(defaultReminderDays);
  const [notes, setNotes] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedDocId, setSavedDocId] = useState<string | null>(null);
  const [errorDialog, setErrorDialog] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState(false);
  const [enhanceSource, setEnhanceSource] = useState<PickedDocumentAsset | null>(null);

  // Restore a persisted scan draft (Android may kill/recreate the app while the external
  // scanner Activity is open, which wipes all React state).
  useEffect(() => {
    let active = true;
    loadScanDraft()
      .then((draft) => {
        if (!active || !draft) return;
        if (draft.stagedUri && draft.fileName) {
          setCapturedAsset({
            uri: draft.stagedUri,
            fileName: draft.fileName,
            mimeType: draft.mimeType,
            fileSize: null,
          });
          setScanEngineTag('ML KIT SCAN');
          setTitle(draft.title);
          if (draft.categoryId) setCategoryId(draft.categoryId);
          setExpirationDate(draft.expirationDate);
          setReminderDays((draft.reminderDays as ReminderDays | null) ?? null);
          setNotes(draft.notes);
          setIsFavorite(draft.isFavorite);
          setRestoredNotice(true);
        } else if (draft.inFlight) {
          setErrorDialog(
            'The scanner was closed by Android before returning the result (low memory). Please scan again.'
          );
          clearScanDraft();
        }
      })
      .finally(() => active && setDraftReady(true));
    return () => {
      active = false;
    };
  }, []);

  // Persist form edits alongside the staged image.
  useEffect(() => {
    if (!draftReady || !capturedAsset) return;
    saveScanDraft({
      ...emptyDraft(),
      stagedUri: capturedAsset.uri,
      fileName: capturedAsset.fileName,
      mimeType: capturedAsset.mimeType,
      title,
      categoryId,
      expirationDate,
      reminderDays,
      notes,
      isFavorite,
    });
  }, [
    draftReady,
    capturedAsset,
    title,
    categoryId,
    expirationDate,
    reminderDays,
    notes,
    isFavorite,
  ]);

  // Release fallback hardware camera session cleanly if user switches tabs while viewfinder is active
  useFocusEffect(
    useCallback(() => {
      return () => {
        setIsCameraOpen(false);
        setIsCameraReady(false);
      };
    }, [])
  );

  const prepareDefaultTitle = () => {
    const today = new Date().toISOString().slice(0, 10);
    return `Scanned Document ${today}`;
  };

  const applyCapturedAsset = (
    asset: PickedDocumentAsset,
    sourceTag: 'ML KIT SCAN' | 'CAMERA' | 'GALLERY'
  ) => {
    assertValidDocumentFile({
      uri: asset.uri,
      fileName: asset.fileName,
      mimeType: asset.mimeType,
      fileSize: asset.fileSize,
    });

    setCapturedAsset(asset);
    setScanEngineTag(sourceTag);
    setIsCameraOpen(false);
    setIsCameraReady(false);
    setFlashMode('off');

    if (!title.trim()) {
      setTitle(prepareDefaultTitle());
    }
    if (!categoryId && categories[0]) {
      setCategoryId(categories[0].id);
    }
  };

  const handleOpenFallbackCamera = async (noticeMessage?: string) => {
    setErrorMsg(null);
    if (noticeMessage) {
      setFallbackNotice(noticeMessage);
    }

    try {
      if (!permission?.granted) {
        const requested = await requestPermission();
        if (!requested.granted) {
          setErrorMsg('Camera permission is required to scan documents.');
          return;
        }
      }
      setCapturedAsset(null);
      setIsCameraReady(false);
      setIsCameraOpen(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not open fallback camera.');
    }
  };

  /**
   * Primary `SCAN WITH CAMERA` handler:
   * - Standalone APK / Dev Build: Launches Google ML Kit Document Scanner
   *   (auto-edge detection, perspective de-skew, crop & clean document filters).
   * - Expo Go / Missing Native Binary: Displays brief info notice and falls back
   *   gracefully to `expo-camera` without crashing.
   */
  const handleScanWithCamera = async () => {
    if (launchingScanner) {
      return;
    }

    setErrorMsg(null);
    const nativeScanner = getNativeDocumentScanner();

    if (!nativeScanner) {
      await handleOpenFallbackCamera(EXPO_GO_FALLBACK_NOTICE);
      return;
    }

    setFallbackNotice(null);
    setLaunchingScanner(true);
    // Mark scan as in-flight so a cold restart can route back here instead of Home.
    await saveScanDraft({ ...emptyDraft(), inFlight: true });
    try {
      const { DocumentScanner, ResponseType, ScanDocumentResponseStatus } = nativeScanner;
      const result = await withSystemModalGuard(() =>
        DocumentScanner.scanDocument({
          letUserAdjustCrop: true,
          maxNumDocuments: 1,
          responseType: ResponseType.ImageFilePath,
        })
      );

      const scannedPath = result.scannedImages?.[0];
      if (result.status === ScanDocumentResponseStatus.Cancel || !scannedPath) {
        if (!capturedAsset) await clearScanDraft();
        return;
      }

      // Copy the scanner's temporary output into persistent app storage right away.
      const asset = normalizeScannedImageAsset(scannedPath);
      const staged = await stageScanFile(asset.uri, asset.fileName);
      applyCapturedAsset(
        { ...asset, uri: staged.uri, fileSize: staged.size },
        'ML KIT SCAN'
      );
    } catch (err) {
      console.warn('[Keeply] ML Kit DocumentScanner error:', err);
      await clearScanDraft();
      setErrorDialog(
        err instanceof Error
          ? `Scan could not be processed: ${err.message}`
          : 'Scan could not be processed.'
      );
    } finally {
      setLaunchingScanner(false);
    }
  };

  const handleCloseCamera = () => {
    setIsCameraOpen(false);
    setIsCameraReady(false);
    setFlashMode('off');
  };

  const handleToggleFlash = () => {
    setFlashMode((prev) => (prev === 'off' ? 'on' : 'off'));
  };

  const handleShutterCapture = async () => {
    if (!cameraRef.current || !isCameraReady || capturing) {
      return;
    }

    setErrorMsg(null);
    setCapturing(true);
    try {
      const picture = await cameraRef.current.takePictureAsync({
        quality: 0.75,
        skipProcessing: false,
      });

      const ext: SupportedFileType = picture.format === 'png' ? 'png' : 'jpg';
      const asset: PickedDocumentAsset = {
        uri: picture.uri,
        fileName: `scan_${Date.now()}.${ext}`,
        mimeType: FILE_TYPE_TO_MIME[ext],
        fileSize: null,
      };

      applyCapturedAsset(asset, 'CAMERA');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to capture photo.');
    } finally {
      setCapturing(false);
    }
  };

  const handleImportGallery = async () => {
    setErrorMsg(null);
    try {
      // Step 1: native crop/rotate editor; Step 2: Y2K Crop & Enhance modal.
      const photo = await pickImageFromLibrary({ allowsEditing: true });
      if (!photo) return;
      assertValidDocumentFile({
        uri: photo.uri,
        fileName: photo.fileName,
        mimeType: photo.mimeType,
        fileSize: photo.fileSize,
      });
      setEnhanceSource(photo);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image selection failed.');
    }
  };

  const handleEnhanceConfirm = async (enhancedUri: string) => {
    setEnhanceSource(null);
    try {
      const fileName = `scan_${Date.now()}.jpg`;
      const staged = await stageScanFile(enhancedUri, fileName);
      applyCapturedAsset(
        {
          uri: staged.uri,
          fileName,
          mimeType: FILE_TYPE_TO_MIME.jpg,
          fileSize: staged.size,
        },
        'GALLERY'
      );
    } catch (err) {
      setErrorDialog(
        err instanceof Error
          ? `Image could not be processed: ${err.message}`
          : 'Image could not be processed.'
      );
    }
  };

  const handleResetScan = () => {
    clearScanDraft();
    setRestoredNotice(false);
    setCapturedAsset(null);
    setIsCameraOpen(false);
    setIsCameraReady(false);
    setFlashMode('off');
    setTitle('');
    setExpirationDate('');
    setReminderDays(defaultReminderDays);
    setNotes('');
    setIsFavorite(false);
    setErrorMsg(null);
  };

  const handleSaveScan = async () => {
    setErrorMsg(null);
    if (!capturedAsset) {
      setErrorMsg('Scan or import a document photo first.');
      return;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Please enter a document title.');
      return;
    }

    const trimmedExp = expirationDate.trim();
    if (trimmedExp && !isValidExpirationDate(trimmedExp)) {
      setErrorMsg('Expiration date must use valid YYYY-MM-DD format.');
      return;
    }

    setSaving(true);
    try {
      const created = await addDocument({
        title: trimmedTitle,
        category_id: categoryId || categories[0]?.id || 'cat_identity',
        source_uri: capturedAsset.uri,
        file_name: capturedAsset.fileName,
        mime_type: capturedAsset.mimeType,
        file_size: capturedAsset.fileSize,
        expiration_date: trimmedExp || null,
        reminder_days: trimmedExp ? reminderDays : null,
        notes: notes.trim() || null,
        is_favorite: isFavorite,
      });
      handleResetScan();
      setSavedDocId(created.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save scanned document.';
      console.warn('[Keeply] Save scan failed:', err);
      setErrorMsg(message);
      setErrorDialog(`Document was NOT saved: ${message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DesktopBackground>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}>
            <RetroWindow
              title="DOCUMENT SCANNER"
              titleColor={Y2KColors.mint}
              icon={<TabScanPixelIcon size={16} />}
              bodyColor={Y2KColors.surface}>
              {errorMsg ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              {restoredNotice ? (
                <View style={styles.infoBanner}>
                  <Text style={styles.infoBadgeLabel}>SCAN RESTORED</Text>
                  <Text style={styles.infoText}>
                    Your scanned document was recovered. Review the details and save it to the vault.
                  </Text>
                </View>
              ) : null}

              {fallbackNotice ? (
                <View style={styles.infoBanner}>
                  <Text style={styles.infoBadgeLabel}>EXPO GO FALLBACK</Text>
                  <Text style={styles.infoText}>{fallbackNotice}</Text>
                </View>
              ) : null}

              {/* STATE 1: FALLBACK IN-APP CAMERAVIEW (EXPO GO / NON-GMS FALLBACK) */}
              {isCameraOpen && !capturedAsset ? (
                <View style={styles.cameraContainer}>
                  <View style={styles.cameraViewport}>
                    <CameraView
                      ref={cameraRef}
                      style={StyleSheet.absoluteFill}
                      facing="back"
                      mode="picture"
                      flash={flashMode}
                      enableTorch={flashMode === 'on'}
                      onCameraReady={() => setIsCameraReady(true)}
                      onMountError={(event) => {
                        setErrorMsg(event.message || 'Camera failed to start.');
                      }}
                    />

                    {/* Y2K HUD & Document Corner Reticle Guide */}
                    <View pointerEvents="none" style={styles.reticleOverlay}>
                      <View style={styles.hudTopBar}>
                        <View style={styles.hudBadge}>
                          <View style={styles.recDot} />
                          <Text style={styles.hudText}>
                            {isCameraReady ? 'ALIGN DOCUMENT' : 'STARTING LENS...'}
                          </Text>
                        </View>
                        {flashMode === 'on' ? (
                          <View style={[styles.hudBadge, styles.hudFlashBadge]}>
                            <Text style={styles.hudFlashText}>FLASH ON</Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.guideFrame}>
                        <View style={[styles.corner, styles.cornerTL]} />
                        <View style={[styles.corner, styles.cornerTR]} />
                        <View style={[styles.corner, styles.cornerBL]} />
                        <View style={[styles.corner, styles.cornerBR]} />
                      </View>
                    </View>
                  </View>

                  {/* Camera Controls: FLASH + CANCEL + Big Shutter CAPTURE + Gallery Option */}
                  <View style={styles.cameraControls}>
                    <View style={styles.cameraTopButtons}>
                      <RetroButton
                        label={flashMode === 'on' ? 'FLASH: ON' : 'FLASH: OFF'}
                        variant={flashMode === 'on' ? 'butter' : 'neutral'}
                        size="sm"
                        onPress={handleToggleFlash}
                        style={styles.halfControl}
                        fullWidth
                      />
                      <RetroButton
                        label="CANCEL"
                        variant="coral"
                        size="sm"
                        onPress={handleCloseCamera}
                        disabled={capturing}
                        style={styles.halfControl}
                        fullWidth
                      />
                    </View>

                    <RetroButton
                      label={capturing ? 'CAPTURING...' : 'CAPTURE'}
                      variant="mint"
                      size="lg"
                      icon={<TabScanPixelIcon size={18} />}
                      onPress={handleShutterCapture}
                      disabled={!isCameraReady || capturing}
                      fullWidth
                    />

                    <RetroButton
                      label="IMPORT FROM GALLERY"
                      variant="neutral"
                      size="sm"
                      onPress={handleImportGallery}
                      disabled={capturing}
                      fullWidth
                    />
                  </View>
                </View>
              ) : null}

              {/* STATE 2: IDLE LAUNCHER */}
              {!isCameraOpen && !capturedAsset ? (
                <View style={styles.viewfinderEmpty}>
                  <View
                    style={[
                      styles.engineStatusPill,
                      hasNativeScanner ? styles.enginePillNative : styles.enginePillFallback,
                    ]}>
                    <Text style={styles.engineStatusText}>
                      {hasNativeScanner
                        ? 'AUTO-EDGE & PERSPECTIVE READY'
                        : 'EXPO GO MODE • APK HAS AUTO-EDGE'}
                    </Text>
                  </View>

                  <ScanningBeamPreview size={150} />
                  <Text style={styles.readyTitle}>SCAN DOCUMENT</Text>
                  <Text style={styles.readyDesc}>
                    {hasNativeScanner
                      ? 'Auto-detect edges, straighten perspective, and enhance document clarity straight into your vault.'
                      : 'Capture ID cards, receipts, or certificates directly into your vault. Auto-edge ML Kit scanner activates in the release APK.'}
                  </Text>
                  <View style={styles.captureButtons}>
                    <RetroButton
                      label={launchingScanner ? 'OPENING SCANNER...' : 'SCAN WITH CAMERA'}
                      variant="mint"
                      size="lg"
                      icon={<TabScanPixelIcon size={18} />}
                      onPress={handleScanWithCamera}
                      disabled={launchingScanner}
                      fullWidth
                    />
                    <RetroButton
                      label="IMPORT FROM GALLERY"
                      variant="neutral"
                      size="md"
                      onPress={handleImportGallery}
                      disabled={launchingScanner}
                      fullWidth
                    />
                  </View>
                </View>
              ) : null}

              {/* STATE 3: SCANNED / CAPTURED DOCUMENT PREVIEW */}
              {capturedAsset ? (
                <View style={styles.previewSection}>
                  <View style={styles.imageFrame}>
                    <Image
                      source={{ uri: capturedAsset.uri }}
                      contentFit="contain"
                      style={styles.previewImage}
                    />
                  </View>
                  <View style={styles.previewMetaBar}>
                    <Text numberOfLines={1} style={styles.previewFileName}>
                      {capturedAsset.fileName}
                    </Text>
                    <Text style={styles.previewFileSize}>
                      {capturedAsset.fileSize
                        ? formatFileSize(capturedAsset.fileSize)
                        : scanEngineTag}
                    </Text>
                  </View>
                  <View style={styles.retakeRow}>
                    <RetroButton
                      label="RESCAN"
                      variant="butter"
                      size="sm"
                      onPress={handleScanWithCamera}
                      disabled={launchingScanner}
                    />
                    <RetroButton
                      label="DISCARD"
                      variant="neutral"
                      size="sm"
                      onPress={handleResetScan}
                      disabled={launchingScanner}
                    />
                  </View>
                </View>
              ) : null}
            </RetroWindow>

            {/* Metadata Form Window after ML Kit Scan / Camera Capture */}
            {capturedAsset ? (
              <RetroWindow
                title="DOCUMENT DETAILS"
                titleColor={Y2KColors.periwinkle}
                bodyColor={Y2KColors.surface}>
                <View style={styles.formCol}>
                  <View style={styles.fieldBlock}>
                    <View style={styles.labelRow}>
                      <Text style={styles.fieldLabel}>DOCUMENT TITLE *</Text>
                      <Pressable
                        onPress={() => setIsFavorite((prev) => !prev)}
                        style={styles.favBtn}>
                        <StarFavoriteIcon size={15} filled={isFavorite} />
                        <Text style={styles.favBtnText}>
                          {isFavorite ? 'FAVORITED' : 'FAVORITE'}
                        </Text>
                      </Pressable>
                    </View>
                    <TextInput
                      value={title}
                      onChangeText={setTitle}
                      placeholder="Enter document title..."
                      placeholderTextColor={Y2KColors.textMuted}
                      style={styles.input}
                    />
                  </View>

                  <View style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>CATEGORY FOLDER *</Text>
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
                              selected && { backgroundColor: cat.color },
                            ]}>
                            <CategoryPixelIcon
                              icon={cat.icon}
                              size={15}
                              accentColor={cat.color}
                            />
                            <Text style={styles.catChipText}>{cat.name}</Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <View style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>EXPIRATION DATE (OPTIONAL)</Text>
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
                      ].map((p) => (
                        <Pressable
                          key={p.label}
                          onPress={() => setExpirationDate(addMonthsISO(p.months))}
                          style={styles.presetChip}>
                          <Text style={styles.presetChipText}>{p.label}</Text>
                        </Pressable>
                      ))}
                      <Pressable
                        onPress={() => setExpirationDate('')}
                        style={styles.presetChip}>
                        <Text style={styles.presetChipText}>NONE</Text>
                      </Pressable>
                    </View>
                  </View>

                  {expirationDate.trim().length > 0 ? (
                    <View style={styles.fieldBlock}>
                      <Text style={styles.fieldLabel}>REMINDER ALERT</Text>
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

                  <View style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>NOTES (OPTIONAL)</Text>
                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="ID number, issuer, notes..."
                      placeholderTextColor={Y2KColors.textMuted}
                      multiline
                      numberOfLines={3}
                      style={[styles.input, styles.textArea]}
                    />
                  </View>

                  <RetroButton
                    label={saving ? 'SAVING...' : 'SAVE TO VAULT'}
                    variant="mint"
                    size="lg"
                    onPress={handleSaveScan}
                    disabled={saving}
                    fullWidth
                  />
                </View>
              </RetroWindow>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>

        <DocumentEnhanceModal
          visible={Boolean(enhanceSource)}
          sourceUri={enhanceSource?.uri ?? null}
          onCancel={() => setEnhanceSource(null)}
          onConfirm={handleEnhanceConfirm}
        />

        <RetroConfirmDialog
          visible={Boolean(errorDialog)}
          windowTitle="SCAN ERROR"
          heading="OPERATION FAILED"
          message={errorDialog ?? ''}
          confirmLabel="OK"
          singleAction
          onConfirm={() => setErrorDialog(null)}
          onCancel={() => setErrorDialog(null)}
        />

        <ScanSuccessAnimation
          visible={Boolean(savedDocId)}
          title="SCAN ARCHIVED!"
          message="Your scanned document has been saved inside Keeply Vault."
          onDismiss={() => {
            const targetId = savedDocId;
            setSavedDocId(null);
            if (targetId) {
              router.push({
                pathname: '/document/[id]',
                params: { id: targetId },
              });
            }
          }}
        />
      </SafeAreaView>
    </DesktopBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 30,
    gap: 16,
  },
  errorBanner: {
    backgroundColor: '#FCE1E1',
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 12.5,
    color: Y2KColors.ink,
  },
  infoBanner: {
    backgroundColor: '#FFF7D1',
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 10,
    marginBottom: 12,
    gap: 4,
  },
  infoBadgeLabel: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7.5,
    color: Y2KColors.ink,
  },
  infoText: {
    fontFamily: Y2KFonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 17,
    color: Y2KColors.ink,
  },
  engineStatusPill: {
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  enginePillNative: {
    backgroundColor: '#DDF7E8',
  },
  enginePillFallback: {
    backgroundColor: Y2KColors.surfaceAlt,
  },
  engineStatusText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.ink,
    textAlign: 'center',
  },
  cameraContainer: {
    gap: 12,
  },
  cameraViewport: {
    width: '100%',
    height: 360,
    backgroundColor: '#0F1016',
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    overflow: 'hidden',
    position: 'relative',
  },
  reticleOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    padding: 12,
    justifyContent: 'space-between',
  },
  hudTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hudBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(24, 24, 27, 0.78)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  hudFlashBadge: {
    backgroundColor: Y2KColors.butter,
    borderColor: Y2KColors.ink,
  },
  recDot: {
    width: 7,
    height: 7,
    backgroundColor: Y2KColors.mint,
  },
  hudText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: '#FFFFFF',
  },
  hudFlashText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.ink,
  },
  guideFrame: {
    flex: 1,
    marginVertical: 14,
    marginHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderStyle: 'dashed',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: Y2KColors.mint,
  },
  cornerTL: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
  },
  cornerTR: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
  },
  cornerBL: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
  },
  cornerBR: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
  },
  cameraControls: {
    gap: 10,
  },
  cameraTopButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  halfControl: {
    flex: 1,
  },
  viewfinderEmpty: {
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    gap: 12,
  },
  readyTitle: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 10,
    color: Y2KColors.ink,
    textAlign: 'center',
  },
  readyDesc: {
    fontFamily: Y2KFonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: Y2KColors.textSecondary,
    textAlign: 'center',
  },
  captureButtons: {
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  previewSection: {
    gap: 10,
  },
  imageFrame: {
    width: '100%',
    height: 250,
    backgroundColor: Y2KColors.ink,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewMetaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  previewFileName: {
    flex: 1,
    fontFamily: Y2KFonts.bodySemiBold,
    fontSize: 12.5,
    color: Y2KColors.ink,
  },
  previewFileSize: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7.5,
    color: Y2KColors.textSecondary,
  },
  retakeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  formCol: {
    gap: 14,
  },
  fieldBlock: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 8,
    color: Y2KColors.ink,
  },
  favBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  favBtnText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.ink,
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
    minHeight: 72,
    textAlignVertical: 'top',
  },
  chipsRow: {
    gap: 8,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    backgroundColor: Y2KColors.surfaceAlt,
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
  presetChipText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7.5,
    color: Y2KColors.ink,
  },
});
