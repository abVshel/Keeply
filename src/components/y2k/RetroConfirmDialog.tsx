import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Y2KColors, Y2KFonts } from '@/constants/theme';

import { WarningTrianglePixelIcon } from './PixelIcons';
import { RetroButton, type RetroButtonVariant } from './RetroButton';
import { RetroWindow } from './RetroWindow';

export interface RetroConfirmDialogProps {
  visible: boolean;
  windowTitle?: string;
  heading?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: RetroButtonVariant;
  titleColor?: string;
  singleAction?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Y2K OS System Alert / Confirmation Modal (`WARNING — ARE YOU SURE?` with `[YES]` & `[NO]`)
 * used for destructive document deletions (BR-12) and non-empty category deletion blocks (BR-06).
 */
export function RetroConfirmDialog({
  visible,
  windowTitle = 'SYSTEM WARNING',
  heading = 'WARNING — ARE YOU SURE?',
  message,
  confirmLabel = 'YES',
  cancelLabel = 'NO',
  confirmVariant = 'coral',
  titleColor = Y2KColors.butter,
  singleAction = false,
  onConfirm,
  onCancel,
}: RetroConfirmDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.dialogHolder} onPress={(e) => e.stopPropagation()}>
          <RetroWindow
            title={windowTitle}
            titleColor={titleColor}
            onClose={onCancel}
            bodyColor={Y2KColors.surface}>
            <View style={styles.topRow}>
              <View style={styles.iconBox}>
                <WarningTrianglePixelIcon size={30} />
              </View>
              <View style={styles.textCol}>
                <Text style={styles.heading}>{heading}</Text>
                <Text style={styles.message}>{message}</Text>
              </View>
            </View>

            <View style={styles.actionsRow}>
              {!singleAction ? (
                <RetroButton
                  label={cancelLabel}
                  variant="neutral"
                  size="md"
                  onPress={onCancel}
                  style={styles.actionBtn}
                  fullWidth
                />
              ) : null}
              <RetroButton
                label={singleAction ? 'OK' : confirmLabel}
                variant={singleAction ? 'primary' : confirmVariant}
                size="md"
                onPress={onConfirm}
                style={styles.actionBtn}
                fullWidth
              />
            </View>
          </RetroWindow>
        </Pressable>
      </Pressable>
    </Modal>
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
  dialogHolder: {
    width: '100%',
    maxWidth: 380,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 18,
  },
  iconBox: {
    width: 44,
    height: 44,
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 6,
  },
  heading: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 9.5,
    lineHeight: 15,
    color: Y2KColors.ink,
  },
  message: {
    fontFamily: Y2KFonts.body,
    fontSize: 13.5,
    lineHeight: 19,
    color: Y2KColors.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
  },
});
