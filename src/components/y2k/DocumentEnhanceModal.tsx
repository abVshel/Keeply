import { Image } from 'expo-image';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Y2KColors, Y2KFonts } from '@/constants/theme';
import {
  enhanceImage,
  rotateImage,
  type EnhancePreset,
} from '@/services/imageEnhanceService';

import { RetroButton } from './RetroButton';
import { RetroWindow } from './RetroWindow';

export interface DocumentEnhanceModalProps {
  visible: boolean;
  sourceUri: string | null;
  onCancel: () => void;
  /** Receives the enhanced JPEG file URI. */
  onConfirm: (uri: string) => void;
}

const PRESETS: { key: EnhancePreset; label: string }[] = [
  { key: 'original', label: 'ORIGINAL' },
  { key: 'magic', label: 'MAGIC COLOR' },
  { key: 'bw', label: 'B&W SCAN' },
];

/** Y2K "Document Enhance" step: rotate + filter presets before the DOCUMENT DETAILS form. */
export function DocumentEnhanceModal({
  visible,
  sourceUri,
  onCancel,
  onConfirm,
}: DocumentEnhanceModalProps) {
  const [baseUri, setBaseUri] = useState<string | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [preset, setPreset] = useState<EnhancePreset>('magic');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const jobRef = useRef(0);

  const render = useCallback(async (base: string, nextPreset: EnhancePreset) => {
    const job = ++jobRef.current;
    setBusy(true);
    setError(null);
    try {
      const out = await enhanceImage(base, nextPreset);
      if (job === jobRef.current) {
        setPreviewUri(out);
      }
    } catch (err) {
      if (job === jobRef.current) {
        setError(err instanceof Error ? err.message : 'Enhancement failed.');
        setPreviewUri(base);
      }
    } finally {
      if (job === jobRef.current) {
        setBusy(false);
      }
    }
  }, []);

  useEffect(() => {
    if (visible && sourceUri) {
      setBaseUri(sourceUri);
      setPreviewUri(sourceUri);
      setPreset('magic');
      render(sourceUri, 'magic');
    } else {
      jobRef.current += 1;
    }
  }, [visible, sourceUri, render]);

  const handlePreset = (next: EnhancePreset) => {
    if (busy || !baseUri) return;
    setPreset(next);
    render(baseUri, next);
  };

  const handleRotate = async () => {
    if (busy || !baseUri) return;
    setBusy(true);
    try {
      const rotated = await rotateImage(baseUri, 90);
      setBaseUri(rotated);
      await render(rotated, preset);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rotation failed.');
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={styles.root}>
        <View style={styles.body}>
          <RetroWindow title="CROP & ENHANCE" titleColor={Y2KColors.lilac} bodyColor={Y2KColors.surface}>
            <View style={styles.previewFrame}>
              {previewUri ? (
                <Image source={{ uri: previewUri }} contentFit="contain" style={styles.preview} />
              ) : null}
              {busy ? (
                <View style={styles.busyOverlay}>
                  <ActivityIndicator color={Y2KColors.ink} />
                  <Text style={styles.busyText}>PROCESSING...</Text>
                </View>
              ) : null}
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <View style={styles.row}>
              {PRESETS.map((p) => (
                <RetroButton
                  key={p.key}
                  label={p.label}
                  size="sm"
                  variant={preset === p.key ? 'butter' : 'neutral'}
                  onPress={() => handlePreset(p.key)}
                  disabled={busy}
                  style={styles.flex}
                  fullWidth
                />
              ))}
            </View>

            <RetroButton
              label="ROTATE 90°"
              size="sm"
              variant="neutral"
              onPress={handleRotate}
              disabled={busy}
              fullWidth
            />

            <View style={styles.row}>
              <RetroButton
                label="CANCEL"
                size="md"
                variant="coral"
                onPress={onCancel}
                style={styles.flex}
                fullWidth
              />
              <RetroButton
                label="USE THIS"
                size="md"
                variant="mint"
                onPress={() => previewUri && onConfirm(previewUri)}
                disabled={busy || !previewUri}
                style={styles.flex}
                fullWidth
              />
            </View>
          </RetroWindow>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Y2KColors.desktopBg },
  body: { flex: 1, padding: 14, justifyContent: 'center' },
  flex: { flex: 1 },
  previewFrame: {
    height: 380,
    backgroundColor: Y2KColors.ink,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    marginBottom: 10,
  },
  preview: { width: '100%', height: '100%' },
  busyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(236,238,245,0.75)',
  },
  busyText: { fontFamily: Y2KFonts.pixel, fontSize: 8, color: Y2KColors.ink },
  errorText: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 12,
    color: Y2KColors.ink,
    marginBottom: 8,
  },
  row: { flexDirection: 'row', gap: 8, marginBottom: 10 },
});
