import React, { type PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

import { Y2KColors } from '@/constants/theme';

interface DesktopBackgroundProps extends PropsWithChildren {
  style?: StyleProp<ViewStyle>;
  gridSize?: number;
}

/**
 * Y2K Retro Desktop wallpaper using lightweight SVG `<Pattern>` tiling
 * (lavender-silver `#ECEEF5` base with subtle pixel grid + intersection dot-matrix).
 */
export function DesktopBackground({
  children,
  style,
  gridSize = 22,
}: DesktopBackgroundProps) {
  return (
    <View style={[styles.container, style]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <Pattern
              id="y2kDesktopGrid"
              width={gridSize}
              height={gridSize}
              patternUnits="userSpaceOnUse">
              <Path
                d={`M ${gridSize} 0 L 0 0 0 ${gridSize}`}
                fill="none"
                stroke={Y2KColors.desktopGrid}
                strokeWidth={1}
              />
              <Circle cx={1} cy={1} r={1} fill="#C6CDE2" />
            </Pattern>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={Y2KColors.desktopBg} />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#y2kDesktopGrid)" />
        </Svg>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Y2KColors.desktopBg,
  },
});
