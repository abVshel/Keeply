import { create } from 'zustand';

import {
  cancelAllScheduledReminders,
  hasNotificationPermission,
  requestNotificationPermissions,
} from '@/services/reminderService';
import {
  authenticateWithBiometrics,
  clearVaultPin,
  getBiometricCapabilities,
  getSecuritySettings,
  setAppLockEnabled as persistAppLockEnabled,
  setAutoLockEnabled as persistAutoLockEnabled,
  setBiometricEnabled as persistBiometricEnabled,
  setNotificationsEnabledPref,
  setVaultPin,
  verifyVaultPin,
} from '@/services/securityService';
import type { BiometricCapabilities, ReminderDays, ThemePreference } from '@/types';

interface SettingsState {
  themeMode: ThemePreference;
  appLockEnabled: boolean;
  biometricEnabled: boolean;
  autoLockEnabled: boolean;
  notificationsEnabled: boolean;
  hasPin: boolean;
  biometricCapabilities: BiometricCapabilities;
  notificationPermissionGranted: boolean;
  defaultReminderDays: ReminderDays | null;
  isUnlocked: boolean;
  isHydrated: boolean;
  isLoading: boolean;
  error: string | null;

  hydrateSettings: () => Promise<void>;
  setThemeMode: (themeMode: ThemePreference) => void;
  setDefaultReminderDays: (days: ReminderDays | null) => void;
  setupPin: (pin: string) => Promise<void>;
  changePin: (currentPin: string, nextPin: string) => Promise<void>;
  removePin: () => Promise<void>;
  setAppLockEnabled: (enabled: boolean) => Promise<void>;
  setBiometricEnabled: (enabled: boolean) => Promise<void>;
  setAutoLockEnabled: (enabled: boolean) => Promise<void>;
  setNotificationsEnabled: (enabled: boolean) => Promise<boolean>;
  verifyPinAndUnlock: (pin: string) => Promise<boolean>;
  unlockWithBiometrics: () => Promise<boolean>;
  lockVault: () => void;
  requestNotifications: () => Promise<boolean>;
  clearError: () => void;
}

const DEFAULT_CAPABILITIES: BiometricCapabilities = {
  hasHardware: false,
  isEnrolled: false,
  supportedTypes: [],
  securityLevel: 0,
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  themeMode: 'light',
  appLockEnabled: false,
  biometricEnabled: false,
  autoLockEnabled: true,
  notificationsEnabled: true,
  hasPin: false,
  biometricCapabilities: DEFAULT_CAPABILITIES,
  notificationPermissionGranted: false,
  defaultReminderDays: 30,
  isUnlocked: true,
  isHydrated: false,
  isLoading: false,
  error: null,

  hydrateSettings: async () => {
    set({ isLoading: true, error: null });
    try {
      const [security, capabilities, notificationsGranted] = await Promise.all([
        getSecuritySettings(),
        getBiometricCapabilities(),
        hasNotificationPermission(),
      ]);

      set({
        appLockEnabled: security.appLockEnabled,
        biometricEnabled: security.biometricEnabled,
        autoLockEnabled: security.autoLockEnabled,
        notificationsEnabled: security.notificationsEnabled,
        hasPin: security.hasPin,
        biometricCapabilities: capabilities,
        notificationPermissionGranted: notificationsGranted,
        isUnlocked: !(security.appLockEnabled && security.hasPin),
        isHydrated: true,
        isLoading: false,
      });
    } catch (error) {
      set({
        isHydrated: true,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to load settings.',
      });
    }
  },

  setThemeMode: (themeMode) => set({ themeMode }),
  setDefaultReminderDays: (defaultReminderDays) => set({ defaultReminderDays }),

  setupPin: async (pin) => {
    set({ error: null });
    try {
      await setVaultPin(pin);
      await persistAppLockEnabled(true);
      await persistAutoLockEnabled(true);
      set({
        hasPin: true,
        appLockEnabled: true,
        autoLockEnabled: true,
        isUnlocked: true,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to configure PIN.';
      set({ error: message });
      throw error;
    }
  },

  changePin: async (currentPin, nextPin) => {
    set({ error: null });
    const isCurrentValid = await verifyVaultPin(currentPin);
    if (!isCurrentValid) {
      const message = 'Current PIN is incorrect.';
      set({ error: message });
      throw new Error(message);
    }

    try {
      await setVaultPin(nextPin);
      set({ hasPin: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update PIN.';
      set({ error: message });
      throw error;
    }
  },

  removePin: async () => {
    set({ error: null });
    try {
      await clearVaultPin();
      set({
        hasPin: false,
        appLockEnabled: false,
        biometricEnabled: false,
        autoLockEnabled: false,
        isUnlocked: true,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to remove PIN.';
      set({ error: message });
      throw error;
    }
  },

  setAppLockEnabled: async (enabled) => {
    set({ error: null });
    if (enabled && !get().hasPin) {
      const message = 'Configure a PIN before enabling app lock.';
      set({ error: message });
      throw new Error(message);
    }

    await persistAppLockEnabled(enabled);
    set({
      appLockEnabled: enabled,
      isUnlocked: enabled ? get().isUnlocked : true,
    });
  },

  setBiometricEnabled: async (enabled) => {
    set({ error: null });
    const { biometricCapabilities, hasPin } = get();
    if (enabled && !hasPin) {
      const message = 'Configure a fallback PIN before enabling biometric unlock.';
      set({ error: message });
      throw new Error(message);
    }
    if (enabled && (!biometricCapabilities.hasHardware || !biometricCapabilities.isEnrolled)) {
      const message = 'Biometric authentication is not enrolled on this device.';
      set({ error: message });
      throw new Error(message);
    }

    await persistBiometricEnabled(enabled);
    set({ biometricEnabled: enabled });
  },

  setAutoLockEnabled: async (enabled) => {
    set({ error: null });
    await persistAutoLockEnabled(enabled);
    set({ autoLockEnabled: enabled });
  },

  setNotificationsEnabled: async (enabled) => {
    set({ error: null });
    if (enabled) {
      const granted = await requestNotificationPermissions();
      await setNotificationsEnabledPref(granted);
      set({
        notificationsEnabled: granted,
        notificationPermissionGranted: granted,
      });
      return granted;
    }

    await setNotificationsEnabledPref(false);
    await cancelAllScheduledReminders();
    set({ notificationsEnabled: false });
    return false;
  },

  verifyPinAndUnlock: async (pin) => {
    set({ error: null });
    const valid = await verifyVaultPin(pin);
    if (valid) {
      set({ isUnlocked: true });
      return true;
    }
    set({ error: 'Incorrect PIN.' });
    return false;
  },

  unlockWithBiometrics: async () => {
    set({ error: null });
    const result = await authenticateWithBiometrics('Unlock Keeply Vault');
    if (result.success) {
      set({ isUnlocked: true });
      return true;
    }
    return false;
  },

  lockVault: () => {
    if (get().appLockEnabled && get().hasPin) {
      set({ isUnlocked: false });
    }
  },

  requestNotifications: async () => {
    const granted = await requestNotificationPermissions();
    await setNotificationsEnabledPref(granted);
    set({
      notificationPermissionGranted: granted,
      notificationsEnabled: granted,
    });
    return granted;
  },

  clearError: () => set({ error: null }),
}));
