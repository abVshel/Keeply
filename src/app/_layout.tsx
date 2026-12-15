import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import {
  DesktopBackground,
  RetroLoadingBar,
  RetroLockScreen,
  RetroWindow,
  TabHomePixelIcon,
} from '@/components/y2k';
import { Y2KColors, Y2KFonts } from '@/constants/theme';
import { initDatabase } from '@/db/database';
import { isReturningFromSystemModal } from '@/services/fileService';
import { initializeNotifications } from '@/services/reminderService';
import { useCategoryStore } from '@/store/useCategoryStore';
import { useDocumentStore } from '@/store/useDocumentStore';
import { useSettingsStore } from '@/store/useSettingsStore';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PressStart2P_400Regular,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  const [isDbBootstrapped, setIsDbBootstrapped] = useState(false);

  const appLockEnabled = useSettingsStore((s) => s.appLockEnabled);
  const hasPin = useSettingsStore((s) => s.hasPin);
  const isUnlocked = useSettingsStore((s) => s.isUnlocked);
  const isHydrated = useSettingsStore((s) => s.isHydrated);
  const lockVault = useSettingsStore((s) => s.lockVault);
  const refreshStatuses = useDocumentStore((s) => s.refreshStatuses);

  const appStateRef = useRef<string>(AppState.currentState ?? 'active');

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      // Notifications are optional: initialize in isolation, never block the vault.
      initializeNotifications().catch((error) => {
        console.warn('[Keeply] Notification init skipped:', error);
      });

      try {
        await initDatabase();
        await Promise.all([
          useSettingsStore.getState().hydrateSettings(),
          useCategoryStore.getState().loadCategories(),
          useDocumentStore.getState().loadDocuments(),
        ]);
      } catch (error) {
        console.error('[Keeply] Bootstrap failed:', error);
      } finally {
        if (mounted) {
          setIsDbBootstrapped(true);
        }
      }
    }

    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-lock when AppState transitions from `background` to `active` & refresh dynamic expiration statuses
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const previousState = appStateRef.current;
      appStateRef.current = nextState;

      if (previousState === 'background' && nextState === 'active') {
        // Ignore AppState resumes triggered by native Camera, DocumentPicker, ImagePicker, or Share modals
        if (isReturningFromSystemModal()) {
          return;
        }

        refreshStatuses();
        const settings = useSettingsStore.getState();
        if (settings.appLockEnabled && settings.autoLockEnabled && settings.hasPin) {
          lockVault();
        }
      }
    });

    return () => {
      subscription.remove();
    };
  }, [lockVault, refreshStatuses]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  if (!isDbBootstrapped || !isHydrated) {
    return (
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaProvider>
          <DesktopBackground>
            <StatusBar style="dark" />
            <SafeAreaView style={styles.bootContainer}>
              <View style={styles.bootWindow}>
                <RetroWindow
                  title="KEEPLY VAULT"
                  titleColor={Y2KColors.periwinkle}
                  icon={<TabHomePixelIcon size={16} accentColor="#FFFFFF" />}>
                  <View style={styles.bootBody}>
                    <Text style={styles.bootTitle}>KEEPLY PERSONAL VAULT v1.0</Text>
                    <Text style={styles.bootSub}>
                      Mounting encrypted SQLite vault & desktop environment...
                    </Text>
                    <RetroLoadingBar label="LOADING VAULT..." />
                  </View>
                </RetroWindow>
              </View>
            </SafeAreaView>
          </DesktopBackground>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  const shouldShowLockScreen = appLockEnabled && hasPin && !isUnlocked;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider value={DefaultTheme}>
          <StatusBar style="dark" />
          <View style={styles.root}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="document/[id]"
                options={{
                  animation: 'slide_from_right',
                }}
              />
            </Stack>

            {shouldShowLockScreen ? <RetroLockScreen /> : null}
          </View>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Y2KColors.desktopBg,
  },
  bootContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  bootWindow: {
    width: '100%',
    maxWidth: 380,
  },
  bootBody: {
    gap: 12,
    paddingVertical: 6,
  },
  bootTitle: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 9.5,
    lineHeight: 15,
    color: Y2KColors.ink,
  },
  bootSub: {
    fontFamily: Y2KFonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: Y2KColors.textSecondary,
  },
});
