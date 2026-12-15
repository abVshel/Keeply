import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Y2KColors, Y2KFonts } from '@/constants/theme';
import { useSettingsStore } from '@/store/useSettingsStore';

import { DesktopBackground } from './DesktopBackground';
import { PixelLockIcon, SparklePixelIcon } from './PixelIcons';
import { RetroButton } from './RetroButton';
import { RetroWindow } from './RetroWindow';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['CLR', '0', 'DEL'],
] as const;

export function RetroLockScreen() {
  const biometricEnabled = useSettingsStore((s) => s.biometricEnabled);
  const verifyPinAndUnlock = useSettingsStore((s) => s.verifyPinAndUnlock);
  const unlockWithBiometrics = useSettingsStore((s) => s.unlockWithBiometrics);
  const authError = useSettingsStore((s) => s.error);
  const clearError = useSettingsStore((s) => s.clearError);

  const [pin, setPin] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (biometricEnabled) {
      unlockWithBiometrics().catch(() => undefined);
    }
  }, [biometricEnabled, unlockWithBiometrics]);

  const handleKeyPress = (key: string) => {
    if (authError) {
      clearError();
    }
    if (key === 'CLR') {
      setPin('');
      return;
    }
    if (key === 'DEL') {
      setPin((prev) => prev.slice(0, -1));
      return;
    }
    if (pin.length < 6) {
      setPin((prev) => prev + key);
    }
  };

  const handleSubmitPin = async () => {
    if (pin.length < 4 || verifying) return;
    setVerifying(true);
    try {
      const ok = await verifyPinAndUnlock(pin);
      if (!ok) {
        setPin('');
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <View style={styles.overlay}>
      <DesktopBackground>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.windowWrap}>
            <RetroWindow
              title="VAULT LOCKED"
              titleColor={Y2KColors.coral}
              icon={<PixelLockIcon size={16} />}
              bodyColor={Y2KColors.surface}>
              <View style={styles.headerBlock}>
                <View style={styles.lockBadge}>
                  <PixelLockIcon size={28} />
                </View>
                <Text style={styles.heading}>SYSTEM LOCKED — ENTER PIN</Text>
                <Text style={styles.subtext}>
                  Enter your 4–6 digit Keeply security PIN to decrypt desktop access.
                </Text>
              </View>

              {/* Masked PIN Boxes */}
              <View style={styles.pinDisplay}>
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const filled = idx < pin.length;
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.pinSlot,
                        filled && styles.pinSlotFilled,
                      ]}>
                      <Text style={styles.pinDot}>{filled ? '*' : ''}</Text>
                    </View>
                  );
                })}
              </View>

              {authError ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorText}>{authError}</Text>
                </View>
              ) : null}

              {/* Retro Numeric Keypad */}
              <View style={styles.keypad}>
                {KEYPAD_ROWS.map((row, rIdx) => (
                  <View key={rIdx} style={styles.keypadRow}>
                    {row.map((key) => (
                      <Pressable
                        key={key}
                        onPress={() => handleKeyPress(key)}
                        style={({ pressed }) => [
                          styles.keyBtn,
                          (key === 'CLR' || key === 'DEL') && styles.keyBtnAction,
                          pressed && styles.keyBtnPressed,
                        ]}>
                        <Text style={styles.keyText}>{key}</Text>
                      </Pressable>
                    ))}
                  </View>
                ))}
              </View>

              <View style={styles.actionsCol}>
                <RetroButton
                  label={verifying ? 'CHECKING...' : 'UNLOCK VAULT'}
                  variant="mint"
                  size="md"
                  onPress={handleSubmitPin}
                  disabled={pin.length < 4 || verifying}
                  fullWidth
                />

                {biometricEnabled ? (
                  <RetroButton
                    label="BIOMETRIC UNLOCK"
                    variant="primary"
                    icon={<SparklePixelIcon size={14} />}
                    size="md"
                    onPress={() => {
                      unlockWithBiometrics().catch(() => undefined);
                    }}
                    fullWidth
                  />
                ) : null}
              </View>
            </RetroWindow>
          </View>
        </SafeAreaView>
      </DesktopBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
  },
  safeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  windowWrap: {
    width: '100%',
    maxWidth: 370,
  },
  headerBlock: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  lockBadge: {
    width: 52,
    height: 52,
    backgroundColor: Y2KColors.butter,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 9.5,
    lineHeight: 15,
    color: Y2KColors.ink,
    textAlign: 'center',
  },
  subtext: {
    fontFamily: Y2KFonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: Y2KColors.textSecondary,
    textAlign: 'center',
  },
  pinDisplay: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 7,
    marginBottom: 12,
  },
  pinSlot: {
    width: 38,
    height: 42,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    backgroundColor: Y2KColors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinSlotFilled: {
    backgroundColor: Y2KColors.butter,
  },
  pinDot: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 14,
    color: Y2KColors.ink,
    marginTop: 4,
  },
  errorBanner: {
    backgroundColor: '#FCE1E1',
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  errorText: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 12,
    color: Y2KColors.ink,
    textAlign: 'center',
  },
  keypad: {
    gap: 8,
    marginBottom: 14,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 8,
  },
  keyBtn: {
    flex: 1,
    height: 44,
    backgroundColor: Y2KColors.chrome,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    borderTopColor: '#FFFFFF',
    borderLeftColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyBtnAction: {
    backgroundColor: Y2KColors.surfaceAlt,
  },
  keyBtnPressed: {
    backgroundColor: Y2KColors.butter,
    transform: [{ translateX: 1 }, { translateY: 1 }],
  },
  keyText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 10,
    color: Y2KColors.ink,
  },
  actionsCol: {
    gap: 10,
  },
});
