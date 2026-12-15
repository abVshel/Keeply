import { Y2KColors } from './theme';

export type PixelCategoryIconKey =
  | 'identity'
  | 'education'
  | 'finance'
  | 'vehicle'
  | 'health'
  | 'property'
  | 'work'
  | 'others'
  | 'folder';

export interface DefaultCategorySeed {
  id: string;
  name: string;
  icon: PixelCategoryIconKey;
  color: string;
  is_default: 1;
}

/**
 * 8 built-in Keeply categories mapped to custom Y2K pixel-art icons (`PixelIcons.tsx`)
 * and pastel Y2K title-bar accent colors.
 */
export const DEFAULT_CATEGORIES: readonly DefaultCategorySeed[] = [
  {
    id: 'cat_identity',
    name: 'Identity',
    icon: 'identity',
    color: Y2KColors.periwinkle,
    is_default: 1,
  },
  {
    id: 'cat_education',
    name: 'Education',
    icon: 'education',
    color: Y2KColors.lilac,
    is_default: 1,
  },
  {
    id: 'cat_finance',
    name: 'Finance',
    icon: 'finance',
    color: Y2KColors.mint,
    is_default: 1,
  },
  {
    id: 'cat_vehicle',
    name: 'Vehicle',
    icon: 'vehicle',
    color: Y2KColors.butter,
    is_default: 1,
  },
  {
    id: 'cat_health',
    name: 'Health',
    icon: 'health',
    color: Y2KColors.coral,
    is_default: 1,
  },
  {
    id: 'cat_property',
    name: 'Property',
    icon: 'property',
    color: Y2KColors.sky,
    is_default: 1,
  },
  {
    id: 'cat_work',
    name: 'Work',
    icon: 'work',
    color: Y2KColors.peach,
    is_default: 1,
  },
  {
    id: 'cat_others',
    name: 'Others',
    icon: 'others',
    color: Y2KColors.surfaceAlt,
    is_default: 1,
  },
] as const;

export const CATEGORY_COLOR_PALETTE: readonly string[] = [
  Y2KColors.periwinkle,
  Y2KColors.lilac,
  Y2KColors.mint,
  Y2KColors.butter,
  Y2KColors.coral,
  Y2KColors.sky,
  Y2KColors.peach,
  Y2KColors.surfaceAlt,
] as const;

export const CATEGORY_ICON_OPTIONS: readonly PixelCategoryIconKey[] = [
  'folder',
  'identity',
  'education',
  'finance',
  'vehicle',
  'health',
  'property',
  'work',
  'others',
] as const;
