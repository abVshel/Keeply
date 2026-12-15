import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { StoredVaultFile } from '@/types';
import {
  ALLOWED_MIME_TYPES,
  FILE_TYPE_TO_MIME,
  FileValidationError,
  assertValidDocumentFile,
  validateFileSize,
} from '@/utils/fileValidator';
import { generateId } from '@/utils/idGenerator';

const VAULT_DIRECTORY_NAME = 'vault';
const SYSTEM_MODAL_COOLDOWN_MS = 1500;

let activeSystemModals = 0;
let lastSystemModalClosedAt = 0;

/**
 * Tracks when native Android/iOS system modals (Camera, DocumentPicker, ImagePicker, Share)
 * are open or just returned, so `AppState` listeners do not falsely auto-lock or reset state.
 */
export function isReturningFromSystemModal(): boolean {
  if (activeSystemModals > 0) {
    return true;
  }
  return Date.now() - lastSystemModalClosedAt < SYSTEM_MODAL_COOLDOWN_MS;
}

export async function withSystemModalGuard<T>(task: () => Promise<T>): Promise<T> {
  activeSystemModals += 1;
  try {
    return await task();
  } finally {
    activeSystemModals = Math.max(0, activeSystemModals - 1);
    lastSystemModalClosedAt = Date.now();
  }
}

export interface PickedDocumentAsset {
  uri: string;
  fileName: string;
  mimeType: string | null;
  fileSize: number | null;
}

/**
 * Returns the `Directory` handle pointing to `FileSystem.documentDirectory/vault/`.
 */
export function getVaultDirectory(): Directory {
  return new Directory(Paths.document, VAULT_DIRECTORY_NAME);
}

/**
 * Returns the canonical `file://` URI for Keeply's private vault directory.
 */
export function getVaultDirectoryUri(): string {
  const uri = getVaultDirectory().uri;
  return uri.endsWith('/') ? uri : `${uri}/`;
}

/**
 * Ensures `FileSystem.documentDirectory/vault/` exists on disk before reading or writing.
 */
export function ensureVaultDirectory(): Directory {
  const vaultDir = getVaultDirectory();
  if (!vaultDir.exists) {
    vaultDir.create({ intermediates: true, idempotent: true });
  }
  return vaultDir;
}

/**
 * Copies a source URI (Android SAF `content://` or local `file://`) into `destinationFile`
 * inside Keeply's private `vault/` directory.
 *
 * Primary path uses `fetch(sourceUri)` -> `ArrayBuffer` -> `destinationFile.write(bytes)`
 * because React Native's networking layer reads `content://` and `file://` URIs directly
 * without tripping Expo Go's `ExponentFileSystem` scoped-cache directory restrictions.
 * Retains `File.copy` and `LegacyFileSystem.copyAsync` as fallbacks.
 */
async function copyUriToVaultDestination(
  sourceUri: string,
  destinationFile: File
): Promise<number | null> {
  // Primary: Stream via `fetch(sourceUri)` -> `Uint8Array` -> `destinationFile.write(bytes)`
  try {
    const response = await fetch(sourceUri);
    if (!response.ok && response.status !== 0) {
      throw new Error(`Failed to read source stream: ${response.status}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.byteLength === 0) {
      throw new FileValidationError(
        'FILE_EMPTY',
        'Selected file is empty (0 bytes) and cannot be stored.'
      );
    }

    const streamSizeCheck = validateFileSize(bytes.byteLength);
    if (!streamSizeCheck.valid) {
      throw new FileValidationError(streamSizeCheck.code, streamSizeCheck.message);
    }

    destinationFile.create({ overwrite: true });
    await destinationFile.write(bytes);
    return bytes.byteLength;
  } catch (fetchError) {
    if (fetchError instanceof FileValidationError) {
      throw fetchError;
    }
    console.warn(
      '[fileService] fetch(sourceUri) stream read failed, falling back to FileSystem copy:',
      fetchError
    );
  }

  const isContentUri = sourceUri.startsWith('content://');

  // Fallback 1: Modern File.copy for regular file:// URIs
  if (!isContentUri) {
    try {
      const sourceFile = new File(sourceUri);
      await sourceFile.copy(destinationFile);
      if (destinationFile.exists) {
        return destinationFile.size > 0 ? destinationFile.size : null;
      }
    } catch (primaryError) {
      console.warn(
        '[fileService] Fallback File.copy failed, trying legacy copyAsync:',
        primaryError
      );
    }
  }

  // Fallback 2: Legacy copyAsync
  try {
    await LegacyFileSystem.copyAsync({
      from: sourceUri,
      to: destinationFile.uri,
    });
    if (destinationFile.exists) {
      return destinationFile.size > 0 ? destinationFile.size : null;
    }
  } catch (legacyCopyError) {
    console.warn(
      '[fileService] Legacy copyAsync failed, falling back to base64 copy:',
      legacyCopyError
    );
  }

  // Fallback 3: Base64 read/write
  const base64Payload = await LegacyFileSystem.readAsStringAsync(sourceUri, {
    encoding: 'base64',
  });
  await LegacyFileSystem.writeAsStringAsync(destinationFile.uri, base64Payload, {
    encoding: 'base64',
  });
  return null;
}

/**
 * Validates extension & file size (BR-02 & BR-17), then copies the selected file
 * from picker/camera into Keeply's private `vault/` directory.
 */
export async function saveFileToVault(input: {
  sourceUri: string;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
}): Promise<StoredVaultFile> {
  const initialDeclaredSize =
    input.fileSize !== null && input.fileSize !== undefined && input.fileSize > 0
      ? input.fileSize
      : null;

  const validated = assertValidDocumentFile({
    uri: input.sourceUri,
    fileName: input.fileName,
    mimeType: input.mimeType,
    fileSize: initialDeclaredSize,
  });

  const vaultDir = ensureVaultDirectory();
  const storedFileName = `${generateId('doc')}_${validated.fileName}`;
  const destinationFile = new File(vaultDir, storedFileName);

  let copiedByteLength: number | null = null;
  try {
    copiedByteLength = await copyUriToVaultDestination(input.sourceUri, destinationFile);
  } catch (copyError) {
    if (copyError instanceof FileValidationError) {
      throw copyError;
    }
    throw new FileValidationError(
      'INVALID_FILE',
      copyError instanceof Error
        ? `Failed to import file: ${copyError.message}`
        : 'Failed to copy the document file into the vault.'
    );
  }

  const legacyInfo = !destinationFile.exists
    ? await LegacyFileSystem.getInfoAsync(destinationFile.uri).catch(() => null)
    : null;

  if (!destinationFile.exists && !legacyInfo?.exists) {
    throw new FileValidationError(
      'INVALID_FILE',
      'Failed to copy the document file into the vault.'
    );
  }

  const legacySize =
    legacyInfo && 'size' in legacyInfo && typeof legacyInfo.size === 'number'
      ? legacyInfo.size
      : 0;

  const resolvedSize =
    copiedByteLength && copiedByteLength > 0
      ? copiedByteLength
      : destinationFile.size > 0
        ? destinationFile.size
        : legacySize > 0
          ? legacySize
          : (initialDeclaredSize ?? 0);

  const sizeCheck = validateFileSize(resolvedSize);
  if (!sizeCheck.valid) {
    try {
      if (destinationFile.exists) {
        destinationFile.delete();
      } else {
        await LegacyFileSystem.deleteAsync(destinationFile.uri, { idempotent: true });
      }
    } catch {
      // Best-effort cleanup of invalid file
    }
    throw new FileValidationError(sizeCheck.code, sizeCheck.message);
  }

  return {
    fileName: validated.fileName,
    storedFileName,
    fileUri: destinationFile.uri,
    fileType: validated.fileType,
    fileSize: resolvedSize,
    mimeType: validated.mimeType,
  };
}

/**
 * Safely deletes a file from the vault directory (used during replace BR-11 & delete BR-12).
 * Returns `true` if a file existed and was deleted, `false` if already absent.
 */
export async function deleteFileFromVault(fileUri: string | null | undefined): Promise<boolean> {
  if (!fileUri || typeof fileUri !== 'string') {
    return false;
  }

  try {
    const targetFile = new File(fileUri);
    if (!targetFile.exists) {
      return false;
    }
    targetFile.delete();
    return true;
  } catch (error) {
    try {
      await LegacyFileSystem.deleteAsync(fileUri, { idempotent: true });
      return true;
    } catch {
      console.warn('[fileService] Failed to delete file from vault:', fileUri, error);
      return false;
    }
  }
}

/**
 * Checks whether a stored vault file currently exists on disk.
 */
export function fileExistsInVault(fileUri: string | null | undefined): boolean {
  if (!fileUri || typeof fileUri !== 'string') {
    return false;
  }
  try {
    return new File(fileUri).exists;
  } catch {
    return false;
  }
}

/**
 * Computes total bytes occupied by files stored in `vault/`.
 */
export function getVaultStorageUsage(): number {
  const vaultDir = getVaultDirectory();
  if (!vaultDir.exists) {
    return 0;
  }

  let totalBytes = 0;
  for (const entry of vaultDir.list()) {
    if (entry instanceof File) {
      totalBytes += entry.size;
    }
  }
  return totalBytes;
}

/**
 * Opens Android/iOS document picker restricted to Keeply-supported MIME types (BR-02).
 * Uses `copyToCacheDirectory: false` so Android returns the direct `content://` URI
 * from the Document Provider instead of writing to Expo Go's restricted `/cache/DocumentPicker/`.
 */
export async function pickDocumentFromDevice(): Promise<PickedDocumentAsset | null> {
  return withSystemModalGuard(async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: [...ALLOWED_MIME_TYPES],
      copyToCacheDirectory: false,
      multiple: false,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];
    return {
      uri: asset.uri,
      fileName: asset.name,
      mimeType: asset.mimeType ?? null,
      fileSize: asset.size !== undefined && asset.size > 0 ? asset.size : null,
    };
  });
}

export const pickDocumentFile = pickDocumentFromDevice;

function mapImagePickerAsset(
  asset: ImagePicker.ImagePickerAsset,
  prefix: 'image' | 'scan'
): PickedDocumentAsset {
  const fallbackExt = asset.mimeType === 'image/png' ? 'png' : 'jpg';
  return {
    uri: asset.uri,
    fileName: asset.fileName ?? `${prefix}_${Date.now()}.${fallbackExt}`,
    mimeType: asset.mimeType ?? FILE_TYPE_TO_MIME[fallbackExt],
    fileSize: asset.fileSize ?? null,
  };
}

/**
 * Picks an image from the device gallery using `expo-image-picker`.
 */
export async function pickImageFromLibrary(options?: {
  allowsEditing?: boolean;
}): Promise<PickedDocumentAsset | null> {
  return withSystemModalGuard(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Media library permission was not granted.');
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: options?.allowsEditing ?? false,
      quality: 0.8,
      exif: false,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    return mapImagePickerAsset(result.assets[0], 'image');
  });
}

/**
 * Captures a document photo using the device camera via `expo-image-picker`.
 * Uses `quality: 0.75` and `allowsEditing: false` to keep Android memory footprint low
 * and avoid OS activity recreation in Expo Go.
 */
export async function captureDocumentPhoto(): Promise<PickedDocumentAsset | null> {
  return withSystemModalGuard(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Camera permission was not granted.');
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.75,
      exif: false,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    return mapImagePickerAsset(result.assets[0], 'scan');
  });
}

/**
 * Recovers a pending camera/gallery result on Android if the OS recreated the host Activity
 * while the camera app was in the foreground.
 */
export async function consumePendingImageResult(): Promise<PickedDocumentAsset | null> {
  if (Platform.OS !== 'android') {
    return null;
  }

  try {
    const pending = await ImagePicker.getPendingResultAsync();
    if (!pending || 'code' in pending || pending.canceled || !pending.assets?.length) {
      return null;
    }
    return mapImagePickerAsset(pending.assets[0], 'scan');
  } catch {
    return null;
  }
}

/**
 * Shares a vault document file via the native OS share sheet.
 */
export async function shareVaultFile(
  fileUri: string,
  mimeType?: string,
  dialogTitle?: string
): Promise<void> {
  if (Platform.OS === 'web') {
    throw new Error('File sharing is not supported on web.');
  }

  if (!fileExistsInVault(fileUri)) {
    throw new Error('Document file could not be found in vault.');
  }

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Sharing is not available on this device.');
  }

  await withSystemModalGuard(() =>
    Sharing.shareAsync(fileUri, {
      mimeType,
      dialogTitle: dialogTitle ?? 'Share Document',
    })
  );
}

/**
 * Opens a vault file (such as a PDF) in the device's native viewer via `File.preview()`,
 * falling back to the system share sheet if no inline preview handler is installed.
 */
export async function openVaultFilePreview(
  fileUri: string,
  title?: string,
  mimeType?: string
): Promise<void> {
  if (Platform.OS === 'web') {
    throw new Error('Native file preview is not available on web.');
  }

  if (!fileExistsInVault(fileUri)) {
    throw new Error('Document file could not be found in vault.');
  }

  const file = new File(fileUri);
  const canPreview = await file.canPreview({ mimeType }).catch(() => false);
  if (canPreview) {
    await withSystemModalGuard(() => file.preview({ title, mimeType }));
    return;
  }

  await shareVaultFile(fileUri, mimeType, title ?? 'Open Document');
}
