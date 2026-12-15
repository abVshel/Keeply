import React, { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Y2KColors, Y2KFonts, Y2KMetrics } from '@/constants/theme';

export type RetroButtonVariant =
  | 'primary'
  | 'mint'
  | 'butter'
  | 'lilac'
  | 'coral'
  | 'neutral'
  | 'surface';

export type RetroButtonSize = 'sm' | 'md' | 'lg';

export interface RetroButtonProps {
  label: string;
  onPress: () => void;
  variant?: RetroButtonVariant;
  size?: RetroButtonSize;
  icon?: ReactNode;
  disabled?: boolean;
  fullWidth?: boolean;
  usePixelFont?: boolean;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

const VARIANT_COLORS: Record<RetroButtonVariant, { bg: string; text: string }> = {
  primary: { bg: Y2KColors.periwinkle, text: Y2KColors.ink },
  mint: { bg: Y2KColors.mint, text: Y2KColors.ink },
  butter: { bg: Y2KColors.butter, text: Y2KColors.ink },
  lilac: { bg: Y2KColors.lilac, text: Y2KColors.ink },
  coral: { bg: Y2KColors.coral, text: Y2KColors.ink },
  neutral: { bg: Y2KColors.chrome, text: Y2KColors.ink },
  surface: { bg: Y2KColors.surface, text: Y2KColors.ink },
};

/**
 * Classic 3D beveled Y2K desktop button with white top-left highlight, dark bottom-right
 * inner shadow, 2px ink outline, hard drop shadow, and Reanimated 2px press displacement.
 */
export function RetroButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  fullWidth = false,
  usePixelFont = true,
  active = false,
  style,
  textStyle,
  accessibilityLabel,
}: RetroButtonProps) {
  const pressOffset = useSharedValue(active ? 2 : 0);

  const animatedFaceStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: pressOffset.value },
      { translateY: pressOffset.value },
    ],
  }));

  const palette = VARIANT_COLORS[variant];
  const shadowSize = size === 'sm' ? 2 : 3;

  const sizeStyles =
    size === 'sm'
      ? styles.faceSm
      : size === 'lg'
        ? styles.faceLg
        : styles.faceMd;

  const fontStyles = usePixelFont
    ? size === 'sm'
      ? styles.pixelTextSm
      : size === 'lg'
        ? styles.pixelTextLg
        : styles.pixelTextMd
    : size === 'sm'
      ? styles.bodyTextSm
      : styles.bodyTextMd;

  return (
    <View
      style={[
        styles.outer,
        {
          paddingRight: shadowSize,
          paddingBottom: shadowSize,
        },
        fullWidth && styles.fullWidth,
        disabled && styles.disabledOuter,
        style,
      ]}>
      <View
        pointerEvents="none"
        style={[
          styles.hardShadow,
          {
            top: shadowSize,
            left: shadowSize,
          },
        ]}
      />

      <Pressable
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        onPress={onPress}
        onPressIn={() => {
          pressOffset.value = withTiming(shadowSize, { duration: 55 });
        }}
        onPressOut={() => {
          pressOffset.value = withTiming(active ? 2 : 0, { duration: 85 });
        }}>
        <Animated.View
          style={[
            styles.face,
            sizeStyles,
            { backgroundColor: palette.bg },
            animatedFaceStyle,
          ]}>
          <View
            pointerEvents="none"
            style={[
              styles.bevelTopLeft,
              active && styles.bevelTopLeftInverted,
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.bevelBottomRight,
              active && styles.bevelBottomRightInverted,
            ]}
          />

          <View style={styles.contentRow}>
            {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
            <Text
              numberOfLines={1}
              style={[
                fontStyles,
                { color: palette.text },
                textStyle,
              ]}>
              {label}
            </Text>
          </View>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'relative',
    alignSelf: 'flex-start',
  },
  fullWidth: {
    alignSelf: 'stretch',
    width: '100%',
  },
  disabledOuter: {
    opacity: 0.48,
  },
  hardShadow: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    backgroundColor: Y2KColors.ink,
  },
  face: {
    borderWidth: Y2KMetrics.borderWidth,
    borderColor: Y2KColors.ink,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceSm: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 30,
  },
  faceMd: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
  },
  faceLg: {
    paddingHorizontal: 18,
    paddingVertical: 13,
    minHeight: 48,
  },
  bevelTopLeft: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 2,
    bottom: 2,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopColor: 'rgba(255, 255, 255, 0.72)',
    borderLeftColor: 'rgba(255, 255, 255, 0.72)',
  },
  bevelTopLeftInverted: {
    borderTopColor: 'rgba(24, 24, 27, 0.25)',
    borderLeftColor: 'rgba(24, 24, 27, 0.25)',
  },
  bevelBottomRight: {
    position: 'absolute',
    top: 2,
    left: 2,
    right: 0,
    bottom: 0,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderBottomColor: 'rgba(24, 24, 27, 0.24)',
    borderRightColor: 'rgba(24, 24, 27, 0.24)',
  },
  bevelBottomRightInverted: {
    borderBottomColor: 'rgba(255, 255, 255, 0.6)',
    borderRightColor: 'rgba(255, 255, 255, 0.6)',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pixelTextSm: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 8,
    lineHeight: 12,
  },
  pixelTextMd: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 9.5,
    lineHeight: 14,
  },
  pixelTextLg: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 11,
    lineHeight: 16,
  },
  bodyTextSm: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 12,
    lineHeight: 16,
  },
  bodyTextMd: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 13.5,
    lineHeight: 18,
  },
});
