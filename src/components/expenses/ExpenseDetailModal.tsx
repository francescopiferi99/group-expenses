import React from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { getCategoryLabel, getCategoryMeta } from '../../icons/categories';
import {
  ArrowRightIcon,
  EditPencilIcon,
  HandshakeSettleIcon,
  RepeatRecurringIcon,
  TrashIcon,
} from '../../icons/Icons';
import type { Expense, GroupMember, Profile, Settlement } from '../../types/models';
import { formatCurrency } from '../../utils/currency';
import { Avatar } from '../common/Avatar';
import { ModalSheet } from '../common/ModalSheet';

export type SelectedActivityDetail =
  | { kind: 'expense'; expense: Expense }
  | { kind: 'settlement'; settlement: Settlement };

interface ExpenseDetailModalProps {
  detail: SelectedActivityDetail | null;
  onClose: () => void;
  baseCurrency: string;
  members: GroupMember[];
  historicalProfiles?: Record<string, Profile>;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onEditSettlement: (settlement: Settlement) => void;
  onDeleteSettlement: (settlement: Settlement) => void;
}

export const ExpenseDetailModal: React.FC<ExpenseDetailModalProps> = ({
  detail,
  onClose,
  baseCurrency,
  members,
  historicalProfiles = {},
  onEditExpense,
  onDeleteExpense,
  onEditSettlement,
  onDeleteSettlement,
}) => {
  const { t, language, formatText } = useI18n();
  const locale = language === 'it' ? 'it-IT' : 'en-US';

  if (!detail) return null;

  const getMember = (userId: string) => members.find((m) => m.user_id === userId);
  const getAvatarUrl = (userId: string) =>
    getMember(userId)?.profile?.avatar_url ?? historicalProfiles[userId]?.avatar_url;
  const getCleanName = (userId: string) => {
    const raw =
      getMember(userId)?.profile?.full_name ?? historicalProfiles[userId]?.full_name;
    return raw?.replace(/\(.*?\)/g, '').trim() || 'Member';
  };

  const formatFullDate = (isoDate: string) => {
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(y, m - 1, d));
  };

  /* ------------------------------------------------------------------------
     SETTLEMENT DETAIL VIEW
     ------------------------------------------------------------------------ */
  if (detail.kind === 'settlement') {
    const s = detail.settlement;
    const fromName = getCleanName(s.from_user_id);
    const toName = getCleanName(s.to_user_id);
    const fromAvatar = getAvatarUrl(s.from_user_id);
    const toAvatar = getAvatarUrl(s.to_user_id);

    return (
      <ModalSheet
        open={true}
        onClose={onClose}
        title={t.expenseDetail.settlementModalTitle}
        maxWidthClass="sm:max-w-md"
      >
        <div className="space-y-4">
          <div className="card-muted p-5 flex items-center justify-around gap-3 tabular-nums">
            <div className="flex flex-col items-center gap-1.5 text-center min-w-0">
              <Avatar name={fromName} avatarUrl={fromAvatar} size="lg" />
              <span className="text-xs font-semibold text-fg truncate max-w-28">
                {fromName}
              </span>
            </div>

            <div className="flex flex-col items-center gap-1 text-positive">
              <HandshakeSettleIcon size={18} />
              <ArrowRightIcon size={16} />
            </div>

            <div className="flex flex-col items-center gap-1.5 text-center min-w-0">
              <Avatar name={toName} avatarUrl={toAvatar} size="lg" />
              <span className="text-xs font-semibold text-fg truncate max-w-28">
                {toName}
              </span>
            </div>
          </div>

          <div className="card list-divide overflow-hidden text-xs tabular-nums">
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-fg-muted">{t.expenseDetail.totalAmount}</span>
              <span className="text-sm font-semibold text-positive">
                {formatCurrency(s.base_amount, baseCurrency, locale)}
              </span>
            </div>

            {s.currency !== baseCurrency && (
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-fg-muted">{t.expenseDetail.originalAmount}</span>
                <span className="font-medium text-fg">
                  {formatCurrency(s.amount, s.currency, locale)} (
                  {formatText(t.expenseDetail.exchangeRateInfo, {
                    from: s.currency,
                    rate: s.exchange_rate,
                    to: baseCurrency,
                  })}
                  )
                </span>
              </div>
            )}

            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-fg-muted">{t.expenseDetail.dateLabel}</span>
              <span className="font-medium text-fg capitalize">
                {formatFullDate(s.settled_at)}
              </span>
            </div>

            {s.notes && (
              <div className="px-4 py-3 flex items-start justify-between gap-4">
                <span className="text-fg-muted shrink-0">{t.expenseDetail.notesLabel}</span>
                <span className="text-fg text-right">{s.notes}</span>
              </div>
            )}
          </div>

          <div className="pt-1 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onDeleteSettlement(s);
              }}
              className="btn-secondary text-negative hover:text-negative"
            >
              <TrashIcon size={14} />
              <span>{t.group.delete}</span>
            </button>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="btn-secondary">
                {t.group.close}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditSettlement(s);
                }}
                className="btn-primary"
              >
                <EditPencilIcon size={14} />
                <span>{t.group.edit}</span>
              </button>
            </div>
          </div>
        </div>
      </ModalSheet>
    );
  }

  /* ------------------------------------------------------------------------
     EXPENSE DETAIL VIEW
     ------------------------------------------------------------------------ */
  const exp = detail.expense;
  const catMeta = getCategoryMeta(exp.category);
  const CatIcon = catMeta.Icon;
  const catLabel = getCategoryLabel(exp.category, t.categories);
  const isForeign = exp.currency !== baseCurrency;
  const splits = exp.splits ?? [];

  // Payers list (anyone who paid > 0, or fallback to paid_by)
  const payers = splits.filter((sp) => Number(sp.paid_amount) > 0.005);
  const effectivePayers =
    payers.length > 0
      ? payers
      : [
          {
            user_id: exp.paid_by,
            paid_amount: exp.amount,
            paid_base_amount: exp.base_amount,
            owed_amount: 0,
            owed_base_amount: 0,
            split_value: null,
          },
        ];

  // Combine group members + any split user_id not currently in members list
  const allUserIds = Array.from(
    new Set([...members.map((m) => m.user_id), ...splits.map((s) => s.user_id)])
  );

  const participantRows = allUserIds
    .map((userId) => {
      const sp = splits.find((s) => s.user_id === userId);
      const paidOrig = Number(sp?.paid_amount ?? 0);
      const paidBase = Number(sp?.paid_base_amount ?? 0);
      const owedOrig = Number(sp?.owed_amount ?? 0);
      const owedBase = Number(sp?.owed_base_amount ?? 0);
      const netBase = paidBase - owedBase;
      const involved = owedBase > 0.005 || paidBase > 0.005;
      return {
        userId,
        name: getCleanName(userId),
        avatarUrl: getAvatarUrl(userId),
        paidOrig,
        paidBase,
        owedOrig,
        owedBase,
        netBase,
        splitValue: sp?.split_value,
        involved,
      };
    })
    .sort((a, b) => Number(b.involved) - Number(a.involved) || b.owedBase - a.owedBase);

  const involvedCount = participantRows.filter((r) => r.owedBase > 0.005).length;

  return (
    <ModalSheet
      open={true}
      onClose={onClose}
      title={t.expenseDetail.modalTitle}
      maxWidthClass="sm:max-w-lg"
    >
      <div className="space-y-4">
        {/* Top Summary Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div
              style={{ backgroundColor: catMeta.bgSoft, color: catMeta.color }}
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            >
              <CatIcon size={20} />
            </div>
            <div className="min-w-0 space-y-1">
              <h3 className="text-base font-semibold text-fg leading-snug break-words">
                {exp.title}
              </h3>
              <div className="flex items-center gap-1.5 flex-wrap text-xs text-fg-muted">
                <span>{catLabel}</span>
                <span>·</span>
                <span>{t.expenseModal.splitMethods[exp.split_method]}</span>
                {exp.recurring_expense_id && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-fg">
                      <RepeatRecurringIcon size={11} />
                      {t.group.recurringBadge}
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-fg-subtle capitalize">
                {formatFullDate(exp.expense_date)}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0 tabular-nums">
            <div className="text-lg font-semibold text-fg">
              {formatCurrency(exp.base_amount, baseCurrency, locale)}
            </div>
            {isForeign && (
              <div className="text-xs text-fg-muted">
                {formatCurrency(exp.amount, exp.currency, locale)}
              </div>
            )}
          </div>
        </div>

        {/* Optional Exchange Rate & Notes Info */}
        {(isForeign || exp.notes) && (
          <div className="card-muted p-3 space-y-1.5 text-xs">
            {isForeign && (
              <div className="flex items-center justify-between text-fg-muted tabular-nums">
                <span>{t.expenseDetail.originalAmount}</span>
                <span className="font-medium text-fg">
                  {formatCurrency(exp.amount, exp.currency, locale)} ·{' '}
                  {formatText(t.expenseDetail.exchangeRateInfo, {
                    from: exp.currency,
                    rate: exp.exchange_rate,
                    to: baseCurrency,
                  })}
                </span>
              </div>
            )}
            {exp.notes && (
              <div className="text-fg-muted">
                <span className="font-medium text-fg">{t.expenseDetail.notesLabel}: </span>
                <span>{exp.notes}</span>
              </div>
            )}
          </div>
        )}

        {/* Who Paid Section */}
        <div className="space-y-1.5">
          <h4 className="field-label mb-0">{t.expenseDetail.whoPaidTitle}</h4>
          <div className="card list-divide overflow-hidden tabular-nums">
            {effectivePayers.map((payer) => {
              const name = getCleanName(payer.user_id);
              const avatarUrl = getAvatarUrl(payer.user_id);
              return (
                <div
                  key={payer.user_id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={name} avatarUrl={avatarUrl} size="xs" />
                    <span className="text-xs font-medium text-fg truncate">{name}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-semibold text-fg">
                      {formatCurrency(payer.paid_base_amount, baseCurrency, locale)}
                    </span>
                    {isForeign && (
                      <span className="text-[11px] text-fg-muted ml-1.5">
                        ({formatCurrency(payer.paid_amount, exp.currency, locale)})
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Per-Participant Breakdown */}
        <div className="space-y-1.5">
          <h4 className="field-label mb-0">
            {formatText(t.expenseDetail.participantsTitle, { count: involvedCount })}
          </h4>
          <div className="card list-divide overflow-hidden tabular-nums">
            {participantRows.map((row) => (
              <div
                key={row.userId}
                className={`px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                  row.involved ? '' : 'opacity-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={row.name} avatarUrl={row.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-fg truncate">
                        {row.name}
                      </span>
                      {row.involved &&
                        exp.split_method === 'percentage' &&
                        row.splitValue != null && (
                          <span className="text-[11px] text-fg-muted">
                            ({row.splitValue}%)
                          </span>
                        )}
                      {row.involved &&
                        exp.split_method === 'shares' &&
                        row.splitValue != null && (
                          <span className="text-[11px] text-fg-muted">
                            ({row.splitValue}x)
                          </span>
                        )}
                    </div>

                    {row.involved ? (
                      <p className="text-[11px] text-fg-muted">
                        {formatText(t.expenseDetail.shareCol, {
                          amount: formatCurrency(row.owedBase, baseCurrency, locale),
                        })}
                        {isForeign
                          ? ` (${formatCurrency(row.owedOrig, exp.currency, locale)})`
                          : ''}
                        {row.paidBase > 0.005
                          ? ` · ${formatText(t.expenseDetail.paidCol, {
                              amount: formatCurrency(row.paidBase, baseCurrency, locale),
                            })}`
                          : ''}
                      </p>
                    ) : (
                      <p className="text-[11px] text-fg-subtle">
                        {t.expenseDetail.excludedBadge}
                      </p>
                    )}
                  </div>
                </div>

                {/* Net Impact for this Participant */}
                <div className="text-right shrink-0">
                  {!row.involved ? (
                    <span className="text-xs text-fg-subtle">—</span>
                  ) : row.netBase > 0.005 ? (
                    <span className="text-xs font-semibold text-positive">
                      {formatText(t.expenseDetail.netCredit, {
                        amount: formatCurrency(row.netBase, baseCurrency, locale),
                      })}
                    </span>
                  ) : row.netBase < -0.005 ? (
                    <span className="text-xs font-semibold text-negative">
                      {formatText(t.expenseDetail.netDebt, {
                        amount: formatCurrency(Math.abs(row.netBase), baseCurrency, locale),
                      })}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-fg-muted">
                      {t.expenseDetail.evenBadge}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-1 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onDeleteExpense(exp);
            }}
            className="btn-secondary text-negative hover:text-negative"
          >
            <TrashIcon size={14} />
            <span>{t.group.delete}</span>
          </button>

          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              {t.group.close}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditExpense(exp);
              }}
              className="btn-primary"
            >
              <EditPencilIcon size={14} />
              <span>{t.group.edit}</span>
            </button>
          </div>
        </div>
      </div>
    </ModalSheet>
  );
};
