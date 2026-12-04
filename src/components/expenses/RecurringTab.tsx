import React, { useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { getCategoryMeta } from '../../icons/categories';
import { EditPencilIcon, PlusIcon, RepeatRecurringIcon, TrashIcon } from '../../icons/Icons';
import type { GroupMember, Profile, RecurringExpense } from '../../types/models';
import { formatCurrency } from '../../utils/currency';
import { ConfirmModal } from '../common/ConfirmModal';

interface RecurringTabProps {
  baseCurrency: string;
  recurringExpenses: RecurringExpense[];
  members: GroupMember[];
  historicalProfiles?: Record<string, Profile>;
  onAddRule: () => void;
  onEditRule: (rule: RecurringExpense) => void;
  onToggleActive: (id: string, nextActive: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const RecurringTab: React.FC<RecurringTabProps> = ({
  baseCurrency,
  recurringExpenses,
  members,
  historicalProfiles = {},
  onAddRule,
  onEditRule,
  onToggleActive,
  onDelete,
}) => {
  const { t, language, formatText } = useI18n();
  const locale = language === 'it' ? 'it-IT' : 'en-US';
  const [ruleToDelete, setRuleToDelete] = useState<RecurringExpense | null>(null);

  const getMemberName = (userId: string) => {
    const raw =
      members.find((m) => m.user_id === userId)?.profile?.full_name ??
      historicalProfiles[userId]?.full_name;
    return raw?.replace(/\(.*?\)/g, '').trim() || 'Member';
  };

  if (recurringExpenses.length === 0) {
    return (
      <div className="card p-10 text-center space-y-2.5">
        <div className="w-10 h-10 rounded-lg bg-surface-container border border-border text-fg-muted flex items-center justify-center mx-auto">
          <RepeatRecurringIcon size={18} />
        </div>
        <h3 className="text-sm font-semibold text-fg">{t.recurring.noRecurringTitle}</h3>
        <p className="text-xs text-fg-muted max-w-sm mx-auto leading-relaxed">
          {t.recurring.noRecurringDesc}
        </p>
        <div className="pt-1">
          <button type="button" onClick={onAddRule} className="btn-primary">
            <PlusIcon size={15} />
            <span>{t.recurring.newRecurringBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xs font-medium text-fg-muted px-0.5">
          {t.recurring.title} ({recurringExpenses.length})
        </h2>
        <button
          type="button"
          onClick={onAddRule}
          className="btn-primary h-8 px-3 text-xs"
        >
          <PlusIcon size={14} />
          <span>{t.recurring.newRecurringBtn}</span>
        </button>
      </div>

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

                <div className="flex items-center gap-1">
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
                    onClick={() => onEditRule(rec)}
                    title={t.recurring.editBtn}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-fg-subtle hover:text-fg hover:bg-surface-container transition-colors"
                  >
                    <EditPencilIcon size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRuleToDelete(rec)}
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

      <ConfirmModal
        open={Boolean(ruleToDelete)}
        onClose={() => setRuleToDelete(null)}
        title={t.recurring.deleteConfirmTitle}
        description={t.recurring.deleteConfirmDesc}
        confirmLabel={t.recurring.deleteBtn}
        tone="danger"
        onConfirm={async () => {
          if (ruleToDelete) {
            await onDelete(ruleToDelete.id);
          }
        }}
      />
    </div>
  );
};
