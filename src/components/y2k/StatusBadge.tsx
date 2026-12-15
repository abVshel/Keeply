import React, { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { StatusColors, Y2KColors, Y2KFonts } from '@/constants/theme';
import type { DocumentStatus } from '@/types';

interface StatusBadgeProps {
  status: DocumentStatus;
  daysUntilExpiration?: number | null;
  blink?: boolean;
  showDays?: boolean;
}

/**
 * Pixel-font status badge (`ACTIVE`, `EXPIRING`, `EXPIRED`) enforcing BR-08 visual states,
 * with optional subtle blink pulse on expiring/expired documents.
 */
export function StatusBadge({
  status,
  daysUntilExpiration,
  blink = false,
  showDays = false,
}: StatusBadgeProps) {
  const opacity = useSharedValue(1);
  const config = StatusColors[status];
  const shouldBlink = blink && status !== 'active';

  useEffect(() => {
    if (shouldBlink) {
      opacity.value = withRepeat(
        withSequence(
          withTiming(0.45, { duration: 680 }),
          withTiming(1, { duration: 680 })
        ),
        -1,
        true
      );
    } else {
      opacity.value = 1;
    }
  }, [opacity, shouldBlink]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  let label = config.badgeLabel;
  if (showDays && daysUntilExpiration !== null && daysUntilExpiration !== undefined) {
    if (daysUntilExpiration < 0) {
      label = `EXPIRED (${Math.abs(daysUntilExpiration)}D AGO)`;
    } else if (daysUntilExpiration === 0) {
      label = 'EXPIRES TODAY';
    } else if (status === 'expiring_soon') {
      label = `EXPIRING (${daysUntilExpiration}D)`;
    }
  }

  return (
    <Animated.View
      style={[
        styles.badge,
        { backgroundColor: config.fill, borderColor: config.border },
        animatedStyle,
      ]}>
      <Text style={[styles.text, { color: config.text }]}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 7,
    paddingVertical: 3.5,
    alignSelf: 'flex-start',
  },
  text: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 7.5,
    lineHeight: 11,
    letterSpacing: 0.3,
  },
});
