import React from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { ArrowRightIcon, CheckIcon, HandshakeSettleIcon } from '../../icons/Icons';
import type { GroupMember, MemberBalance, Profile, SimplifiedDebt } from '../../types/models';
import { formatCurrency } from '../../utils/currency';
import { Avatar } from '../common/Avatar';

interface BalancesTabProps {
  baseCurrency: string;
  members: GroupMember[];
  historicalProfiles?: Record<string, Profile>;
  balances: MemberBalance[];
  simplifiedDebts: SimplifiedDebt[];
  onTriggerSettle: (debt?: SimplifiedDebt) => void;
}

export const BalancesTab: React.FC<BalancesTabProps> = ({
  baseCurrency,
  members,
  historicalProfiles = {},
  balances,
  simplifiedDebts,
  onTriggerSettle,
}) => {
  const { t, language, formatText } = useI18n();
  const locale = language === 'it' ? 'it-IT' : 'en-US';

  const activeMemberIds = new Set(members.map((m) => m.user_id));
  const getMember = (userId: string) => members.find((m) => m.user_id === userId);
  const getAvatar = (userId: string) =>
    getMember(userId)?.profile?.avatar_url ?? historicalProfiles[userId]?.avatar_url;
  const getName = (userId: string) => {
    const raw =
      getMember(userId)?.profile?.full_name ?? historicalProfiles[userId]?.full_name;
    return raw?.replace(/\(.*?\)/g, '').trim() || 'Member';
  };
  const visibleBalances = balances.filter(
    (b) => activeMemberIds.has(b.userId) || Math.abs(b.netBalance) > 0.005
  );
  const maxAbsBalance = Math.max(1, ...visibleBalances.map((b) => Math.abs(b.netBalance)));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Suggested Simplified Repayments */}
      <section className="lg:col-span-7 space-y-2.5">
        <h2 className="text-xs font-medium text-fg-muted px-0.5">
          {t.balances.simplifiedTitle}
        </h2>

        {simplifiedDebts.length === 0 ? (
          <div className="card p-8 text-center space-y-2">
            <div className="w-9 h-9 rounded-full bg-positive-bg text-positive flex items-center justify-center mx-auto">
              <CheckIcon size={18} />
            </div>
            <h3 className="text-sm font-semibold text-fg">{t.balances.allSettledTitle}</h3>
            <p className="text-xs text-fg-muted">{t.balances.allSettledDesc}</p>
          </div>
        ) : (
          <div className="card list-divide overflow-hidden">
            {simplifiedDebts.map((debt, idx) => {
              const debtorName = getName(debt.fromUserId);
              const creditorName = getName(debt.toUserId);

              return (
                <div
                  key={`${debt.fromUserId}-${debt.toUserId}-${idx}`}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      name={debtorName}
                      avatarUrl={getAvatar(debt.fromUserId)}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-medium text-fg flex-wrap">
                        <span className="truncate">{debtorName}</span>
                        <ArrowRightIcon size={13} className="text-fg-subtle shrink-0" />
                        <span className="truncate">{creditorName}</span>
                      </div>
                      <p className="text-xs text-fg-muted">
                        {debtorName} {t.balances.owes} {creditorName}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="text-sm font-semibold text-fg">
                      {formatCurrency(debt.amount, baseCurrency, locale)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTriggerSettle(debt)}
                      className="btn-primary h-8 px-3 text-xs"
                    >
                      <HandshakeSettleIcon size={13} />
                      <span>{t.balances.settleBtn}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Net Member Balances */}
      <section className="lg:col-span-5 space-y-2.5">
        <h2 className="text-xs font-medium text-fg-muted px-0.5">
          {t.balances.memberBalancesTitle}
        </h2>

        <div className="card list-divide overflow-hidden">
          {visibleBalances.map((b) => {
            const name = getName(b.userId);
            const isPositive = b.netBalance > 0.005;
            const isNegative = b.netBalance < -0.005;
            const barWidthPct = Math.min(100, (Math.abs(b.netBalance) / maxAbsBalance) * 100);

            return (
              <div key={b.userId} className="px-4 py-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar
                      name={name}
                      avatarUrl={getAvatar(b.userId)}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-fg truncate">{name}</p>
                      <p className="text-[11px] text-fg-muted tabular-nums">
                        {formatText(t.balances.paidTotal, {
                          amount: formatCurrency(b.totalPaidBase, baseCurrency, locale),
                        })}{' '}
                        ·{' '}
                        {formatText(t.balances.shareTotal, {
                          amount: formatCurrency(b.totalOwedBase, baseCurrency, locale),
                        })}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-sm font-semibold shrink-0 tabular-nums ${
                      isPositive
                        ? 'text-positive'
                        : isNegative
                        ? 'text-negative'
                        : 'text-fg-muted'
                    }`}
                  >
                    {isPositive ? '+' : ''}
                    {formatCurrency(b.netBalance, baseCurrency, locale)}
                  </span>
                </div>

                <div className="h-1 w-full rounded-full bg-surface-container overflow-hidden">
                  <div
                    style={{ width: `${barWidthPct}%` }}
                    className={`h-full rounded-full ${
                      isPositive
                        ? 'bg-positive'
                        : isNegative
                        ? 'bg-negative'
                        : 'bg-transparent'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
