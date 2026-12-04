import React, { useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { getCategoryLabel, getCategoryMeta } from '../../icons/categories';
import {
  CloseIcon,
  DownloadFileIcon,
  FilterFunnelIcon,
  SearchIcon,
} from '../../icons/Icons';
import type { ExpenseCategoryId, GroupMember } from '../../types/models';
import { formatCurrency } from '../../utils/currency';

export type LedgerActivityTypeFilter = 'all' | 'expenses' | 'settlements';
export type LedgerDatePreset = 'all' | '7d' | '30d' | '90d' | 'custom';

export interface LedgerFiltersState {
  query: string;
  activityType: LedgerActivityTypeFilter;
  category: ExpenseCategoryId | 'all';
  memberId: string | 'all';
  datePreset: LedgerDatePreset;
  dateFrom: string;
  dateTo: string;
}

export const DEFAULT_LEDGER_FILTERS: LedgerFiltersState = {
  query: '',
  activityType: 'all',
  category: 'all',
  memberId: 'all',
  datePreset: 'all',
  dateFrom: '',
  dateTo: '',
};

interface LedgerFilterBarProps {
  filters: LedgerFiltersState;
  onChange: (next: LedgerFiltersState) => void;
  availableCategories: ExpenseCategoryId[];
  members: GroupMember[];
  baseCurrency: string;
  hasAnyActivity: boolean;
  matchingItemCount: number;
  matchingExpenseSubtotalBase: number;
  onExportCsv: () => void;
}

export const LedgerFilterBar: React.FC<LedgerFilterBarProps> = ({
  filters,
  onChange,
  availableCategories,
  members,
  baseCurrency,
  hasAnyActivity,
  matchingItemCount,
  matchingExpenseSubtotalBase,
  onExportCsv,
}) => {
  const { t, language, formatText } = useI18n();
  const locale = language === 'it' ? 'it-IT' : 'en-US';
  const [expanded, setExpanded] = useState(false);

  if (!hasAnyActivity) {
    return null;
  }

  const activeChipCount =
    (filters.activityType !== 'all' ? 1 : 0) +
    (filters.category !== 'all' ? 1 : 0) +
    (filters.memberId !== 'all' ? 1 : 0) +
    (filters.datePreset !== 'all' ? 1 : 0);

  const isFiltered = Boolean(filters.query.trim()) || activeChipCount > 0;

  const cleanName = (raw?: string) =>
    raw?.replace(/\(.*?\)/g, '').trim() || 'Member';

  const resetAll = () => onChange({ ...DEFAULT_LEDGER_FILTERS });

  return (
    <div className="space-y-2.5">
      {/* Row 1: Compact Search + Filter Pill + Quick Export CSV */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <SearchIcon
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none"
          />
          <input
            type="text"
            value={filters.query}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
            placeholder={t.ledgerFilter.searchPlaceholder}
            className="input-field h-9 pl-9 pr-8 text-xs"
          />
          {filters.query && (
            <button
              type="button"
              onClick={() => onChange({ ...filters, query: '' })}
              aria-label={t.group.close}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded flex items-center justify-center text-fg-subtle hover:text-fg"
            >
              <CloseIcon size={12} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className={`h-9 px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs font-medium shrink-0 transition-colors ${
            expanded || activeChipCount > 0
              ? 'bg-surface-container border-border-strong text-fg'
              : 'bg-surface border-border text-fg-muted hover:text-fg'
          }`}
        >
          <FilterFunnelIcon size={13} />
          <span>{t.ledgerFilter.filtersBtn}</span>
          {activeChipCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-primary text-primary-fg text-[10px] font-semibold tabular-nums">
              {activeChipCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onExportCsv}
          disabled={matchingItemCount === 0}
          title={
            isFiltered
              ? formatText(t.ledgerFilter.exportFilteredBtn, {
                  count: matchingItemCount,
                })
              : t.ledgerFilter.exportAllBtn
          }
          className="h-9 px-3 rounded-lg border border-border bg-surface hover:bg-surface-container hover:border-border-strong text-xs font-medium text-fg inline-flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <DownloadFileIcon size={14} className="text-fg-muted" />
          <span className="hidden sm:inline">
            {isFiltered
              ? formatText(t.ledgerFilter.exportFilteredBtn, {
                  count: matchingItemCount,
                })
              : t.ledgerFilter.exportAllBtn}
          </span>
        </button>
      </div>

      {/* Row 2: Expandable Structured Filter Panel */}
      {expanded && (
        <div className="card p-3.5 space-y-3 text-xs">
          {/* Activity Type Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-fg-muted mr-1">
              {t.ledgerFilter.typeLabel}:
            </span>
            {(
              [
                { id: 'all', label: t.ledgerFilter.typeAll },
                { id: 'expenses', label: t.ledgerFilter.typeExpenses },
                { id: 'settlements', label: t.ledgerFilter.typeSettlements },
              ] as const
            ).map((opt) => {
              const active = filters.activityType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...filters,
                      activityType: opt.id,
                      category: opt.id === 'settlements' ? 'all' : filters.category,
                    })
                  }
                  className={`h-7 px-2.5 rounded-md border font-medium transition-colors ${
                    active
                      ? 'bg-primary text-primary-fg border-primary'
                      : 'bg-surface border-border text-fg-muted hover:text-fg'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Category Chips (when not filtering solely settlements) */}
          {filters.activityType !== 'settlements' && availableCategories.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <span className="text-[11px] font-medium text-fg-muted mr-1 shrink-0">
                {t.ledgerFilter.categoryLabel}:
              </span>
              <button
                type="button"
                onClick={() => onChange({ ...filters, category: 'all' })}
                className={`h-7 px-2.5 rounded-md border font-medium shrink-0 transition-colors ${
                  filters.category === 'all'
                    ? 'bg-primary text-primary-fg border-primary'
                    : 'bg-surface border-border text-fg-muted hover:text-fg'
                }`}
              >
                {t.ledgerFilter.allCategories}
              </button>
              {availableCategories.map((catId) => {
                const meta = getCategoryMeta(catId);
                const CatIcon = meta.Icon;
                const active = filters.category === catId;
                return (
                  <button
                    key={catId}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...filters,
                        category: active ? 'all' : catId,
                      })
                    }
                    className={`h-7 px-2.5 rounded-md border inline-flex items-center gap-1.5 font-medium shrink-0 transition-colors ${
                      active
                        ? 'bg-primary text-primary-fg border-primary'
                        : 'bg-surface border-border text-fg-muted hover:text-fg'
                    }`}
                  >
                    <CatIcon size={12} />
                    <span>{getCategoryLabel(catId, t.categories)}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Member + Date Presets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
            <div>
              <label className="field-label">{t.ledgerFilter.memberLabel}</label>
              <select
                value={filters.memberId}
                onChange={(e) => onChange({ ...filters, memberId: e.target.value })}
                className="input-field h-8 text-xs py-0"
              >
                <option value="all">{t.ledgerFilter.allMembers}</option>
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {cleanName(m.profile?.full_name)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="field-label">{t.ledgerFilter.dateLabel}</label>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: t.ledgerFilter.dateAll },
                    { id: '7d', label: t.ledgerFilter.date7d },
                    { id: '30d', label: t.ledgerFilter.date30d },
                    { id: '90d', label: t.ledgerFilter.date90d },
                    { id: 'custom', label: t.ledgerFilter.dateCustom },
                  ] as const
                ).map((d) => {
                  const active = filters.datePreset === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...filters,
                          datePreset: d.id,
                          dateFrom: d.id === 'custom' ? filters.dateFrom : '',
                          dateTo: d.id === 'custom' ? filters.dateTo : '',
                        })
                      }
                      className={`h-8 px-2.5 rounded-md border font-medium shrink-0 transition-colors ${
                        active
                          ? 'bg-primary text-primary-fg border-primary'
                          : 'bg-surface border-border text-fg-muted hover:text-fg'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {filters.datePreset === 'custom' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="field-label">{t.ledgerFilter.fromDate}</label>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => onChange({ ...filters, dateFrom: e.target.value })}
                  className="input-field h-8 text-xs"
                />
              </div>
              <div>
                <label className="field-label">{t.ledgerFilter.toDate}</label>
                <input
                  type="date"
                  min={filters.dateFrom || undefined}
                  value={filters.dateTo}
                  onChange={(e) => onChange({ ...filters, dateTo: e.target.value })}
                  className="input-field h-8 text-xs"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Filtered Summary Strip */}
      {isFiltered && (
        <div className="px-3 py-2 rounded-lg bg-surface-container border border-border flex items-center justify-between gap-3 text-xs tabular-nums">
          <span className="text-fg-muted truncate">
            {formatText(t.ledgerFilter.filteredSummary, {
              count: matchingItemCount,
              amount: formatCurrency(matchingExpenseSubtotalBase, baseCurrency, locale),
            })}
          </span>
          <button
            type="button"
            onClick={resetAll}
            className="font-medium text-fg underline underline-offset-2 shrink-0 hover:opacity-80"
          >
            {t.ledgerFilter.clearBtn}
          </button>
        </div>
      )}
    </div>
  );
};
