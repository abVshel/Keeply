import { Platform } from 'react-native';

import type { DocumentStatus } from '@/types';

/**
 * Y2K Retro Desktop OS Palette
 * High-readability crisp surfaces paired with classic desktop chrome, 2px ink borders,
 * bevel highlights, and zero-blur (3px, 3px) hard drop shadows.
 */
export const Y2KColors = {
  desktopBg: '#ECEEF5',
  desktopGrid: '#D7DCEB',
  surface: '#FFFFFF',
  surfaceAlt: '#DDE2F5',
  chrome: '#E3E7F4',
  chromeDark: '#9CA4C4',
  bevelLight: '#FFFFFF',
  bevelDark: '#7E86A8',

  ink: '#18181B',
  textPrimary: '#18181B',
  textSecondary: '#3F4459',
  textMuted: '#6D738C',
  textOnDark: '#FFFFFF',

  periwinkle: '#7B8CDE',
  lilac: '#B8A4E8',
  mint: '#7ED9A6',
  butter: '#F7DF7C',
  coral: '#F27D7D',
  sky: '#7CC6F2',
  peach: '#F5B07E',

  overlay: 'rgba(24, 24, 27, 0.58)',
} as const;

export const Y2KFonts = {
  pixel: 'PressStart2P_400Regular',
  body: 'PlusJakartaSans_400Regular',
  bodySemiBold: 'PlusJakartaSans_600SemiBold',
  bodyBold: 'PlusJakartaSans_700Bold',
} as const;

export const Y2KMetrics = {
  borderWidth: 2,
  shadowOffset: 3,
  taskbarHeight: 74,
} as const;

export const Colors = {
  light: {
    text: Y2KColors.textPrimary,
    textSecondary: Y2KColors.textSecondary,
    textMuted: Y2KColors.textMuted,
    background: Y2KColors.desktopBg,
    backgroundElement: Y2KColors.surfaceAlt,
    backgroundSelected: Y2KColors.chrome,
    surface: Y2KColors.surface,
    border: Y2KColors.ink,
    primary: Y2KColors.periwinkle,
    primaryMuted: Y2KColors.surfaceAlt,
    primaryText: Y2KColors.ink,
    success: Y2KColors.mint,
    successMuted: '#DCF7E8',
    warning: Y2KColors.butter,
    warningMuted: '#FDF6D4',
    danger: Y2KColors.coral,
    dangerMuted: '#FCE1E1',
  },
  dark: {
    text: Y2KColors.textPrimary,
    textSecondary: Y2KColors.textSecondary,
    textMuted: Y2KColors.textMuted,
    background: Y2KColors.desktopBg,
    backgroundElement: Y2KColors.surfaceAlt,
    backgroundSelected: Y2KColors.chrome,
    surface: Y2KColors.surface,
    border: Y2KColors.ink,
    primary: Y2KColors.periwinkle,
    primaryMuted: Y2KColors.surfaceAlt,
    primaryText: Y2KColors.ink,
    success: Y2KColors.mint,
    successMuted: '#DCF7E8',
    warning: Y2KColors.butter,
    warningMuted: '#FDF6D4',
    danger: Y2KColors.coral,
    dangerMuted: '#FCE1E1',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const StatusColors: Record<
  DocumentStatus,
  { fill: string; text: string; border: string; badgeLabel: string }
> = {
  active: {
    fill: Y2KColors.mint,
    text: Y2KColors.ink,
    border: Y2KColors.ink,
    badgeLabel: 'ACTIVE',
  },
  expiring_soon: {
    fill: Y2KColors.butter,
    text: Y2KColors.ink,
    border: Y2KColors.ink,
    badgeLabel: 'EXPIRING',
  },
  expired: {
    fill: Y2KColors.coral,
    text: Y2KColors.ink,
    border: Y2KColors.ink,
    badgeLabel: 'EXPIRED',
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: Y2KFonts.body,
    serif: 'ui-serif',
    rounded: Y2KFonts.bodySemiBold,
    mono: Y2KFonts.pixel,
  },
  default: {
    sans: Y2KFonts.body,
    serif: 'serif',
    rounded: Y2KFonts.bodySemiBold,
    mono: Y2KFonts.pixel,
  },
  web: {
    sans: `${Y2KFonts.body}, system-ui, sans-serif`,
    serif: 'Georgia, serif',
    rounded: `${Y2KFonts.bodySemiBold}, sans-serif`,
    mono: `${Y2KFonts.pixel}, monospace`,
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 14,
  four: 20,
  five: 28,
  six: 48,
} as const;

export const BorderRadius = {
  none: 0,
  sm: 2,
  md: 4,
  lg: 6,
  xl: 8,
  full: 9999,
} as const;

export const BottomTabInset = Y2KMetrics.taskbarHeight;
export const MaxContentWidth = 840;
