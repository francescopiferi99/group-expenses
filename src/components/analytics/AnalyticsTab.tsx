import React, { useMemo, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { getCategoryLabel, getCategoryMeta } from '../../icons/categories';
import type { Expense, ExpenseCategoryId, GroupMember } from '../../types/models';
import { formatCurrency } from '../../utils/currency';
import { Avatar } from '../common/Avatar';

type RangeKey = '7d' | '30d' | '90d' | '365d' | 'all';

interface AnalyticsTabProps {
  baseCurrency: string;
  expenses: Expense[];
  members: GroupMember[];
}

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({
  baseCurrency,
  expenses,
  members,
}) => {
  const { t, language } = useI18n();
  const locale = language === 'it' ? 'it-IT' : 'en-US';
  const [range, setRange] = useState<RangeKey>('all');
  const [activeCatId, setActiveCatId] = useState<ExpenseCategoryId | null>(null);

  const filteredExpenses = useMemo(() => {
    if (range === 'all') return expenses;
    const daysMap: Record<Exclude<RangeKey, 'all'>, number> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '365d': 365,
    };
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysMap[range]);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    return expenses.filter((e) => e.expense_date >= cutoffStr);
  }, [expenses, range]);

  const totalSpent = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + Number(e.base_amount || 0), 0),
    [filteredExpenses]
  );

  const categoryStats = useMemo(() => {
    const totals = new Map<ExpenseCategoryId, number>();
    for (const e of filteredExpenses) {
      const prev = totals.get(e.category) ?? 0;
      totals.set(e.category, prev + Number(e.base_amount || 0));
    }
    return Array.from(totals.entries())
      .map(([catId, amount]) => ({
        category: catId,
        amount,
        pct: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
        meta: getCategoryMeta(catId),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses, totalSpent]);

  const memberStats = useMemo(() => {
    return members.map((m) => {
      let paid = 0;
      let owed = 0;
      for (const exp of filteredExpenses) {
        const sp = exp.splits?.find((s) => s.user_id === m.user_id);
        if (sp) {
          paid += Number(sp.paid_base_amount || 0);
          owed += Number(sp.owed_base_amount || 0);
        }
      }
      return { member: m, paid, owed };
    });
  }, [members, filteredExpenses]);

  const maxMemberBar = Math.max(1, ...memberStats.flatMap((ms) => [ms.paid, ms.owed]));

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  const focusedStat = categoryStats.find((c) => c.category === activeCatId) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {(['7d', '30d', '90d', '365d', 'all'] as RangeKey[]).map((key) => {
          const selected = range === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setRange(key);
                setActiveCatId(null);
              }}
              className={`h-8 px-3 rounded-lg text-xs font-medium shrink-0 border transition-colors ${
                selected
                  ? 'bg-primary text-primary-fg border-primary'
                  : 'bg-surface border-border text-fg-muted hover:text-fg'
              }`}
            >
              {t.analytics.ranges[key]}
            </button>
          );
        })}
      </div>

      {/* KPI Strip */}
      <div className="card grid grid-cols-3 divide-x divide-border overflow-hidden tabular-nums">
        <div className="px-4 sm:px-5 py-3.5">
          <p className="text-xs text-fg-muted">{t.analytics.totalSpent}</p>
          <p className="text-base sm:text-xl font-semibold text-fg mt-1 truncate">
            {formatCurrency(totalSpent, baseCurrency, locale)}
          </p>
        </div>

        <div className="px-4 sm:px-5 py-3.5">
          <p className="text-xs text-fg-muted">{t.analytics.expenseCount}</p>
          <p className="text-base sm:text-xl font-semibold text-fg mt-1">
            {filteredExpenses.length}
          </p>
        </div>

        <div className="px-4 sm:px-5 py-3.5">
          <p className="text-xs text-fg-muted">{t.analytics.dailyAverage}</p>
          <p className="text-base sm:text-xl font-semibold text-fg mt-1 truncate">
            {formatCurrency(
              filteredExpenses.length > 0 ? totalSpent / filteredExpenses.length : 0,
              baseCurrency,
              locale
            )}
          </p>
        </div>
      </div>

      {filteredExpenses.length === 0 ? (
        <div className="card p-8 text-center text-xs text-fg-muted">
          {t.analytics.noData}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Category Breakdown */}
          <section className="lg:col-span-7 card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-fg">{t.analytics.byCategory}</h2>

            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                <svg width="128" height="128" viewBox="0 0 140 140" className="-rotate-90">
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke="var(--surface-container)"
                    strokeWidth="16"
                  />
                  {categoryStats.map((item) => {
                    const strokeLen = (item.pct / 100) * circumference;
                    const strokeOffset = -(cumulativePct / 100) * circumference;
                    cumulativePct += item.pct;
                    const isFocused = activeCatId === item.category;
                    const isDimmed = activeCatId !== null && !isFocused;

                    return (
                      <circle
                        key={item.category}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="transparent"
                        stroke={item.meta.color}
                        strokeWidth={isFocused ? 18 : 16}
                        strokeDasharray={`${strokeLen} ${circumference}`}
                        strokeDashoffset={strokeOffset}
                        onMouseEnter={() => setActiveCatId(item.category)}
                        onMouseLeave={() => setActiveCatId(null)}
                        onClick={() =>
                          setActiveCatId((prev) =>
                            prev === item.category ? null : item.category
                          )
                        }
                        className={`cursor-pointer transition-opacity ${
                          isDimmed ? 'opacity-35' : 'opacity-100'
                        }`}
                      />
                    );
                  })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2 tabular-nums">
                  {focusedStat ? (
                    <>
                      <span className="text-[10px] text-fg-muted truncate max-w-20">
                        {getCategoryLabel(focusedStat.category, t.categories)}
                      </span>
                      <span className="text-xs font-semibold text-fg truncate max-w-20">
                        {formatCurrency(focusedStat.amount, baseCurrency, locale)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-[10px] text-fg-muted">{baseCurrency}</span>
                      <span className="text-xs font-semibold text-fg truncate max-w-20">
                        {formatCurrency(totalSpent, baseCurrency, locale)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="w-full space-y-2.5 tabular-nums">
                {categoryStats.map((item) => {
                  const CatIcon = item.meta.Icon;
                  return (
                    <div
                      key={item.category}
                      onMouseEnter={() => setActiveCatId(item.category)}
                      onMouseLeave={() => setActiveCatId(null)}
                      onClick={() =>
                        setActiveCatId((prev) =>
                          prev === item.category ? null : item.category
                        )
                      }
                      className="space-y-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 text-fg font-medium">
                          <span
                            style={{
                              backgroundColor: item.meta.bgSoft,
                              color: item.meta.color,
                            }}
                            className="w-5 h-5 rounded flex items-center justify-center"
                          >
                            <CatIcon size={12} />
                          </span>
                          <span>{getCategoryLabel(item.category, t.categories)}</span>
                        </div>
                        <div className="text-fg font-medium">
                          {formatCurrency(item.amount, baseCurrency, locale)}{' '}
                          <span className="text-fg-muted">({item.pct.toFixed(0)}%)</span>
                        </div>
                      </div>
                      <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                        <div
                          style={{
                            width: `${Math.max(2, item.pct)}%`,
                            backgroundColor: item.meta.color,
                          }}
                          className="h-full rounded-full"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Member Paid vs Share */}
          <section className="lg:col-span-5 card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-fg">{t.analytics.byMemberPaid}</h2>
              <div className="flex items-center gap-3 text-[11px] text-fg-muted">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  {t.analytics.paidLegend}
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-border-strong" />
                  {t.analytics.owedLegend}
                </span>
              </div>
            </div>

            <div className="space-y-3.5 tabular-nums">
              {memberStats.map(({ member, paid, owed }) => {
                const name =
                  member.profile?.full_name?.replace(/\(.*?\)/g, '').trim() ?? 'Member';
                const paidPct = (paid / maxMemberBar) * 100;
                const owedPct = (owed / maxMemberBar) * 100;
                return (
                  <div key={member.user_id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar
                          name={name}
                          avatarUrl={member.profile?.avatar_url}
                          size="xs"
                        />
                        <span className="font-medium text-fg truncate">{name}</span>
                      </div>
                      <div className="text-fg-muted">
                        <span className="font-semibold text-fg">
                          {formatCurrency(paid, baseCurrency, locale)}
                        </span>{' '}
                        / {formatCurrency(owed, baseCurrency, locale)}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                        <div
                          style={{ width: `${paidPct}%` }}
                          className="h-full rounded-full bg-primary"
                        />
                      </div>
                      <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                        <div
                          style={{ width: `${owedPct}%` }}
                          className="h-full rounded-full bg-border-strong"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
