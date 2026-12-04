import React, { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { ArrowRightIcon } from '../../icons/Icons';
import type { GroupMember } from '../../types/models';
import {
  fetchExchangeRate,
  formatCurrency,
  roundMoney,
  SUPPORTED_CURRENCIES,
} from '../../utils/currency';
import { getTodayIsoDate } from '../../utils/recurringEngine';
import { Avatar } from '../common/Avatar';
import { ModalSheet } from '../common/ModalSheet';

interface SettleUpModalProps {
  open: boolean;
  onClose: () => void;
  baseCurrency: string;
  members: GroupMember[];
  initialFromUserId?: string;
  initialToUserId?: string;
  initialAmount?: number;
  onConfirm: (params: {
    fromUserId: string;
    toUserId: string;
    amount: number;
    currency: string;
    exchangeRate: number;
    baseAmount: number;
    settledAt: string;
    notes: string;
  }) => Promise<void>;
}

export const SettleUpModal: React.FC<SettleUpModalProps> = ({
  open,
  onClose,
  baseCurrency,
  members,
  initialFromUserId,
  initialToUserId,
  initialAmount,
  onConfirm,
}) => {
  const { t, language } = useI18n();
  const locale = language === 'it' ? 'it-IT' : 'en-US';

  const [fromUserId, setFromUserId] = useState('');
  const [toUserId, setToUserId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [currency, setCurrency] = useState(baseCurrency);
  const [exchangeRate, setExchangeRate] = useState(1);
  const [settledAt, setSettledAt] = useState(getTodayIsoDate());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const defaultFrom = initialFromUserId ?? members[0]?.user_id ?? '';
    const defaultTo =
      initialToUserId ??
      members.find((m) => m.user_id !== defaultFrom)?.user_id ??
      members[0]?.user_id ??
      '';

    setFromUserId(defaultFrom);
    setToUserId(defaultTo);
    setAmountStr(initialAmount && initialAmount > 0 ? initialAmount.toFixed(2) : '');
    setCurrency(baseCurrency);
    setExchangeRate(1);
    setSettledAt(getTodayIsoDate());
    setNotes('');
  }, [open, initialFromUserId, initialToUserId, initialAmount, baseCurrency, members]);

  useEffect(() => {
    if (!open) return;
    if (currency === baseCurrency) {
      setExchangeRate(1);
      return;
    }
    let active = true;
    void fetchExchangeRate(currency, baseCurrency).then((res) => {
      if (active) setExchangeRate(res.rate);
    });
    return () => {
      active = false;
    };
  }, [open, currency, baseCurrency]);

  const fromMember = members.find((m) => m.user_id === fromUserId);
  const toMember = members.find((m) => m.user_id === toUserId);
  const numericAmount = Math.max(0, parseFloat(amountStr) || 0);
  const baseAmount = roundMoney(numericAmount * exchangeRate);
  const cleanName = (raw?: string) => raw?.replace(/\(.*?\)/g, '').trim() ?? 'Member';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fromUserId === toUserId) {
      setError(t.balances.samePersonError);
      return;
    }
    if (numericAmount <= 0) {
      setError(t.expenseModal.validationAmount);
      return;
    }

    setSaving(true);
    try {
      await onConfirm({
        fromUserId,
        toUserId,
        amount: roundMoney(numericAmount),
        currency,
        exchangeRate,
        baseAmount,
        settledAt,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record settlement');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet open={open} onClose={onClose} title={t.balances.settleModalTitle}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div className="px-3 py-2 rounded-lg bg-negative-bg text-negative-fg text-xs font-medium">
            {error}
          </div>
        )}

        {/* Clean Summary Header */}
        <div className="card-muted p-3.5 flex items-center justify-around gap-3 tabular-nums">
          <div className="flex flex-col items-center gap-1 text-center min-w-0">
            <Avatar
              name={cleanName(fromMember?.profile?.full_name)}
              avatarUrl={fromMember?.profile?.avatar_url}
              size="md"
            />
            <span className="text-xs font-medium text-fg truncate max-w-28">
              {cleanName(fromMember?.profile?.full_name)}
            </span>
          </div>

          <div className="flex flex-col items-center gap-0.5 text-fg-muted">
            <ArrowRightIcon size={16} />
            {numericAmount > 0 && (
              <span className="text-xs font-semibold text-fg">
                {formatCurrency(numericAmount, currency, locale)}
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-1 text-center min-w-0">
            <Avatar
              name={cleanName(toMember?.profile?.full_name)}
              avatarUrl={toMember?.profile?.avatar_url}
              size="md"
            />
            <span className="text-xs font-medium text-fg truncate max-w-28">
              {cleanName(toMember?.profile?.full_name)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="field-label">{t.balances.payerLabel}</label>
            <select
              value={fromUserId}
              onChange={(e) => setFromUserId(e.target.value)}
              className="input-field"
            >
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {cleanName(m.profile?.full_name)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">{t.balances.recipientLabel}</label>
            <select
              value={toUserId}
              onChange={(e) => setToUserId(e.target.value)}
              className="input-field"
            >
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {cleanName(m.profile?.full_name)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-2.5">
          <div className="col-span-8">
            <label className="field-label">{t.balances.amountLabel}</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="0.00"
              className="input-field tabular-nums font-semibold"
            />
          </div>

          <div className="col-span-4">
            <label className="field-label">{t.expenseModal.currencyLabel}</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="input-field"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="field-label">{t.balances.dateLabel}</label>
            <input
              type="date"
              required
              value={settledAt}
              onChange={(e) => setSettledAt(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="field-label">{t.balances.notesLabel}</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.balances.notesPlaceholder}
              className="input-field"
            />
          </div>
        </div>

        <div className="pt-1 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            {t.group.cancel}
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {t.balances.recordSettlementBtn}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};
