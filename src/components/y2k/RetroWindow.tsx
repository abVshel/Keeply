import React, { type PropsWithChildren, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Y2KColors, Y2KFonts, Y2KMetrics } from '@/constants/theme';

export interface RetroWindowProps extends PropsWithChildren {
  title: string;
  titleColor?: string;
  titleTextColor?: string;
  icon?: ReactNode;
  rightAccessory?: ReactNode;
  onClose?: () => void;
  showControls?: boolean;
  bodyColor?: string;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  shadowOffset?: number;
}

/**
 * Classic Y2K Desktop OS Window container featuring a 2px ink border, inner highlight bevel,
 * colored pixel-font title bar, decorative `[_] [□] [×]` controls, and a crisp zero-blur
 * `(3px, 3px)` physical drop shadow layer for 100% fidelity on Android.
 */
export function RetroWindow({
  title,
  titleColor = Y2KColors.periwinkle,
  titleTextColor = Y2KColors.ink,
  icon,
  rightAccessory,
  onClose,
  showControls = true,
  bodyColor = Y2KColors.surface,
  contentStyle,
  style,
  shadowOffset = Y2KMetrics.shadowOffset,
  children,
}: RetroWindowProps) {
  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingRight: shadowOffset,
          paddingBottom: shadowOffset,
        },
        style,
      ]}>
      <View
        pointerEvents="none"
        style={[
          styles.hardShadow,
          {
            top: shadowOffset,
            left: shadowOffset,
            right: 0,
            bottom: 0,
          },
        ]}
      />

      <View style={[styles.frame, { backgroundColor: bodyColor }]}>
        <View style={[styles.titleBar, { backgroundColor: titleColor }]}>
          <View style={styles.titleBevelHighlight} pointerEvents="none" />
          <View style={styles.titleLeft}>
            {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
            <Text
              numberOfLines={1}
              style={[styles.titleText, { color: titleTextColor }]}>
              {title}
            </Text>
          </View>

          <View style={styles.titleRight}>
            {rightAccessory}
            {showControls ? (
              <View style={styles.controlsRow}>
                <View style={styles.controlBtn}>
                  <Text style={styles.controlGlyph}>_</Text>
                </View>
                <View style={styles.controlBtn}>
                  <View style={styles.maximizeBox} />
                </View>
                {onClose ? (
                  <Pressable
                    onPress={onClose}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Close window"
                    style={({ pressed }) => [
                      styles.controlBtn,
                      styles.closeBtn,
                      pressed && styles.closeBtnPressed,
                    ]}>
                    <Text style={styles.controlGlyph}>×</Text>
                  </Pressable>
                ) : (
                  <View style={[styles.controlBtn, styles.closeBtn]}>
                    <Text style={styles.controlGlyph}>×</Text>
                  </View>
                )}
              </View>
            ) : null}
          </View>
        </View>

        <View style={[styles.body, contentStyle]}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
  hardShadow: {
    position: 'absolute',
    backgroundColor: Y2KColors.ink,
  },
  frame: {
    borderWidth: Y2KMetrics.borderWidth,
    borderColor: Y2KColors.ink,
    overflow: 'hidden',
  },
  titleBar: {
    minHeight: 36,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: Y2KMetrics.borderWidth,
    borderBottomColor: Y2KColors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    position: 'relative',
  },
  titleBevelHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
  },
  titleLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    flex: 1,
    fontFamily: Y2KFonts.pixel,
    fontSize: 9.5,
    lineHeight: 14,
    letterSpacing: 0.4,
  },
  titleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  controlBtn: {
    width: 19,
    height: 19,
    backgroundColor: Y2KColors.chrome,
    borderWidth: 1.5,
    borderColor: Y2KColors.ink,
    borderTopColor: Y2KColors.bevelLight,
    borderLeftColor: Y2KColors.bevelLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    backgroundColor: Y2KColors.coral,
  },
  closeBtnPressed: {
    transform: [{ translateX: 1 }, { translateY: 1 }],
  },
  controlGlyph: {
    fontFamily: Y2KFonts.bodyBold,
    fontSize: 11,
    lineHeight: 13,
    color: Y2KColors.ink,
    marginTop: -1,
  },
  maximizeBox: {
    width: 8,
    height: 7,
    borderWidth: 1.5,
    borderTopWidth: 2.5,
    borderColor: Y2KColors.ink,
  },
  body: {
    padding: 12,
  },
});
