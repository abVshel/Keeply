import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  DesktopBackground,
  PixelLockIcon,
  RetroButton,
  RetroConfirmDialog,
  RetroWindow,
  TabSettingsPixelIcon,
} from '@/components/y2k';
import { Y2KColors, Y2KFonts } from '@/constants/theme';
import { getVaultStorageUsage } from '@/services/fileService';
import { useCategoryStore } from '@/store/useCategoryStore';
import { useDocumentStore } from '@/store/useDocumentStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import type { ReminderDays } from '@/types';
import { VALID_REMINDER_DAYS } from '@/utils/expirationHelper';
import { formatFileSize } from '@/utils/fileValidator';

function RetroToggleRow({
  title,
  description,
  value,
  disabled = false,
  onToggle,
}: {
  title: string;
  description: string;
  value: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <View style={[styles.settingRow, disabled && styles.settingRowDisabled]}>
      <View style={styles.settingTextCol}>
        <Text style={styles.settingTitle}>{title}</Text>
        <Text style={styles.settingDesc}>{description}</Text>
      </View>
      <Pressable
        disabled={disabled}
        onPress={onToggle}
        style={[
          styles.toggleBox,
          value ? styles.toggleBoxOn : styles.toggleBoxOff,
        ]}>
        <Text style={styles.toggleText}>{value ? 'ON' : 'OFF'}</Text>
      </Pressable>
    </View>
  );
}

export default function SettingsScreen() {
  const allDocuments = useDocumentStore((s) => s.allDocuments);
  const categories = useCategoryStore((s) => s.categories);

  const hasPin = useSettingsStore((s) => s.hasPin);
  const appLockEnabled = useSettingsStore((s) => s.appLockEnabled);
  const biometricEnabled = useSettingsStore((s) => s.biometricEnabled);
  const autoLockEnabled = useSettingsStore((s) => s.autoLockEnabled);
  const biometricCapabilities = useSettingsStore((s) => s.biometricCapabilities);
  const notificationsEnabled = useSettingsStore((s) => s.notificationsEnabled);
  const defaultReminderDays = useSettingsStore((s) => s.defaultReminderDays);

  const setupPin = useSettingsStore((s) => s.setupPin);
  const changePin = useSettingsStore((s) => s.changePin);
  const removePin = useSettingsStore((s) => s.removePin);
  const setAppLockEnabled = useSettingsStore((s) => s.setAppLockEnabled);
  const setBiometricEnabled = useSettingsStore((s) => s.setBiometricEnabled);
  const setAutoLockEnabled = useSettingsStore((s) => s.setAutoLockEnabled);
  const setNotificationsEnabled = useSettingsStore((s) => s.setNotificationsEnabled);
  const setDefaultReminderDays = useSettingsStore((s) => s.setDefaultReminderDays);
  const lockVault = useSettingsStore((s) => s.lockVault);

  const [storageBytes, setStorageBytes] = useState(0);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // PIN Modal State
  const [pinModalMode, setPinModalMode] = useState<'setup' | 'change' | null>(null);
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinModalError, setPinModalError] = useState<string | null>(null);
  const [confirmRemovePinOpen, setConfirmRemovePinOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      try {
        setStorageBytes(getVaultStorageUsage());
      } catch {
        setStorageBytes(0);
      }
    }, [])
  );

  const openPinModal = (mode: 'setup' | 'change') => {
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setPinModalError(null);
    setPinModalMode(mode);
  };

  const handleSavePin = async () => {
    setPinModalError(null);
    if (!/^\d{4,6}$/.test(newPinInput)) {
      setPinModalError('PIN must be 4 to 6 numeric digits.');
      return;
    }
    if (newPinInput !== confirmPinInput) {
      setPinModalError('New PIN and confirmation PIN do not match.');
      return;
    }

    try {
      if (pinModalMode === 'change') {
        await changePin(currentPinInput, newPinInput);
        setFeedbackMsg('Security PIN updated.');
      } else {
        await setupPin(newPinInput);
        setFeedbackMsg('Security PIN configured & App Lock enabled.');
      }
      setPinModalMode(null);
    } catch (err) {
      setPinModalError(err instanceof Error ? err.message : 'Could not save PIN.');
    }
  };

  const handleRemovePin = async () => {
    setErrorMsg(null);
    try {
      await removePin();
      setConfirmRemovePinOpen(false);
      setFeedbackMsg('PIN and App Lock disabled.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove PIN.');
      setConfirmRemovePinOpen(false);
    }
  };

  const biometricSupported =
    biometricCapabilities.hasHardware && biometricCapabilities.isEnrolled;

  return (
    <DesktopBackground>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>
          {feedbackMsg ? (
            <Pressable
              onPress={() => setFeedbackMsg(null)}
              style={styles.feedbackBanner}>
              <Text style={styles.feedbackText}>{feedbackMsg} (tap to dismiss)</Text>
            </Pressable>
          ) : null}

          {errorMsg ? (
            <Pressable
              onPress={() => setErrorMsg(null)}
              style={styles.errorBanner}>
              <Text style={styles.feedbackText}>{errorMsg}</Text>
            </Pressable>
          ) : null}

          {/* 1. Security & PIN Configuration */}
          <RetroWindow
            title="SECURITY"
            titleColor={Y2KColors.lilac}
            icon={<TabSettingsPixelIcon size={16} />}
            bodyColor={Y2KColors.surface}>
            <View style={styles.pinHeaderCard}>
              <View style={styles.pinBadgeIcon}>
                <PixelLockIcon
                  size={22}
                  unlocked={!hasPin}
                  accentColor={hasPin ? Y2KColors.mint : Y2KColors.butter}
                />
              </View>
              <View style={styles.pinHeaderInfo}>
                <Text style={styles.pinStatusLabel}>
                  {hasPin ? 'VAULT PIN: CONFIGURED' : 'VAULT PIN: NOT SET'}
                </Text>
                <Text style={styles.settingDesc}>
                  {hasPin
                    ? 'Salted SHA-256 PIN stored inside Android Keystore (SecureStore).'
                    : 'Set a 4–6 digit PIN to lock Keeply and enable biometric unlock.'}
                </Text>
              </View>
            </View>

            <View style={styles.pinButtonsRow}>
              {!hasPin ? (
                <RetroButton
                  label="SETUP PIN"
                  variant="mint"
                  size="sm"
                  onPress={() => openPinModal('setup')}
                  fullWidth
                />
              ) : (
                <>
                  <RetroButton
                    label="CHANGE PIN"
                    variant="butter"
                    size="sm"
                    onPress={() => openPinModal('change')}
                    style={styles.flexBtn}
                    fullWidth
                  />
                  <RetroButton
                    label="REMOVE PIN"
                    variant="coral"
                    size="sm"
                    onPress={() => setConfirmRemovePinOpen(true)}
                    style={styles.flexBtn}
                    fullWidth
                  />
                </>
              )}
            </View>

            <View style={styles.divider} />

            <RetroToggleRow
              title="App Lock Gate"
              description="Require PIN or Biometric unlock to access documents."
              value={appLockEnabled}
              disabled={!hasPin}
              onToggle={() => {
                setErrorMsg(null);
                setAppLockEnabled(!appLockEnabled).catch((err) =>
                  setErrorMsg(err instanceof Error ? err.message : 'Toggle failed.')
                );
              }}
            />

            <RetroToggleRow
              title="Biometric Unlock"
              description={
                biometricSupported
                  ? 'Use Fingerprint / Face authentication via device hardware.'
                  : 'No biometric hardware or enrolled fingerprint/face detected.'
              }
              value={biometricEnabled}
              disabled={!hasPin || !biometricSupported}
              onToggle={() => {
                setErrorMsg(null);
                setBiometricEnabled(!biometricEnabled).catch((err) =>
                  setErrorMsg(err instanceof Error ? err.message : 'Biometric toggle failed.')
                );
              }}
            />

            <RetroToggleRow
              title="Auto-Lock on Background"
              description="Immediately lock vault when returning from background."
              value={autoLockEnabled}
              disabled={!hasPin || !appLockEnabled}
              onToggle={() => {
                setAutoLockEnabled(!autoLockEnabled).catch(() => undefined);
              }}
            />

            {hasPin && appLockEnabled ? (
              <View style={styles.lockNowWrap}>
                <RetroButton
                  label="LOCK VAULT NOW"
                  variant="primary"
                  size="sm"
                  icon={<PixelLockIcon size={14} />}
                  onPress={lockVault}
                  fullWidth
                />
              </View>
            ) : null}
          </RetroWindow>

          {/* 2. Notifications & Default Reminder */}
          <RetroWindow
            title="REMINDERS"
            titleColor={Y2KColors.butter}
            bodyColor={Y2KColors.surface}>
            <RetroToggleRow
              title="Expiration Push Notifications"
              description="Receive local Android notifications before important documents expire."
              value={notificationsEnabled}
              onToggle={() => {
                setNotificationsEnabled(!notificationsEnabled)
                  .then((granted) => {
                    if (!notificationsEnabled && !granted) {
                      setErrorMsg('Notification permission was denied by OS settings.');
                    }
                  })
                  .catch(() => undefined);
              }}
            />

            <View style={styles.divider} />

            <View style={styles.reminderDefaultBlock}>
              <Text style={styles.settingTitle}>Default Reminder Lead Time</Text>
              <Text style={styles.settingDesc}>
                Pre-selected alert window when adding new documents with an expiration date.
              </Text>
              <View style={styles.chipsRow}>
                <Pressable
                  onPress={() => setDefaultReminderDays(null)}
                  style={[
                    styles.leadChip,
                    defaultReminderDays === null && styles.leadChipActive,
                  ]}>
                  <Text style={styles.leadChipText}>OFF</Text>
                </Pressable>
                {VALID_REMINDER_DAYS.map((days: ReminderDays) => (
                  <Pressable
                    key={days}
                    onPress={() => setDefaultReminderDays(days)}
                    style={[
                      styles.leadChip,
                      defaultReminderDays === days && styles.leadChipActive,
                    ]}>
                    <Text style={styles.leadChipText}>
                      {days === 1 ? '1 DAY' : `${days} DAYS`}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </RetroWindow>

          {/* 3. Offline System Info */}
          <RetroWindow
            title="STORAGE & INFO"
            titleColor={Y2KColors.periwinkle}
            bodyColor={Y2KColors.surface}>
            <View style={styles.specRows}>
              <View style={styles.specItem}>
                <Text style={styles.specKey}>SYSTEM BUILD</Text>
                <Text style={styles.specVal}>Keeply Vault v1.0.0 (Expo SDK 58)</Text>
              </View>
              <View style={styles.specItem}>
                <Text style={styles.specKey}>STORAGE MODE</Text>
                <Text style={styles.specVal}>100% Offline Private Vault + SQLite</Text>
              </View>
              <View style={styles.specItem}>
                <Text style={styles.specKey}>VAULT DISK USAGE</Text>
                <Text style={styles.specVal}>{formatFileSize(storageBytes)}</Text>
              </View>
              <View style={styles.specItem}>
                <Text style={styles.specKey}>INDEXED OBJECTS</Text>
                <Text style={styles.specVal}>
                  {allDocuments.length} document(s) across {categories.length} folder(s)
                </Text>
              </View>
            </View>
          </RetroWindow>
        </ScrollView>

        {/* PIN Setup / Change Modal */}
        <Modal
          visible={pinModalMode !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setPinModalMode(null)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <RetroWindow
                title={pinModalMode === 'change' ? 'CHANGE PIN' : 'SETUP PIN'}
                titleColor={Y2KColors.mint}
                onClose={() => setPinModalMode(null)}>
                <View style={styles.modalBody}>
                  {pinModalError ? (
                    <View style={styles.errorBanner}>
                      <Text style={styles.feedbackText}>{pinModalError}</Text>
                    </View>
                  ) : null}

                  {pinModalMode === 'change' ? (
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>CURRENT PIN</Text>
                      <TextInput
                        value={currentPinInput}
                        onChangeText={(t) => setCurrentPinInput(t.replace(/\D/g, '').slice(0, 6))}
                        keyboardType="number-pad"
                        secureTextEntry
                        maxLength={6}
                        placeholder="Enter current 4-6 digit PIN"
                        placeholderTextColor={Y2KColors.textMuted}
                        style={styles.pinInput}
                      />
                    </View>
                  ) : null}

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>NEW PIN (4–6 DIGITS)</Text>
                    <TextInput
                      value={newPinInput}
                      onChangeText={(t) => setNewPinInput(t.replace(/\D/g, '').slice(0, 6))}
                      keyboardType="number-pad"
                      secureTextEntry
                      maxLength={6}
                      placeholder="e.g. 2048"
                      placeholderTextColor={Y2KColors.textMuted}
                      style={styles.pinInput}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>CONFIRM NEW PIN</Text>
                    <TextInput
                      value={confirmPinInput}
                      onChangeText={(t) => setConfirmPinInput(t.replace(/\D/g, '').slice(0, 6))}
                      keyboardType="number-pad"
                      secureTextEntry
                      maxLength={6}
                      placeholder="Re-enter PIN"
                      placeholderTextColor={Y2KColors.textMuted}
                      style={styles.pinInput}
                    />
                  </View>

                  <View style={styles.pinButtonsRow}>
                    <RetroButton
                      label="CANCEL"
                      variant="neutral"
                      size="sm"
                      onPress={() => setPinModalMode(null)}
                      style={styles.flexBtn}
                      fullWidth
                    />
                    <RetroButton
                      label="SAVE PIN"
                      variant="mint"
                      size="sm"
                      onPress={handleSavePin}
                      style={styles.flexBtn}
                      fullWidth
                    />
                  </View>
                </View>
              </RetroWindow>
            </View>
          </View>
        </Modal>

        <RetroConfirmDialog
          visible={confirmRemovePinOpen}
          windowTitle="DISABLE SECURITY PIN"
          heading="WARNING — REMOVE PIN?"
          message="Removing your PIN will also turn off App Lock and Biometric Unlock."
          onConfirm={handleRemovePin}
          onCancel={() => setConfirmRemovePinOpen(false)}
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
  feedbackBanner: {
    backgroundColor: '#DCF7E8',
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 10,
  },
  errorBanner: {
    backgroundColor: '#FCE1E1',
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 10,
  },
  feedbackText: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 12.5,
    color: Y2KColors.ink,
  },
  pinHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    padding: 10,
    marginBottom: 10,
  },
  pinBadgeIcon: {
    width: 44,
    height: 44,
    backgroundColor: Y2KColors.surface,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinHeaderInfo: {
    flex: 1,
    gap: 3,
  },
  pinStatusLabel: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 8.5,
    color: Y2KColors.ink,
  },
  pinButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flexBtn: {
    flex: 1,
  },
  divider: {
    height: 2,
    backgroundColor: Y2KColors.desktopGrid,
    marginVertical: 12,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 6,
  },
  settingRowDisabled: {
    opacity: 0.48,
  },
  settingTextCol: {
    flex: 1,
    gap: 2,
  },
  settingTitle: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 14,
    color: Y2KColors.ink,
  },
  settingDesc: {
    fontFamily: Y2KFonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: Y2KColors.textSecondary,
  },
  toggleBox: {
    minWidth: 54,
    height: 32,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  toggleBoxOn: {
    backgroundColor: Y2KColors.mint,
  },
  toggleBoxOff: {
    backgroundColor: Y2KColors.chrome,
  },
  toggleText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 8,
    color: Y2KColors.ink,
  },
  lockNowWrap: {
    marginTop: 10,
  },
  reminderDefaultBlock: {
    gap: 6,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 4,
  },
  leadChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    backgroundColor: Y2KColors.chrome,
  },
  leadChipActive: {
    backgroundColor: Y2KColors.butter,
    borderWidth: 2,
  },
  leadChipText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7.5,
    color: Y2KColors.ink,
  },
  specRows: {
    gap: 8,
  },
  specItem: {
    backgroundColor: Y2KColors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  specKey: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7,
    color: Y2KColors.textSecondary,
  },
  specVal: {
    fontFamily: Y2KFonts.bodySemiBold,
    fontSize: 13,
    color: Y2KColors.ink,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Y2KColors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
  },
  modalBody: {
    gap: 12,
  },
  inputGroup: {
    gap: 5,
  },
  inputLabel: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7.5,
    color: Y2KColors.ink,
  },
  pinInput: {
    backgroundColor: Y2KColors.surface,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 16,
    letterSpacing: 3,
    color: Y2KColors.ink,
  },
});
