import React, { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import {
  BUILTIN_EXPENSE_CATEGORIES,
  getCategoryLabel,
  hexToSoftBg,
  readCustomCategories,
  SELECTABLE_CATEGORY_COLORS,
  SELECTABLE_CATEGORY_ICONS,
  writeCustomCategories,
  type CustomCategoryDefinition,
} from '../../icons/categories';
import { CloseIcon, PlusIcon, TrashIcon } from '../../icons/Icons';
import type { BuiltInCategoryId } from '../../types/models';
import {
  getEffectiveBuiltInKeywords,
  resetBuiltInKeywordOverride,
  saveBuiltInKeywordOverride,
} from '../../utils/categoryClassifier';
import { ModalSheet } from '../common/ModalSheet';

interface CategoryRulesModalProps {
  open: boolean;
  onClose: () => void;
}

const ICON_CHOICE_KEYS = [
  'tag',
  'pets',
  'sport',
  'coffee',
  'work',
  'music',
  'food',
  'groceries',
  'transport',
  'accommodation',
  'utilities',
  'entertainment',
  'shopping',
  'health',
  'travel',
  'education',
  'gifts',
];

export const CategoryRulesModal: React.FC<CategoryRulesModalProps> = ({ open, onClose }) => {
  const { t } = useI18n();

  const [customCategories, setCustomCategories] = useState<CustomCategoryDefinition[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [newKwInput, setNewKwInput] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  // Create new category form state
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIconKey, setNewIconKey] = useState('pets');
  const [newColor, setNewColor] = useState(SELECTABLE_CATEGORY_COLORS[1]);
  const [newKeywordsRaw, setNewKeywordsRaw] = useState('');

  useEffect(() => {
    if (!open) return;
    setCustomCategories(readCustomCategories());
    setCreatingNew(false);
    setExpandedId(null);
    setNewKwInput('');
  }, [open, refreshTick]);

  const handleCreateCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const id = `custom_${Date.now().toString(36)}`;
    const keywords = newKeywordsRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const nextList: CustomCategoryDefinition[] = [
      ...customCategories,
      {
        id,
        label: newName.trim(),
        iconKey: newIconKey,
        color: newColor,
        keywords: Array.from(new Set(keywords)),
      },
    ];

    writeCustomCategories(nextList);
    setCustomCategories(nextList);
    setNewName('');
    setNewKeywordsRaw('');
    setCreatingNew(false);
    setExpandedId(id);
  };

  const handleDeleteCustomCategory = (id: string) => {
    const nextList = customCategories.filter((c) => c.id !== id);
    writeCustomCategories(nextList);
    setCustomCategories(nextList);
    if (expandedId === id) setExpandedId(null);
  };

  const handleAddKeyword = (categoryId: string, isCustom: boolean) => {
    const tokens = newKwInput
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 0) return;

    if (isCustom) {
      const nextList = customCategories.map((c) =>
        c.id === categoryId
          ? { ...c, keywords: Array.from(new Set([...c.keywords, ...tokens])) }
          : c
      );
      writeCustomCategories(nextList);
      setCustomCategories(nextList);
    } else {
      const current = getEffectiveBuiltInKeywords(categoryId as BuiltInCategoryId).keywords;
      saveBuiltInKeywordOverride(categoryId, [...current, ...tokens]);
      setRefreshTick((v) => v + 1);
    }
    setNewKwInput('');
  };

  const handleRemoveKeyword = (categoryId: string, keyword: string, isCustom: boolean) => {
    if (isCustom) {
      const nextList = customCategories.map((c) =>
        c.id === categoryId
          ? { ...c, keywords: c.keywords.filter((k) => k !== keyword) }
          : c
      );
      writeCustomCategories(nextList);
      setCustomCategories(nextList);
    } else {
      const current = getEffectiveBuiltInKeywords(categoryId as BuiltInCategoryId).keywords;
      saveBuiltInKeywordOverride(
        categoryId,
        current.filter((k) => k !== keyword)
      );
      setRefreshTick((v) => v + 1);
    }
  };

  const handleResetBuiltIn = (categoryId: string) => {
    resetBuiltInKeywordOverride(categoryId);
    setRefreshTick((v) => v + 1);
  };

  const editableBuiltIns = BUILTIN_EXPENSE_CATEGORIES.filter((c) => c.id !== 'other');

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={t.categoryRules.modalTitle}
      subtitle={t.categoryRules.modalSubtitle}
      maxWidthClass="sm:max-w-lg"
    >
      <div className="space-y-4">
        {/* Top Action: Add New Category */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setCreatingNew((prev) => !prev)}
            className={creatingNew ? 'btn-secondary h-8 text-xs' : 'btn-primary h-8 text-xs'}
          >
            {creatingNew ? (
              <span>{t.categoryRules.cancelNewBtn}</span>
            ) : (
              <>
                <PlusIcon size={14} />
                <span>{t.categoryRules.newCategoryBtn}</span>
              </>
            )}
          </button>
        </div>

        {/* New Custom Category Form */}
        {creatingNew && (
          <form
            onSubmit={handleCreateCustomCategory}
            className="card-muted p-4 space-y-3.5 border border-border"
          >
            <div>
              <label className="field-label">{t.categoryRules.nameLabel}</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t.categoryRules.namePlaceholder}
                className="input-field"
              />
            </div>

            <div>
              <label className="field-label">{t.categoryRules.iconLabel}</label>
              <div className="flex flex-wrap gap-1.5">
                {ICON_CHOICE_KEYS.map((key) => {
                  const IconComp = SELECTABLE_CATEGORY_ICONS[key];
                  const selected = newIconKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setNewIconKey(key)}
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
                        selected
                          ? 'bg-primary text-primary-fg border-primary'
                          : 'bg-surface border-border text-fg-muted hover:text-fg'
                      }`}
                    >
                      <IconComp size={15} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="field-label">{t.categoryRules.colorLabel}</label>
              <div className="flex items-center gap-2">
                {SELECTABLE_CATEGORY_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNewColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full transition-transform ${
                      newColor === hex ? 'scale-110 ring-2 ring-fg ring-offset-2 ring-offset-surface' : ''
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="field-label">{t.categoryRules.keywordsLabel}</label>
              <input
                type="text"
                value={newKeywordsRaw}
                onChange={(e) => setNewKeywordsRaw(e.target.value)}
                placeholder={t.categoryRules.keywordsPlaceholder}
                className="input-field"
              />
              <p className="text-[11px] text-fg-muted mt-1 leading-relaxed">
                {t.categoryRules.keywordsHelp}
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!newName.trim()}
                className="btn-primary h-8 text-xs"
              >
                {t.categoryRules.createCategoryBtn}
              </button>
            </div>
          </form>
        )}

        {/* Categories & Rules Accordion List */}
        <div className="card list-divide overflow-hidden">
          {[
            ...customCategories.map((c) => ({
              id: c.id,
              label: c.label,
              color: c.color,
              bgSoft: hexToSoftBg(c.color),
              Icon: SELECTABLE_CATEGORY_ICONS[c.iconKey] ?? SELECTABLE_CATEGORY_ICONS.tag,
              isCustom: true,
              keywords: c.keywords,
              isCustomizedBuiltIn: false,
            })),
            ...editableBuiltIns.map((b) => {
              const eff = getEffectiveBuiltInKeywords(b.id as BuiltInCategoryId);
              return {
                id: b.id,
                label: getCategoryLabel(b.id, t.categories),
                color: b.color,
                bgSoft: b.bgSoft,
                Icon: b.Icon,
                isCustom: false,
                keywords: eff.keywords,
                isCustomizedBuiltIn: eff.isCustomized,
              };
            }),
          ].map((item) => {
            const isOpen = expandedId === item.id;
            const ItemIcon = item.Icon;

            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setExpandedId(isOpen ? null : item.id);
                    setNewKwInput('');
                  }}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-surface-container transition-colors text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      style={{ backgroundColor: item.bgSoft, color: item.color }}
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    >
                      <ItemIcon size={16} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-fg truncate">
                          {item.label}
                        </span>
                        {item.isCustom && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-surface-container text-fg-muted border border-border">
                            {t.categoryRules.customBadge}
                          </span>
                        )}
                        {item.isCustomizedBuiltIn && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-surface-container text-fg-muted border border-border">
                            {t.categoryRules.customizedBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-fg-muted truncate">
                        {item.keywords.length > 0
                          ? item.keywords.slice(0, 6).join(', ') +
                            (item.keywords.length > 6 ? ` +${item.keywords.length - 6}` : '')
                          : t.categoryRules.noKeywords}
                      </p>
                    </div>
                  </div>

                  <span className="text-xs text-fg-subtle shrink-0">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-3.5 pb-3.5 pt-2 bg-surface-container border-t border-border space-y-3">
                    {/* Add Keyword Input */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newKwInput}
                        onChange={(e) => setNewKwInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddKeyword(item.id, item.isCustom);
                          }
                        }}
                        placeholder={t.categoryRules.addKeywordPlaceholder}
                        className="input-field h-8 text-xs flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddKeyword(item.id, item.isCustom)}
                        className="btn-secondary h-8 text-xs shrink-0"
                      >
                        {t.categoryRules.addBtn}
                      </button>
                    </div>

                    {/* Keyword Chips */}
                    {item.keywords.length === 0 ? (
                      <p className="text-xs text-fg-muted">{t.categoryRules.noKeywords}</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                        {item.keywords.map((kw) => (
                          <span
                            key={kw}
                            className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md bg-surface border border-border text-xs text-fg"
                          >
                            <span>{kw}</span>
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveKeyword(item.id, kw, item.isCustom)
                              }
                              className="p-0.5 rounded hover:bg-surface-container text-fg-muted hover:text-negative"
                              aria-label={`Remove ${kw}`}
                            >
                              <CloseIcon size={11} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Category Actions (Reset Built-in / Delete Custom) */}
                    {(item.isCustomizedBuiltIn || item.isCustom) && (
                      <div className="flex justify-end pt-1">
                        {item.isCustom ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomCategory(item.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-negative hover:underline"
                          >
                            <TrashIcon size={13} />
                            <span>{t.categoryRules.deleteCategoryBtn}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleResetBuiltIn(item.id)}
                            className="text-xs font-medium text-fg-muted hover:text-fg underline underline-offset-2"
                          >
                            {t.categoryRules.resetDefaultBtn}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </ModalSheet>
  );
};
