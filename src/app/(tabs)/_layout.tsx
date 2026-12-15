import { Tabs } from 'expo-router';
import React, { type ComponentProps, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  TabAlertsPixelIcon,
  TabHomePixelIcon,
  TabScanPixelIcon,
  TabSettingsPixelIcon,
  TabVaultPixelIcon,
} from '@/components/y2k';
import { Y2KColors, Y2KFonts, Y2KMetrics } from '@/constants/theme';
import { useDocumentStore } from '@/store/useDocumentStore';

const TAB_CONFIG: Record<
  string,
  {
    label: string;
    activeBg: string;
    renderIcon: (focused: boolean) => React.ReactNode;
  }
> = {
  home: {
    label: 'HOME',
    activeBg: Y2KColors.periwinkle,
    renderIcon: (focused) => (
      <TabHomePixelIcon
        size={20}
        accentColor={focused ? '#FFFFFF' : Y2KColors.periwinkle}
      />
    ),
  },
  vault: {
    label: 'VAULT',
    activeBg: Y2KColors.butter,
    renderIcon: () => <TabVaultPixelIcon size={20} />,
  },
  scan: {
    label: 'SCAN',
    activeBg: Y2KColors.mint,
    renderIcon: () => <TabScanPixelIcon size={21} />,
  },
  alerts: {
    label: 'ALERTS',
    activeBg: Y2KColors.coral,
    renderIcon: () => <TabAlertsPixelIcon size={20} />,
  },
  settings: {
    label: 'SETUP',
    activeBg: Y2KColors.lilac,
    renderIcon: () => <TabSettingsPixelIcon size={20} />,
  },
};

type TaskbarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function Y2KTaskbar({ state, emitter, navigateToTab, insets }: TaskbarProps) {
  const documents = useDocumentStore((s) => s.allDocuments);

  const attentionCount = useMemo(
    () =>
      documents.filter(
        (d) => d.status === 'expiring_soon' || d.status === 'expired'
      ).length,
    [documents]
  );

  return (
    <View
      style={[
        styles.taskbarShell,
        { paddingBottom: Math.max(insets.bottom, 6) },
      ]}>
      <View style={styles.topHighlight} pointerEvents="none" />
      <View style={styles.tabsRow}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta = TAB_CONFIG[route.name] ?? TAB_CONFIG.home;
          const isScan = route.name === 'scan';
          const showBadge = route.name === 'alerts' && attentionCount > 0;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={meta.label}
              onPress={onPress}
              style={({ pressed }) => [
                styles.tabBtn,
                isScan && styles.scanTabBtn,
                isFocused
                  ? [styles.tabBtnActive, { backgroundColor: meta.activeBg }]
                  : styles.tabBtnIdle,
                pressed && styles.tabBtnPressed,
              ]}>
              <View style={styles.iconRow}>
                {meta.renderIcon(isFocused)}
                {showBadge ? (
                  <View style={styles.alertBadge}>
                    <Text style={styles.alertBadgeText}>
                      {attentionCount > 9 ? '9+' : attentionCount}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text numberOfLines={1} style={styles.tabLabel}>
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <Y2KTaskbar {...props} />}
      screenOptions={{
        headerShown: false,
      }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="vault" />
      <Tabs.Screen name="scan" />
      <Tabs.Screen name="alerts" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  taskbarShell: {
    backgroundColor: Y2KColors.chrome,
    borderTopWidth: Y2KMetrics.borderWidth,
    borderTopColor: Y2KColors.ink,
    paddingTop: 7,
    paddingHorizontal: 6,
    position: 'relative',
  },
  topHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#FFFFFF',
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 5,
  },
  tabBtn: {
    flex: 1,
    minHeight: 52,
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    paddingHorizontal: 2,
    gap: 4,
  },
  scanTabBtn: {
    backgroundColor: '#DFF7EA',
  },
  tabBtnIdle: {
    backgroundColor: Y2KColors.chrome,
    borderTopColor: '#FFFFFF',
    borderLeftColor: '#FFFFFF',
  },
  tabBtnActive: {
    borderTopColor: Y2KColors.ink,
    borderLeftColor: Y2KColors.ink,
    borderBottomColor: '#FFFFFF',
    borderRightColor: '#FFFFFF',
    transform: [{ translateY: 1 }],
  },
  tabBtnPressed: {
    transform: [{ translateY: 1 }],
  },
  iconRow: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBadge: {
    position: 'absolute',
    top: -5,
    right: -11,
    minWidth: 16,
    height: 15,
    paddingHorizontal: 3,
    backgroundColor: Y2KColors.coral,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBadgeText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 6.5,
    color: '#FFFFFF',
  },
  tabLabel: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 6.8,
    color: Y2KColors.ink,
    letterSpacing: 0.2,
  },
});
