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
  '#f59e0b',
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f43f5e',
  '#eab308',
  '#6366f1',
];

export function hexToSoftBg(hex: string): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length === 6) {
    const r = Number.parseInt(cleaned.slice(0, 2), 16);
    const g = Number.parseInt(cleaned.slice(2, 4), 16);
    const b = Number.parseInt(cleaned.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, 0.14)`;
  }
  return 'rgba(148, 163, 184, 0.14)';
}

export const BUILTIN_EXPENSE_CATEGORIES: CategoryMeta[] = [
  { id: 'food', color: '#f59e0b', bgSoft: 'rgba(245, 158, 11, 0.14)', Icon: CategoryFoodIcon },
  { id: 'groceries', color: '#10b981', bgSoft: 'rgba(16, 185, 129, 0.14)', Icon: CategoryGroceriesIcon },
  { id: 'transport', color: '#3b82f6', bgSoft: 'rgba(59, 130, 246, 0.14)', Icon: CategoryTransportIcon },
  { id: 'accommodation', color: '#8b5cf6', bgSoft: 'rgba(139, 92, 246, 0.14)', Icon: CategoryAccommodationIcon },
  { id: 'utilities', color: '#eab308', bgSoft: 'rgba(234, 179, 8, 0.14)', Icon: CategoryUtilitiesIcon },
  { id: 'entertainment', color: '#ec4899', bgSoft: 'rgba(236, 72, 153, 0.14)', Icon: CategoryEntertainmentIcon },
  { id: 'shopping', color: '#06b6d4', bgSoft: 'rgba(6, 182, 212, 0.14)', Icon: CategoryShoppingIcon },
  { id: 'health', color: '#f43f5e', bgSoft: 'rgba(244, 63, 94, 0.14)', Icon: CategoryHealthIcon },
  { id: 'travel', color: '#6366f1', bgSoft: 'rgba(99, 102, 241, 0.14)', Icon: CategoryTravelIcon },
  { id: 'education', color: '#14b8a6', bgSoft: 'rgba(20, 184, 166, 0.14)', Icon: CategoryEducationIcon },
  { id: 'gifts', color: '#d946ef', bgSoft: 'rgba(217, 70, 239, 0.14)', Icon: CategoryGiftsIcon },
  { id: 'other', color: '#64748b', bgSoft: 'rgba(100, 116, 139, 0.15)', Icon: CategoryOtherIcon },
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
