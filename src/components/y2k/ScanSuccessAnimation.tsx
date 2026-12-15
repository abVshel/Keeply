import LottieView from 'lottie-react-native';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Y2KColors, Y2KFonts } from '@/constants/theme';
import scanningBeamSource from '../../assets/lottie/scanning-beam.json';
import successPixelSource from '../../assets/lottie/success-pixel.json';

import { RetroButton } from './RetroButton';
import { RetroWindow } from './RetroWindow';

export interface ScanSuccessAnimationProps {
  visible: boolean;
  title?: string;
  message?: string;
  confirmLabel?: string;
  onDismiss: () => void;
}

/**
 * Modal feedback animation powered by `LottieView` (`success-pixel.json`) when a document
 * is successfully scanned or saved into the Keeply Vault.
 */
export function ScanSuccessAnimation({
  visible,
  title = 'FILE SAVED!',
  message = 'Document has been encrypted & stored safely inside your offline vault.',
  confirmLabel = 'CONFIRM',
  onDismiss,
}: ScanSuccessAnimationProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <Pressable style={styles.windowHolder} onPress={(e) => e.stopPropagation()}>
          <RetroWindow
            title="VAULT OPERATION COMPLETE"
            titleColor={Y2KColors.mint}
            onClose={onDismiss}>
            <View style={styles.content}>
              <LottieView
                source={successPixelSource}
                autoPlay
                loop={false}
                style={styles.lottieSuccess}
              />
              <Text style={styles.heading}>{title}</Text>
              <Text style={styles.message}>{message}</Text>
              <View style={styles.confirmButtonWrap}>
                <RetroButton
                  label={confirmLabel}
                  variant="mint"
                  size="md"
                  fullWidth
                  onPress={onDismiss}
                  style={styles.confirmButton}
                />
              </View>
            </View>
          </RetroWindow>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * Inline scanner viewfinder Lottie animation (`scanning-beam.json`).
 */
export function ScanningBeamPreview({ size = 148 }: { size?: number }) {
  return (
    <View style={[styles.beamContainer, { width: size, height: size }]}>
      <LottieView
        source={scanningBeamSource}
        autoPlay
        loop
        style={{ width: size, height: size }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Y2KColors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  windowHolder: {
    width: '100%',
    maxWidth: 340,
  },
  content: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    gap: 10,
  },
  lottieSuccess: {
    width: 112,
    height: 112,
  },
  heading: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 11,
    color: Y2KColors.ink,
    textAlign: 'center',
  },
  message: {
    fontFamily: Y2KFonts.body,
    fontSize: 13.5,
    lineHeight: 19,
    color: Y2KColors.textSecondary,
    textAlign: 'center',
    marginBottom: 6,
  },
  confirmButtonWrap: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  confirmButton: {
    alignSelf: 'center',
    minWidth: 168,
  },
  beamContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
