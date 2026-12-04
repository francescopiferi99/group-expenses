import React, { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { ArrowRightIcon, CurrencyExchangeIcon } from '../../icons/Icons';
import type { GroupMember, Settlement } from '../../types/models';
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
  editingSettlement?: Settlement | null;
  initialFromUserId?: string;
  initialToUserId?: string;
  initialAmount?: number;
  onConfirm: (params: {
    id?: string;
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
  editingSettlement,
  initialFromUserId,
  initialToUserId,
  initialAmount,
  onConfirm,
}) => {
  const { t, language, formatText } = useI18n();
  const locale = language === 'it' ? 'it-IT' : 'en-US';

  const [fromUserId, setFromUserId] = useState('');
  const [toUserId, setToUserId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [currency, setCurrency] = useState(baseCurrency);
  const [exchangeRateStr, setExchangeRateStr] = useState('1');
  const [manualRate, setManualRate] = useState(false);
  const [fetchingRate, setFetchingRate] = useState(false);
  const [settledAt, setSettledAt] = useState(getTodayIsoDate());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingSettlement) {
      setFromUserId(editingSettlement.from_user_id);
      setToUserId(editingSettlement.to_user_id);
      setAmountStr(String(editingSettlement.amount));
      setCurrency(editingSettlement.currency);
      setExchangeRateStr(String(editingSettlement.exchange_rate));
      setManualRate(editingSettlement.currency !== baseCurrency);
      setSettledAt(editingSettlement.settled_at);
      setNotes(editingSettlement.notes ?? '');
      return;
    }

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
    setExchangeRateStr('1');
    setManualRate(false);
    setSettledAt(getTodayIsoDate());
    setNotes('');
  }, [
    open,
    editingSettlement,
    initialFromUserId,
    initialToUserId,
    initialAmount,
    baseCurrency,
    members,
  ]);

  useEffect(() => {
    if (!open) return;
    if (currency === baseCurrency) {
      setExchangeRateStr('1');
      setManualRate(false);
      return;
    }
    if (manualRate) return;

    let active = true;
    setFetchingRate(true);
    void fetchExchangeRate(currency, baseCurrency).then((res) => {
      if (active) {
        setExchangeRateStr(String(res.rate));
        setFetchingRate(false);
      }
    });
    return () => {
      active = false;
    };
  }, [open, currency, baseCurrency, manualRate]);

  const fromMember = members.find((m) => m.user_id === fromUserId);
  const toMember = members.find((m) => m.user_id === toUserId);
  const numericAmount = Math.max(0, parseFloat(amountStr) || 0);
  const exchangeRate =
    currency === baseCurrency ? 1 : Math.max(0.000001, parseFloat(exchangeRateStr) || 1);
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
        id: editingSettlement?.id,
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
    <ModalSheet
      open={open}
      onClose={onClose}
      title={
        editingSettlement ? t.balances.editSettleModalTitle : t.balances.settleModalTitle
      }
    >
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
              onChange={(e) => {
                setCurrency(e.target.value);
                setManualRate(false);
              }}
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

        {currency !== baseCurrency && (
          <div className="card-muted p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-fg">
                <CurrencyExchangeIcon size={14} className="text-fg-muted" />
                {fetchingRate
                  ? t.expenseModal.fetchingRate
                  : manualRate
                  ? t.expenseModal.manualRateOverride
                  : t.expenseModal.rateCached}
              </span>
              {manualRate && (
                <button
                  type="button"
                  onClick={() => setManualRate(false)}
                  className="text-fg underline"
                >
                  {t.expenseModal.resetAutoRate}
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="text-xs text-fg-muted">
                {formatText(t.expenseModal.exchangeRateLabel, {
                  from: currency,
                  to: baseCurrency,
                })}
              </label>
              <input
                type="number"
                step="0.000001"
                min="0.000001"
                value={exchangeRateStr}
                onChange={(e) => {
                  setManualRate(true);
                  setExchangeRateStr(e.target.value);
                }}
                className="input-field w-28 h-8 text-xs text-right tabular-nums"
              />
            </div>

            {numericAmount > 0 && (
              <p className="text-xs text-fg-muted tabular-nums">
                {formatText(t.expenseModal.convertedPreview, {
                  amount: formatCurrency(baseAmount, baseCurrency, locale),
                })}
              </p>
            )}
          </div>
        )}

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
            {editingSettlement
              ? t.balances.updateSettlementBtn
              : t.balances.recordSettlementBtn}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};
