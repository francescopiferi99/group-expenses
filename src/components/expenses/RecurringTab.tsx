import React from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { getCategoryMeta } from '../../icons/categories';
import { TrashIcon } from '../../icons/Icons';
import type { GroupMember, RecurringExpense } from '../../types/models';
import { formatCurrency } from '../../utils/currency';

interface RecurringTabProps {
  baseCurrency: string;
  recurringExpenses: RecurringExpense[];
  members: GroupMember[];
  onToggleActive: (id: string, nextActive: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const RecurringTab: React.FC<RecurringTabProps> = ({
  baseCurrency,
  recurringExpenses,
  members,
  onToggleActive,
  onDelete,
}) => {
  const { t, language, formatText } = useI18n();
  const locale = language === 'it' ? 'it-IT' : 'en-US';

  const getMemberName = (userId: string) =>
    members.find((m) => m.user_id === userId)?.profile?.full_name?.replace(/\(.*?\)/g, '').trim() ??
    'Member';

  if (recurringExpenses.length === 0) {
    return (
      <div className="card p-10 text-center space-y-1.5">
        <h3 className="text-sm font-semibold text-fg">{t.recurring.noRecurringTitle}</h3>
        <p className="text-xs text-fg-muted max-w-sm mx-auto leading-relaxed">
          {t.recurring.noRecurringDesc}
        </p>
      </div>
    );
  }

  return (
    <div className="card list-divide overflow-hidden">
      {recurringExpenses.map((rec) => {
        const cat = getCategoryMeta(rec.category);
        const CatIcon = cat.Icon;
        const isEnded = Boolean(rec.end_date && rec.next_occurrence_date > rec.end_date);

        return (
          <div
            key={rec.id}
            className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                style={{ backgroundColor: cat.bgSoft, color: cat.color }}
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
              >
                <CatIcon size={17} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-fg truncate">{rec.title}</h3>
                  <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-surface-container text-fg-muted">
                    {t.expenseModal.frequencies[rec.frequency]}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                      rec.is_active && !isEnded
                        ? 'bg-positive-bg text-positive-fg'
                        : 'bg-surface-container text-fg-muted'
                    }`}
                  >
                    {isEnded
                      ? t.recurring.ended
                      : rec.is_active
                      ? t.recurring.active
                      : t.recurring.paused}
                  </span>
                </div>

                <p className="text-xs text-fg-muted mt-0.5">
                  {formatText(t.group.paidBy, { name: getMemberName(rec.paid_by) })} ·{' '}
                  {formatText(t.recurring.nextOccurrence, {
                    date: rec.next_occurrence_date,
                  })}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 tabular-nums">
              <div className="text-right">
                <div className="text-sm font-semibold text-fg">
                  {formatCurrency(rec.amount, rec.currency, locale)}
                </div>
                {rec.currency !== baseCurrency && (
                  <div className="text-[11px] text-fg-muted">
                    ≈ {formatCurrency(rec.base_amount, baseCurrency, locale)}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {!isEnded && (
                  <button
                    type="button"
                    onClick={() => void onToggleActive(rec.id, !rec.is_active)}
                    className="btn-secondary h-8 px-2.5 text-xs"
                  >
                    {rec.is_active ? t.recurring.pauseBtn : t.recurring.resumeBtn}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(t.group.deleteConfirm)) {
                      void onDelete(rec.id);
                    }
                  }}
                  title={t.recurring.deleteBtn}
                  className="w-8 h-8 rounded-md flex items-center justify-center text-fg-subtle hover:text-negative hover:bg-negative-bg transition-colors"
                >
                  <TrashIcon size={15} />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
