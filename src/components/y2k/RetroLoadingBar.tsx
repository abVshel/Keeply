import React, { useEffect } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Y2KColors, Y2KFonts, Y2KMetrics } from '@/constants/theme';

interface RetroLoadingBarProps {
  label?: string;
  segments?: number;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
}

function LoadingSegment({
  index,
  total,
  progress,
  accentColor,
}: {
  index: number;
  total: number;
  progress: { value: number };
  accentColor: string;
}) {
  const animatedStyle = useAnimatedStyle(() => {
    const threshold = (index + 1) / (total + 1);
    const isFilled = progress.value >= threshold;
    return {
      opacity: isFilled ? 1 : 0.16,
      backgroundColor: isFilled ? accentColor : Y2KColors.chromeDark,
    };
  });

  return <Animated.View style={[styles.segment, animatedStyle]} />;
}

/**
 * Classic Y2K OS segmented block progress bar (`LOADING... [■ ■ ■ ■ □ □]`)
 * driven by `react-native-reanimated`.
 */
export function RetroLoadingBar({
  label = 'LOADING SYSTEM...',
  segments = 10,
  accentColor = Y2KColors.periwinkle,
  style,
}: RetroLoadingBarProps) {
  const progress = useSharedValue(0.15);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1.05, {
        duration: 1350,
        easing: Easing.linear,
      }),
      -1,
      false
    );
  }, [progress]);

  return (
    <View style={[styles.container, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.track}>
        {Array.from({ length: segments }).map((_, idx) => (
          <LoadingSegment
            key={idx}
            index={idx}
            total={segments}
            progress={progress}
            accentColor={accentColor}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 8,
  },
  label: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 9,
    color: Y2KColors.ink,
    letterSpacing: 0.4,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 4,
    height: 28,
    backgroundColor: Y2KColors.surface,
    borderWidth: Y2KMetrics.borderWidth,
    borderColor: Y2KColors.ink,
  },
  segment: {
    flex: 1,
    height: '100%',
    borderWidth: 1,
    borderColor: Y2KColors.ink,
  },
});
