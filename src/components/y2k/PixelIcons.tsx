import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import type { PixelCategoryIconKey } from '@/constants/categories';
import { Y2KColors, Y2KFonts } from '@/constants/theme';
import type { SupportedFileType } from '@/types';

export interface PixelIconProps {
  size?: number;
  color?: string;
  accentColor?: string;
}

/**
 * 1. TAB NAVIGATION PIXEL ICONS (16x16 pixel grid)
 */

/** Home / My Computer CRT Monitor */
export function TabHomePixelIcon({
  size = 22,
  color = Y2KColors.ink,
  accentColor = Y2KColors.periwinkle,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Rect x="2" y="2" width="12" height="9" fill={color} />
      <Rect x="3" y="3" width="10" height="7" fill={accentColor} />
      <Rect x="4" y="4" width="3" height="2" fill="#FFFFFF" />
      <Rect x="6" y="11" width="4" height="2" fill={color} />
      <Rect x="3" y="13" width="10" height="2" fill={color} />
      <Rect x="4" y="13" width="8" height="1" fill="#C8CEE4" />
    </Svg>
  );
}

/** Vault / Folder */
export function TabVaultPixelIcon({
  size = 22,
  color = Y2KColors.ink,
  accentColor = Y2KColors.butter,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path d="M1 3H7V5H15V14H1V3Z" fill={color} />
      <Rect x="2" y="4" width="4" height="2" fill={accentColor} />
      <Rect x="2" y="6" width="12" height="7" fill={accentColor} />
      <Rect x="2" y="6" width="12" height="1" fill="#FFFFFF" />
    </Svg>
  );
}

/** Scan / Camera */
export function TabScanPixelIcon({
  size = 22,
  color = Y2KColors.ink,
  accentColor = Y2KColors.mint,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path d="M5 2H11V4H15V14H1V4H5V2Z" fill={color} />
      <Rect x="6" y="3" width="4" height="1" fill="#E3E7F4" />
      <Rect x="2" y="5" width="12" height="8" fill="#E3E7F4" />
      <Rect x="5" y="6" width="6" height="6" fill={color} />
      <Rect x="6" y="7" width="4" height="4" fill={accentColor} />
      <Rect x="6" y="7" width="1" height="1" fill="#FFFFFF" />
      <Rect x="12" y="6" width="1" height="1" fill={Y2KColors.coral} />
    </Svg>
  );
}

/** Alerts / Bell */
export function TabAlertsPixelIcon({
  size = 22,
  color = Y2KColors.ink,
  accentColor = Y2KColors.butter,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Rect x="7" y="1" width="2" height="2" fill={color} />
      <Path d="M4 3H12V5H13V10H14V12H2V10H3V5H4V3Z" fill={color} />
      <Path d="M5 4H11V6H12V10H13V11H3V10H4V6H5V4Z" fill={accentColor} />
      <Rect x="5" y="4" width="2" height="4" fill="#FFFFFF" />
      <Rect x="6" y="13" width="4" height="2" fill={color} />
    </Svg>
  );
}

/** Settings / Gear */
export function TabSettingsPixelIcon({
  size = 22,
  color = Y2KColors.ink,
  accentColor = Y2KColors.lilac,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Rect x="6" y="1" width="4" height="2" fill={color} />
      <Rect x="6" y="13" width="4" height="2" fill={color} />
      <Rect x="1" y="6" width="2" height="4" fill={color} />
      <Rect x="13" y="6" width="2" height="4" fill={color} />
      <Rect x="3" y="3" width="10" height="10" fill={color} />
      <Rect x="4" y="4" width="8" height="8" fill={accentColor} />
      <Rect x="6" y="6" width="4" height="4" fill={color} />
      <Rect x="7" y="7" width="2" height="2" fill="#FFFFFF" />
    </Svg>
  );
}

/**
 * 2. 8 BUILT-IN CATEGORY + CUSTOM FOLDER PIXEL ICONS
 */

/** Identity / ID Card */
export function IdentityPixelIcon({
  size = 20,
  color = Y2KColors.ink,
  accentColor = Y2KColors.periwinkle,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Rect x="1" y="3" width="14" height="10" fill={color} />
      <Rect x="2" y="4" width="12" height="8" fill="#FFFFFF" />
      <Rect x="2" y="4" width="12" height="2" fill={accentColor} />
      <Rect x="3" y="7" width="3" height="2" fill={accentColor} />
      <Rect x="3" y="9" width="3" height="2" fill={color} />
      <Rect x="8" y="7" width="5" height="1" fill={color} />
      <Rect x="8" y="9" width="4" height="1" fill="#6D738C" />
    </Svg>
  );
}

/** Education / Graduation Cap */
export function EducationPixelIcon({
  size = 20,
  color = Y2KColors.ink,
  accentColor = Y2KColors.lilac,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path d="M6 2H10V3H13V4H15V6H13V7H12V12H4V7H3V6H1V4H3V3H6V2Z" fill={color} />
      <Path d="M6 3H10V4H13V5H10V6H6V5H3V4H6V3Z" fill={accentColor} />
      <Rect x="5" y="8" width="6" height="3" fill={accentColor} />
      <Rect x="14" y="6" width="1" height="5" fill={Y2KColors.butter} />
      <Rect x="13" y="11" width="2" height="2" fill={Y2KColors.butter} />
    </Svg>
  );
}

/** Finance / Receipt-Coin */
export function FinancePixelIcon({
  size = 20,
  color = Y2KColors.ink,
  accentColor = Y2KColors.mint,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Rect x="2" y="2" width="10" height="12" fill={color} />
      <Rect x="3" y="3" width="8" height="10" fill="#FFFFFF" />
      <Rect x="4" y="5" width="5" height="1" fill={color} />
      <Rect x="4" y="7" width="4" height="1" fill="#6D738C" />
      <Rect x="4" y="9" width="3" height="1" fill="#6D738C" />
      <Rect x="8" y="7" width="7" height="7" fill={color} />
      <Rect x="9" y="8" width="5" height="5" fill={accentColor} />
      <Rect x="11" y="9" width="1" height="3" fill={color} />
    </Svg>
  );
}

/** Vehicle / Car */
export function VehiclePixelIcon({
  size = 20,
  color = Y2KColors.ink,
  accentColor = Y2KColors.butter,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path d="M4 4H12V7H15V12H13V14H11V12H5V14H3V12H1V7H4V4Z" fill={color} />
      <Rect x="5" y="5" width="6" height="2" fill="#FFFFFF" />
      <Rect x="2" y="8" width="12" height="3" fill={accentColor} />
      <Rect x="2" y="9" width="2" height="1" fill="#FFFFFF" />
      <Rect x="12" y="9" width="2" height="1" fill={Y2KColors.coral} />
    </Svg>
  );
}

/** Health / Cross */
export function HealthPixelIcon({
  size = 20,
  color = Y2KColors.ink,
  accentColor = Y2KColors.coral,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Rect x="2" y="2" width="12" height="12" fill={color} />
      <Rect x="3" y="3" width="10" height="10" fill="#FFFFFF" />
      <Rect x="7" y="4" width="2" height="8" fill={accentColor} />
      <Rect x="4" y="7" width="8" height="2" fill={accentColor} />
    </Svg>
  );
}

/** Property / House */
export function PropertyPixelIcon({
  size = 20,
  color = Y2KColors.ink,
  accentColor = Y2KColors.sky,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path d="M7 2H9V3H11V5H13V7H14V14H2V7H3V5H5V3H7V2Z" fill={color} />
      <Path d="M7 3H9V5H11V7H5V5H7V3Z" fill={Y2KColors.coral} />
      <Rect x="3" y="7" width="10" height="6" fill={accentColor} />
      <Rect x="7" y="9" width="3" height="4" fill="#FFFFFF" />
      <Rect x="4" y="9" width="2" height="2" fill="#FFFFFF" />
    </Svg>
  );
}

/** Work / Briefcase */
export function WorkPixelIcon({
  size = 20,
  color = Y2KColors.ink,
  accentColor = Y2KColors.peach,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path d="M5 2H11V5H15V14H1V5H5V2Z" fill={color} />
      <Rect x="6" y="3" width="4" height="2" fill="#ECEEF5" />
      <Rect x="2" y="6" width="12" height="7" fill={accentColor} />
      <Rect x="2" y="8" width="12" height="1" fill={color} />
      <Rect x="7" y="7" width="2" height="3" fill={Y2KColors.butter} />
    </Svg>
  );
}

/** Others / 8-bit Star */
export function OthersPixelIcon({
  size = 20,
  color = Y2KColors.ink,
  accentColor = Y2KColors.butter,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path
        d="M7 1H9V5H14V7H11V10H12V14H9V12H7V14H4V10H5V7H2V5H7V1Z"
        fill={color}
      />
      <Path
        d="M7 2H9V6H13V7H10V10H11V13H9V11H7V13H5V10H6V7H3V6H7V2Z"
        fill={accentColor}
      />
    </Svg>
  );
}

/** Custom Folder Pixel Icon */
export function CustomFolderPixelIcon({
  size = 20,
  color = Y2KColors.ink,
  accentColor = Y2KColors.periwinkle,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path d="M1 3H6V5H15V14H1V3Z" fill={color} />
      <Rect x="2" y="4" width="3" height="2" fill={accentColor} />
      <Rect x="2" y="6" width="12" height="7" fill={accentColor} />
      <Rect x="4" y="8" width="6" height="2" fill="#FFFFFF" />
    </Svg>
  );
}

/**
 * Dispatcher mapping category icon strings (including legacy Phase 1 icon names)
 * to crisp Y2K pixel icons.
 */
export function CategoryPixelIcon({
  icon,
  size = 20,
  accentColor,
}: {
  icon: string | PixelCategoryIconKey;
  size?: number;
  accentColor?: string;
}) {
  const normalized = icon.toLowerCase();
  switch (normalized) {
    case 'identity':
    case 'idcard':
      return <IdentityPixelIcon size={size} accentColor={accentColor} />;
    case 'education':
    case 'graduationcap':
      return <EducationPixelIcon size={size} accentColor={accentColor} />;
    case 'finance':
    case 'wallet':
      return <FinancePixelIcon size={size} accentColor={accentColor} />;
    case 'vehicle':
    case 'car':
      return <VehiclePixelIcon size={size} accentColor={accentColor} />;
    case 'health':
    case 'heartpulse':
      return <HealthPixelIcon size={size} accentColor={accentColor} />;
    case 'property':
    case 'house':
    case 'home':
      return <PropertyPixelIcon size={size} accentColor={accentColor} />;
    case 'work':
    case 'briefcase':
      return <WorkPixelIcon size={size} accentColor={accentColor} />;
    case 'others':
    case 'star':
      return <OthersPixelIcon size={size} accentColor={accentColor} />;
    case 'folder':
    default:
      return <CustomFolderPixelIcon size={size} accentColor={accentColor} />;
  }
}

/**
 * 3. ORNAMENTS & UI PIXEL BADGES
 */

/** 4-Point Y2K Sparkle Star */
export function SparklePixelIcon({
  size = 16,
  color = Y2KColors.butter,
  accentColor = Y2KColors.ink,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path
        d="M7 1H9V5H11V7H15V9H11V11H9V15H7V11H5V9H1V7H5V5H7V1Z"
        fill={accentColor}
      />
      <Path
        d="M7 2H9V6H10V7H14V9H10V10H9V14H7V10H6V9H2V7H6V6H7V2Z"
        fill={color}
      />
    </Svg>
  );
}

/** Warning Hazard Triangle */
export function WarningTrianglePixelIcon({
  size = 24,
  color = Y2KColors.ink,
  accentColor = Y2KColors.butter,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path
        d="M7 1H9V3H10V5H11V7H12V9H13V11H14V13H15V15H1V13H2V11H3V9H4V7H5V5H6V3H7V1Z"
        fill={color}
      />
      <Path
        d="M7 3H9V5H10V7H11V9H12V11H13V14H3V11H4V9H5V7H6V5H7V3Z"
        fill={accentColor}
      />
      <Rect x="7" y="6" width="2" height="4" fill={color} />
      <Rect x="7" y="11" width="2" height="2" fill={color} />
    </Svg>
  );
}

/** Pixel Padlock */
export function PixelLockIcon({
  size = 20,
  color = Y2KColors.ink,
  accentColor = Y2KColors.butter,
  unlocked = false,
}: PixelIconProps & { unlocked?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      {unlocked ? (
        <Path d="M5 2H11V4H9V3H7V7H5V2Z" fill={color} />
      ) : (
        <Path d="M5 2H11V7H9V4H7V7H5V2Z" fill={color} />
      )}
      <Rect x="3" y="7" width="10" height="8" fill={color} />
      <Rect x="4" y="8" width="8" height="6" fill={accentColor} />
      <Rect x="7" y="10" width="2" height="3" fill={color} />
    </Svg>
  );
}

/** Stepped 8-bit Checkmark */
export function PixelCheckmarkIcon({
  size = 16,
  color = Y2KColors.ink,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Rect x="2" y="8" width="2" height="2" fill={color} />
      <Rect x="4" y="10" width="2" height="2" fill={color} />
      <Rect x="6" y="12" width="2" height="2" fill={color} />
      <Rect x="8" y="10" width="2" height="2" fill={color} />
      <Rect x="10" y="8" width="2" height="2" fill={color} />
      <Rect x="12" y="6" width="2" height="2" fill={color} />
      <Rect x="14" y="4" width="2" height="2" fill={color} />
    </Svg>
  );
}

/** Pixel Star Favorite */
export function StarFavoriteIcon({
  size = 18,
  filled = false,
}: {
  size?: number;
  filled?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path
        d="M7 1H9V5H14V7H11V10H12V14H9V12H7V14H4V10H5V7H2V5H7V1Z"
        fill={Y2KColors.ink}
      />
      <Path
        d="M7 2H9V6H13V7H10V10H11V13H9V11H7V13H5V10H6V7H3V6H7V2Z"
        fill={filled ? Y2KColors.butter : '#FFFFFF'}
      />
    </Svg>
  );
}

/** Pixel Search Magnifier */
export function PixelSearchIcon({
  size = 18,
  color = Y2KColors.ink,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Rect x="3" y="2" width="7" height="2" fill={color} />
      <Rect x="2" y="4" width="2" height="5" fill={color} />
      <Rect x="9" y="4" width="2" height="5" fill={color} />
      <Rect x="3" y="9" width="7" height="2" fill={color} />
      <Rect x="10" y="10" width="2" height="2" fill={color} />
      <Rect x="12" y="12" width="2" height="2" fill={color} />
    </Svg>
  );
}

/** Pixel Fullscreen Expand Arrows */
export function PixelExpandIcon({
  size = 16,
  color = Y2KColors.ink,
}: PixelIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      {/* Top-right arrow */}
      <Rect x="9" y="2" width="5" height="2" fill={color} />
      <Rect x="12" y="4" width="2" height="3" fill={color} />
      <Rect x="10" y="4" width="2" height="2" fill={color} />
      <Rect x="8" y="6" width="2" height="2" fill={color} />
      {/* Bottom-left arrow */}
      <Rect x="2" y="12" width="5" height="2" fill={color} />
      <Rect x="2" y="9" width="2" height="3" fill={color} />
      <Rect x="4" y="10" width="2" height="2" fill={color} />
      <Rect x="6" y="8" width="2" height="2" fill={color} />
    </Svg>
  );
}

/** Pixel File Type Badge (`PDF` / `IMG`) */
export function FileTypePixelBadge({
  fileType,
}: {
  fileType: SupportedFileType;
}) {
  const isPdf = fileType === 'pdf';
  const label = isPdf ? 'PDF' : 'IMG';
  const bgColor = isPdf ? Y2KColors.coral : Y2KColors.periwinkle;

  return (
    <View style={[styles.fileBadge, { backgroundColor: bgColor }]}>
      <Text style={styles.fileBadgeText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fileBadge: {
    borderWidth: 2,
    borderColor: Y2KColors.ink,
    paddingHorizontal: 6,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  fileBadgeText: {
    fontFamily: Y2KFonts.pixel,
    fontSize: 8,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
});
