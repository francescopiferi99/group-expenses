import React from 'react';
import type { BuiltInCategoryId, ExpenseCategoryId } from '../types/models';
import {
  CategoryAccommodationIcon,
  CategoryCoffeeIcon,
  CategoryEducationIcon,
  CategoryEntertainmentIcon,
  CategoryFoodIcon,
  CategoryGiftsIcon,
  CategoryGroceriesIcon,
  CategoryHealthIcon,
  CategoryMusicIcon,
  CategoryOtherIcon,
  CategoryPetsIcon,
  CategoryShoppingIcon,
  CategorySportIcon,
  CategoryTagIcon,
  CategoryTransportIcon,
  CategoryTravelIcon,
  CategoryUtilitiesIcon,
  CategoryWorkIcon,
  type IconProps,
} from './Icons';

export interface CategoryMeta {
  id: ExpenseCategoryId;
  color: string;
  bgSoft: string;
  Icon: React.FC<IconProps>;
  isCustom?: boolean;
  customLabel?: string;
}

export interface CustomCategoryDefinition {
  id: string;
  label: string;
  iconKey: string;
  color: string;
  keywords: string[];
}

const CUSTOM_CATEGORIES_KEY = 'equisplit_custom_categories_v1';
export const CATEGORIES_UPDATED_EVENT = 'equisplit-categories-updated';

export const SELECTABLE_CATEGORY_ICONS: Record<string, React.FC<IconProps>> = {
  tag: CategoryTagIcon,
  pets: CategoryPetsIcon,
  sport: CategorySportIcon,
  coffee: CategoryCoffeeIcon,
  work: CategoryWorkIcon,
  music: CategoryMusicIcon,
  food: CategoryFoodIcon,
  groceries: CategoryGroceriesIcon,
  transport: CategoryTransportIcon,
  accommodation: CategoryAccommodationIcon,
  utilities: CategoryUtilitiesIcon,
  entertainment: CategoryEntertainmentIcon,
  shopping: CategoryShoppingIcon,
  health: CategoryHealthIcon,
  travel: CategoryTravelIcon,
  education: CategoryEducationIcon,
  gifts: CategoryGiftsIcon,
  other: CategoryOtherIcon,
};

export const SELECTABLE_CATEGORY_COLORS = [
  '#b45309',
  '#2f6f4e',
  '#3b5998',
  '#5b4b8a',
  '#9d446e',
  '#386b7a',
  '#a33b3b',
  '#8c6239',
  '#475569',
];

export function hexToSoftBg(hex: string): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length === 6) {
    const r = Number.parseInt(cleaned.slice(0, 2), 16);
    const g = Number.parseInt(cleaned.slice(2, 4), 16);
    const b = Number.parseInt(cleaned.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, 0.10)`;
  }
  return 'rgba(100, 100, 94, 0.10)';
}

export const BUILTIN_EXPENSE_CATEGORIES: CategoryMeta[] = [
  { id: 'food', color: '#b45309', bgSoft: 'rgba(180, 83, 9, 0.09)', Icon: CategoryFoodIcon },
  { id: 'groceries', color: '#2f6f4e', bgSoft: 'rgba(47, 111, 78, 0.09)', Icon: CategoryGroceriesIcon },
  { id: 'transport', color: '#3b5998', bgSoft: 'rgba(59, 89, 152, 0.09)', Icon: CategoryTransportIcon },
  { id: 'accommodation', color: '#5b4b8a', bgSoft: 'rgba(91, 75, 138, 0.09)', Icon: CategoryAccommodationIcon },
  { id: 'utilities', color: '#8c6239', bgSoft: 'rgba(140, 98, 57, 0.09)', Icon: CategoryUtilitiesIcon },
  { id: 'entertainment', color: '#9d446e', bgSoft: 'rgba(157, 68, 110, 0.09)', Icon: CategoryEntertainmentIcon },
  { id: 'shopping', color: '#386b7a', bgSoft: 'rgba(56, 107, 122, 0.09)', Icon: CategoryShoppingIcon },
  { id: 'health', color: '#a33b3b', bgSoft: 'rgba(163, 59, 59, 0.09)', Icon: CategoryHealthIcon },
  { id: 'travel', color: '#475569', bgSoft: 'rgba(71, 85, 105, 0.09)', Icon: CategoryTravelIcon },
  { id: 'education', color: '#3d6b5e', bgSoft: 'rgba(61, 107, 94, 0.09)', Icon: CategoryEducationIcon },
  { id: 'gifts', color: '#8b4c70', bgSoft: 'rgba(139, 76, 112, 0.09)', Icon: CategoryGiftsIcon },
  { id: 'other', color: '#64645e', bgSoft: 'rgba(100, 100, 94, 0.09)', Icon: CategoryOtherIcon },
];

export const EXPENSE_CATEGORIES = BUILTIN_EXPENSE_CATEGORIES;

export function readCustomCategories(): CustomCategoryDefinition[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CATEGORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomCategoryDefinition[]) : [];
  } catch {
    return [];
  }
}

export function writeCustomCategories(list: CustomCategoryDefinition[]): void {
  try {
    localStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(CATEGORIES_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function getAllCategories(): CategoryMeta[] {
  const custom = readCustomCategories().map<CategoryMeta>((c) => ({
    id: c.id,
    color: c.color,
    bgSoft: hexToSoftBg(c.color),
    Icon: SELECTABLE_CATEGORY_ICONS[c.iconKey] ?? CategoryTagIcon,
    isCustom: true,
    customLabel: c.label,
  }));

  // Place custom categories right before 'other'
  const withoutOther = BUILTIN_EXPENSE_CATEGORIES.filter((c) => c.id !== 'other');
  const other = BUILTIN_EXPENSE_CATEGORIES[BUILTIN_EXPENSE_CATEGORIES.length - 1];
  return [...withoutOther, ...custom, other];
}

export function getCategoryMeta(id: string): CategoryMeta {
  const builtIn = BUILTIN_EXPENSE_CATEGORIES.find((cat) => cat.id === id);
  if (builtIn) return builtIn;

  const custom = readCustomCategories().find((c) => c.id === id);
  if (custom) {
    return {
      id: custom.id,
      color: custom.color,
      bgSoft: hexToSoftBg(custom.color),
      Icon: SELECTABLE_CATEGORY_ICONS[custom.iconKey] ?? CategoryTagIcon,
      isCustom: true,
      customLabel: custom.label,
    };
  }

  return BUILTIN_EXPENSE_CATEGORIES[BUILTIN_EXPENSE_CATEGORIES.length - 1];
}

export function getCategoryLabel(
  id: string,
  builtInLabels: Record<BuiltInCategoryId, string>
): string {
  if (id in builtInLabels) {
    return builtInLabels[id as BuiltInCategoryId];
  }
  const custom = readCustomCategories().find((c) => c.id === id);
  if (custom) return custom.label;
  return builtInLabels.other;
}
