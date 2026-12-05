import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import {
  CATEGORIES_UPDATED_EVENT,
  getAllCategories,
  getCategoryLabel,
  getCategoryMeta,
} from '../../icons/categories';
import { CheckIcon, CurrencyExchangeIcon, RepeatRecurringIcon } from '../../icons/Icons';
import type {
  Expense,
  ExpenseCategoryId,
  GroupMember,
  RecurringFrequency,
  SplitMethod,
} from '../../types/models';
import { inferCategoryFromDescription } from '../../utils/categoryClassifier';
import {
  fetchExchangeRate,
  formatCurrency,
  getCurrencySymbol,
  roundMoney,
} from '../../utils/currency';
import { buildNormalizedSplits } from '../../utils/debtSimplifier';
import { getTodayIsoDate } from '../../utils/recurringEngine';
import type { SaveExpensePayload } from '../../lib/dataService';
import { Avatar } from '../common/Avatar';
import { CurrencyPicker } from '../common/CurrencyPicker';
import { ModalSheet } from '../common/ModalSheet';
import { SegmentedControl } from '../common/SegmentedControl';
import { CategoryRulesModal } from '../settings/CategoryRulesModal';

interface ExpenseModalProps {
  open: boolean;
  onClose: () => void;
  groupId: string;
  baseCurrency: string;
  currentUserId: string;
  members: GroupMember[];
  editingExpense: Expense | null;
  onSave: (payload: SaveExpensePayload) => Promise<void>;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  open,
  onClose,
  groupId,
  baseCurrency,
  currentUserId,
  members,
  editingExpense,
  onSave,
}) => {
  const { t, language, formatText } = useI18n();
  const locale = language === 'it' ? 'it-IT' : 'en-US';

  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [currency, setCurrency] = useState(baseCurrency);
  const [expenseDate, setExpenseDate] = useState(getTodayIsoDate());
  const [category, setCategory] = useState<ExpenseCategoryId>('other');
  const [manualCategory, setManualCategory] = useState(false);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [allCategories, setAllCategories] = useState(() => getAllCategories());
  const [notes, setNotes] = useState('');

  const pickerRef = useRef<HTMLDivElement | null>(null);

  // Multi-currency exchange rate
  const [exchangeRateStr, setExchangeRateStr] = useState('1');
  const [manualRate, setManualRate] = useState(false);
  const [fetchingRate, setFetchingRate] = useState(false);

  // Single vs Multiple Payers
  const [payerMode, setPayerMode] = useState<'single' | 'multi'>('single');
  const [singlePayerId, setSinglePayerId] = useState(currentUserId);
  const [multiPaidMap, setMultiPaidMap] = useState<Record<string, string>>({});

  // Split state
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('equal');
  const [includedMap, setIncludedMap] = useState<Record<string, boolean>>({});
  const [splitValuesMap, setSplitValuesMap] = useState<Record<string, string>>({});

  // Recurring state
  const [recurringEnabled, setRecurringEnabled] = useState(false);
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [startDate, setStartDate] = useState(getTodayIsoDate());
  const [endDate, setEndDate] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prevInitKeyRef = useRef<string | null>(null);

  // Sync custom categories / updated rules live
  useEffect(() => {
    const syncCats = () => {
      setAllCategories(getAllCategories());
      if (!manualCategory && title.trim()) {
        setCategory(inferCategoryFromDescription(title));
      }
    };
    window.addEventListener(CATEGORIES_UPDATED_EVENT, syncCats);
    return () => window.removeEventListener(CATEGORIES_UPDATED_EVENT, syncCats);
  }, [manualCategory, title]);

  // Close category popover when clicking outside
  useEffect(() => {
    if (!categoryPickerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setCategoryPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [categoryPickerOpen]);

  useEffect(() => {
    if (!open) {
      prevInitKeyRef.current = null;
      return;
    }

    const initKey = editingExpense ? `edit:${editingExpense.id}` : `new:${groupId}`;
    if (prevInitKeyRef.current === initKey) {
      return;
    }
    prevInitKeyRef.current = initKey;

    setError(null);
    setCategoryPickerOpen(false);

    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmountStr(String(editingExpense.amount));
      setCurrency(editingExpense.currency);
      setExpenseDate(editingExpense.expense_date);
      setCategory(editingExpense.category);
      setManualCategory(true);
      setNotes(editingExpense.notes ?? '');
      setExchangeRateStr(String(editingExpense.exchange_rate));
      setManualRate(editingExpense.currency !== baseCurrency);
      setPayerMode(editingExpense.is_multi_payer ? 'multi' : 'single');
      setSinglePayerId(editingExpense.paid_by);
      setSplitMethod(editingExpense.split_method);
      setRecurringEnabled(false);

      const nextIncluded: Record<string, boolean> = {};
      const nextSplitVals: Record<string, string> = {};
      const nextPaid: Record<string, string> = {};

      for (const m of members) {
        const sp = editingExpense.splits?.find((s) => s.user_id === m.user_id);
        const owed = Number(sp?.owed_amount ?? 0);
        const paid = Number(sp?.paid_amount ?? 0);
        nextIncluded[m.user_id] = owed > 0;
        nextPaid[m.user_id] = paid > 0 ? String(paid) : '';
        if (editingExpense.split_method === 'exact') {
          nextSplitVals[m.user_id] = owed > 0 ? String(owed) : '';
        } else if (editingExpense.split_method === 'percentage') {
          nextSplitVals[m.user_id] = sp?.split_value ? String(sp.split_value) : '';
        } else if (editingExpense.split_method === 'shares') {
          nextSplitVals[m.user_id] = sp?.split_value ? String(sp.split_value) : '1';
        } else {
          nextSplitVals[m.user_id] = '1';
        }
      }

      setIncludedMap(nextIncluded);
      setSplitValuesMap(nextSplitVals);
      setMultiPaidMap(nextPaid);
    } else {
      const today = getTodayIsoDate();
      setTitle('');
      setAmountStr('');
      setCurrency(baseCurrency);
      setExpenseDate(today);
      setCategory('other');
      setManualCategory(false);
      setNotes('');
      setExchangeRateStr('1');
      setManualRate(false);
      setPayerMode('single');
      setSinglePayerId(
        members.some((m) => m.user_id === currentUserId)
          ? currentUserId
          : members[0]?.user_id ?? currentUserId
      );
      setSplitMethod('equal');
      setRecurringEnabled(false);
      setFrequency('monthly');
      setStartDate(today);
      setEndDate('');

      const allInc: Record<string, boolean> = {};
      const defaultVals: Record<string, string> = {};
      const emptyPaid: Record<string, string> = {};

      for (const m of members) {
        allInc[m.user_id] = true;
        defaultVals[m.user_id] = '1';
        emptyPaid[m.user_id] = '';
      }
      setIncludedMap(allInc);
      setSplitValuesMap(defaultVals);
      setMultiPaidMap(emptyPaid);
    }
  }, [open, editingExpense, groupId, baseCurrency, currentUserId, members]);

  // If a new member joins while the modal is already open, register defaults without touching existing inputs
  useEffect(() => {
    if (!open || members.length === 0) return;
    setIncludedMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const m of members) {
        if (!(m.user_id in next)) {
          next[m.user_id] = !editingExpense;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    setSplitValuesMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const m of members) {
        if (!(m.user_id in next)) {
          next[m.user_id] = splitMethod === 'shares' || splitMethod === 'equal' ? '1' : '';
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [open, members, editingExpense, splitMethod]);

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

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    if (!nextTitle.trim()) {
      setManualCategory(false);
      setCategory('other');
      return;
    }
    if (!manualCategory) {
      setCategory(inferCategoryFromDescription(nextTitle));
    }
  };

  const handleChangeSplitMethod = (next: SplitMethod) => {
    setSplitMethod(next);
    const activeMembers = members.filter((m) => includedMap[m.user_id]);
    const count = activeMembers.length || 1;
    const totalAmt = parseFloat(amountStr) || 0;
    const nextVals: Record<string, string> = {};

    for (const m of members) {
      const inc = Boolean(includedMap[m.user_id]);
      if (!inc) {
        nextVals[m.user_id] = '0';
      } else if (next === 'shares') {
        nextVals[m.user_id] = '1';
      } else if (next === 'percentage') {
        nextVals[m.user_id] = roundMoney(100 / count).toString();
      } else if (next === 'exact') {
        nextVals[m.user_id] = totalAmt > 0 ? roundMoney(totalAmt / count).toString() : '';
      } else {
        nextVals[m.user_id] = '1';
      }
    }
    setSplitValuesMap(nextVals);
  };

  const isMultiPayer = payerMode === 'multi';
  const totalAmount = Math.max(0, parseFloat(amountStr) || 0);
  const exchangeRate =
    currency === baseCurrency ? 1 : Math.max(0.000001, parseFloat(exchangeRateStr) || 1);
  const convertedBaseAmount = roundMoney(totalAmount * exchangeRate);

  const multiPaidTotal = useMemo(
    () =>
      roundMoney(
        members.reduce(
          (sum, m) => sum + Math.max(0, parseFloat(multiPaidMap[m.user_id] || '0') || 0),
          0
        )
      ),
    [members, multiPaidMap]
  );

  const splitPreview = useMemo(() => {
    const participants = members.map((m) => ({
      userId: m.user_id,
      included: Boolean(includedMap[m.user_id]),
      paidAmount: isMultiPayer
        ? Math.max(0, parseFloat(multiPaidMap[m.user_id] || '0') || 0)
        : m.user_id === singlePayerId
        ? totalAmount
        : 0,
      splitValue: Math.max(0, parseFloat(splitValuesMap[m.user_id] || '0') || 0),
    }));

    return buildNormalizedSplits({
      totalAmount,
      exchangeRate,
      splitMethod,
      participants,
    });
  }, [
    members,
    includedMap,
    isMultiPayer,
    multiPaidMap,
    singlePayerId,
    totalAmount,
    exchangeRate,
    splitMethod,
    splitValuesMap,
  ]);

  const includedValueSum = useMemo(
    () =>
      roundMoney(
        members.reduce(
          (sum, m) =>
            includedMap[m.user_id]
              ? sum + Math.max(0, parseFloat(splitValuesMap[m.user_id] || '0') || 0)
              : sum,
          0
        )
      ),
    [members, includedMap, splitValuesMap]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError(t.expenseModal.validationTitle);
      return;
    }
    if (totalAmount <= 0) {
      setError(t.expenseModal.validationAmount);
      return;
    }

    const activeParticipants = members.filter((m) => includedMap[m.user_id]);
    if (activeParticipants.length === 0) {
      setError(t.expenseModal.validationParticipants);
      return;
    }

    if (isMultiPayer && Math.abs(multiPaidTotal - totalAmount) > 0.02) {
      setError(t.expenseModal.payerMismatchError);
      return;
    }

    if (splitMethod === 'exact' && Math.abs(includedValueSum - totalAmount) > 0.02) {
      setError(t.expenseModal.validationExact);
      return;
    }

    if (splitMethod === 'percentage' && Math.abs(includedValueSum - 100) > 0.1) {
      setError(t.expenseModal.validationPercentage);
      return;
    }

    if (splitMethod === 'shares' && includedValueSum <= 0) {
      setError(t.expenseModal.validationShares);
      return;
    }

    let primaryPayer = singlePayerId;
    if (isMultiPayer) {
      let bestAmt = -1;
      for (const m of members) {
        const amt = parseFloat(multiPaidMap[m.user_id] || '0') || 0;
        if (amt > bestAmt) {
          bestAmt = amt;
          primaryPayer = m.user_id;
        }
      }
    }

    setSaving(true);
    try {
      await onSave({
        id: editingExpense?.id,
        groupId,
        createdBy: currentUserId,
        paidBy: primaryPayer,
        title: title.trim(),
        notes: notes.trim(),
        category,
        amount: roundMoney(totalAmount),
        currency,
        exchangeRate,
        baseAmount: splitPreview.baseAmount,
        expenseDate,
        splitMethod,
        isMultiPayer,
        splits: splitPreview.splits,
        recurring:
          !editingExpense && recurringEnabled
            ? {
                enabled: true,
                frequency,
                startDate: startDate || expenseDate,
                endDate: endDate ? endDate : null,
              }
            : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense');
    } finally {
      setSaving(false);
    }
  };

  const cleanName = (raw?: string) => raw?.replace(/\(.*?\)/g, '').trim() ?? 'Member';
  const activeCatMeta = getCategoryMeta(category);
  const activeCatLabel = getCategoryLabel(category, t.categories);
  const ActiveCatIcon = activeCatMeta.Icon;

  return (
    <>
    <ModalSheet
      open={open}
      onClose={onClose}
      title={editingExpense ? t.expenseModal.editTitle : t.expenseModal.addTitle}
      maxWidthClass="sm:max-w-lg"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button type="button" onClick={onClose} className="btn-secondary flex-1 sm:flex-none">
            {t.group.cancel}
          </button>
          <button
            type="submit"
            form="expense-modal-form"
            disabled={saving}
            className="btn-primary flex-[2] sm:flex-none"
          >
            {editingExpense ? t.expenseModal.updateExpense : t.expenseModal.saveExpense}
          </button>
        </div>
      }
    >
      <form
        id="expense-modal-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-4"
      >
        {error && (
          <div className="px-3 py-2 rounded-lg bg-negative-bg text-negative-fg text-xs font-medium">
            {error}
          </div>
        )}

        {/* Description with Live Left-Side Category Icon Button + Popover */}
        <div ref={pickerRef} className="relative">
          <div className="flex items-center justify-between mb-1.5">
            <label className="field-label mb-0">{t.expenseModal.titleLabel}</label>
            <button
              type="button"
              onClick={() => setCategoryPickerOpen((prev) => !prev)}
              className="text-[11px] text-fg-muted hover:text-fg transition-colors"
            >
              {activeCatLabel}
              {!manualCategory && title.trim() ? ` · ${t.expenseModal.autoCategoryBadge}` : ''}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCategoryPickerOpen((prev) => !prev)}
              title={formatText(t.expenseModal.changeCategoryHint, {
                category: activeCatLabel,
              })}
              aria-label={formatText(t.expenseModal.changeCategoryHint, {
                category: activeCatLabel,
              })}
              style={{
                backgroundColor: activeCatMeta.bgSoft,
                color: activeCatMeta.color,
              }}
              className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                categoryPickerOpen
                  ? 'border-fg'
                  : 'border-border hover:border-border-strong'
              }`}
            >
              <ActiveCatIcon size={18} />
            </button>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder={t.expenseModal.titlePlaceholder}
              className="input-field flex-1"
            />
          </div>

          {/* Clickable Category Popover */}
          {categoryPickerOpen && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-20 rounded-xl bg-surface border border-border shadow-floating p-2.5 space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-medium text-fg-muted">
                  {t.expenseModal.categoryLabel}
                </span>
                {manualCategory && title.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setManualCategory(false);
                      setCategory(inferCategoryFromDescription(title));
                      setCategoryPickerOpen(false);
                    }}
                    className="text-[11px] font-medium text-fg underline underline-offset-2"
                  >
                    {t.expenseModal.autoCategoryBadge}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-56 overflow-y-auto overscroll-contain">
                {allCategories.map((cat) => {
                  const CatIcon = cat.Icon;
                  const isSelected = category === cat.id;
                  const catLabel = getCategoryLabel(cat.id, t.categories);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategory(cat.id);
                        setManualCategory(true);
                        setCategoryPickerOpen(false);
                      }}
                      className={`flex items-center gap-2 px-2 py-2 rounded-lg border text-left transition-colors ${
                        isSelected
                          ? 'border-fg bg-surface-container text-fg font-semibold'
                          : 'border-transparent hover:bg-surface-container text-fg-muted hover:text-fg'
                      }`}
                    >
                      <span
                        style={{ backgroundColor: cat.bgSoft, color: cat.color }}
                        className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                      >
                        <CatIcon size={14} />
                      </span>
                      <span className="text-xs truncate">{catLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1.5 border-t border-border flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryPickerOpen(false);
                    setRulesModalOpen(true);
                  }}
                  className="text-[11px] font-medium text-fg-muted hover:text-fg transition-colors"
                >
                  {t.categoryRules.manageShortcut}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Amount + Currency + Date */}
        <div className="grid grid-cols-12 gap-2.5">
          <div className="col-span-7 sm:col-span-5">
            <label className="field-label">{t.expenseModal.amountLabel}</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-fg-muted pointer-events-none">
                {getCurrencySymbol(currency)}
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="input-field pl-9 tabular-nums font-semibold"
              />
            </div>
          </div>

          <div className="col-span-5 sm:col-span-3">
            <label className="field-label">{t.expenseModal.currencyLabel}</label>
            <CurrencyPicker
              value={currency}
              baseCurrency={baseCurrency}
              onChange={(nextCode) => {
                setCurrency(nextCode);
                setManualRate(false);
              }}
            />
          </div>

          <div className="col-span-12 sm:col-span-4 min-w-0">
            <label className="field-label">{t.expenseModal.dateLabel}</label>
            <input
              type="date"
              required
              value={expenseDate}
              onChange={(e) => {
                setExpenseDate(e.target.value);
                if (!editingExpense) setStartDate(e.target.value);
              }}
              className="input-field min-w-0"
            />
          </div>
        </div>

        {/* Multi-Currency Conversion */}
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
                inputMode="decimal"
                step="0.000001"
                min="0.000001"
                value={exchangeRateStr}
                onChange={(e) => {
                  setManualRate(true);
                  setExchangeRateStr(e.target.value);
                }}
                className="input-field w-28 h-9 text-right tabular-nums sm:text-xs"
              />
            </div>

            {totalAmount > 0 && (
              <p className="text-xs text-fg-muted tabular-nums">
                {formatText(t.expenseModal.convertedPreview, {
                  amount: formatCurrency(convertedBaseAmount, baseCurrency, locale),
                })}
              </p>
            )}
          </div>
        )}

        {/* Notes */}
        <div>
          <label className="field-label">{t.expenseModal.notesLabel}</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t.expenseModal.notesPlaceholder}
            className="input-field"
          />
        </div>

        {/* Who Paid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <span className="field-label mb-0">{t.expenseModal.whoPaid}</span>
            <div className="w-44">
              <SegmentedControl<'single' | 'multi'>
                size="sm"
                value={payerMode}
                onChange={setPayerMode}
                options={[
                  { value: 'single', label: t.expenseModal.singlePayer },
                  { value: 'multi', label: t.expenseModal.multiplePayers },
                ]}
              />
            </div>
          </div>

          {!isMultiPayer ? (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {members.map((m) => {
                const name = cleanName(m.profile?.full_name);
                const active = singlePayerId === m.user_id;
                return (
                  <button
                    key={m.user_id}
                    type="button"
                    onClick={() => setSinglePayerId(m.user_id)}
                    className={`h-9 pl-1.5 pr-3 rounded-lg border inline-flex items-center gap-2 text-xs font-medium shrink-0 transition-colors ${
                      active
                        ? 'bg-primary text-primary-fg border-primary'
                        : 'bg-surface border-border text-fg hover:border-border-strong'
                    }`}
                  >
                    <Avatar name={name} avatarUrl={m.profile?.avatar_url} size="xs" />
                    <span>{name}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="card list-divide overflow-hidden tabular-nums">
              {members.map((m) => {
                const name = cleanName(m.profile?.full_name);
                return (
                  <div
                    key={m.user_id}
                    className="px-3 py-2 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={name} avatarUrl={m.profile?.avatar_url} size="xs" />
                      <span className="text-xs font-medium text-fg truncate">{name}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-fg-muted">{currency}</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={multiPaidMap[m.user_id] ?? ''}
                        onChange={(e) =>
                          setMultiPaidMap((prev) => ({
                            ...prev,
                            [m.user_id]: e.target.value,
                          }))
                        }
                        placeholder="0.00"
                        className="input-field w-24 h-7 px-2 text-right text-xs"
                      />
                    </div>
                  </div>
                );
              })}
              <div className="px-3 py-1.5 bg-surface-container text-right text-[11px] text-fg-muted">
                {formatText(t.expenseModal.payerTotalMatch, {
                  current: formatCurrency(multiPaidTotal, currency, locale),
                  target: formatCurrency(totalAmount, currency, locale),
                })}
              </div>
            </div>
          )}
        </div>

        {/* Split Method & Participants */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="field-label mb-0">{t.expenseModal.howToSplit}</span>
            <button
              type="button"
              onClick={() => {
                const allNext: Record<string, boolean> = {};
                members.forEach((m) => {
                  allNext[m.user_id] = true;
                });
                setIncludedMap(allNext);
              }}
              className="text-xs text-fg-muted hover:text-fg underline underline-offset-2"
            >
              {t.expenseModal.selectAll}
            </button>
          </div>

          <SegmentedControl<SplitMethod>
            size="sm"
            value={splitMethod}
            onChange={handleChangeSplitMethod}
            options={[
              { value: 'equal', label: t.expenseModal.splitMethods.equal },
              { value: 'exact', label: t.expenseModal.splitMethods.exact },
              { value: 'percentage', label: t.expenseModal.splitMethods.percentage },
              { value: 'shares', label: t.expenseModal.splitMethods.shares },
            ]}
          />

          <div className="card list-divide overflow-hidden tabular-nums">
            {members.map((m) => {
              const name = cleanName(m.profile?.full_name);
              const included = Boolean(includedMap[m.user_id]);
              const computedOwed =
                splitPreview.splits.find((s) => s.user_id === m.user_id)?.owed_amount ?? 0;

              return (
                <div
                  key={m.user_id}
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-2 transition-opacity ${
                    included ? '' : 'opacity-45'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setIncludedMap((prev) => ({ ...prev, [m.user_id]: !prev[m.user_id] }))
                    }
                    className="flex items-center gap-2.5 min-w-0 py-0.5 text-left"
                  >
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors shrink-0 ${
                        included
                          ? 'bg-primary border-primary text-primary-fg'
                          : 'border-border-strong'
                      }`}
                    >
                      {included && <CheckIcon size={12} />}
                    </span>
                    <Avatar name={name} avatarUrl={m.profile?.avatar_url} size="xs" />
                    <span className="text-xs font-medium text-fg truncate">{name}</span>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    {splitMethod === 'equal' && (
                      <span className="text-xs font-medium text-fg">
                        {included ? formatCurrency(computedOwed, currency, locale) : '—'}
                      </span>
                    )}

                    {splitMethod === 'exact' && included && (
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-fg-muted">{currency}</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={splitValuesMap[m.user_id] ?? ''}
                          onChange={(e) =>
                            setSplitValuesMap((prev) => ({
                              ...prev,
                              [m.user_id]: e.target.value,
                            }))
                          }
                          placeholder="0.00"
                          className="input-field w-24 h-7 px-2 text-right text-xs"
                        />
                      </div>
                    )}

                    {splitMethod === 'percentage' && included && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-fg-muted hidden sm:inline">
                          {formatCurrency(computedOwed, currency, locale)}
                        </span>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          value={splitValuesMap[m.user_id] ?? ''}
                          onChange={(e) =>
                            setSplitValuesMap((prev) => ({
                              ...prev,
                              [m.user_id]: e.target.value,
                            }))
                          }
                          className="input-field w-16 h-7 px-2 text-right text-xs"
                        />
                        <span className="text-xs text-fg-muted">%</span>
                      </div>
                    )}

                    {splitMethod === 'shares' && included && (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-fg-muted">
                          {formatCurrency(computedOwed, currency, locale)}
                        </span>
                        <div className="inline-flex items-center rounded-md border border-border bg-surface-container">
                          <button
                            type="button"
                            onClick={() => {
                              const cur = parseFloat(splitValuesMap[m.user_id] || '1') || 1;
                              setSplitValuesMap((prev) => ({
                                ...prev,
                                [m.user_id]: String(Math.max(0.5, cur - 0.5)),
                              }));
                            }}
                            className="w-6 h-6 text-xs text-fg-muted hover:text-fg"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            value={splitValuesMap[m.user_id] ?? '1'}
                            onChange={(e) =>
                              setSplitValuesMap((prev) => ({
                                ...prev,
                                [m.user_id]: e.target.value,
                              }))
                            }
                            className="w-9 text-center text-xs font-medium text-fg bg-transparent focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const cur = parseFloat(splitValuesMap[m.user_id] || '1') || 1;
                              setSplitValuesMap((prev) => ({
                                ...prev,
                                [m.user_id]: String(cur + 0.5),
                              }));
                            }}
                            className="w-6 h-6 text-xs text-fg-muted hover:text-fg"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {splitMethod === 'exact' && (
              <div className="px-3 py-1.5 bg-surface-container text-right text-[11px] text-fg-muted">
                {formatText(t.expenseModal.splitRemaining, {
                  amount: formatCurrency(totalAmount - includedValueSum, currency, locale),
                })}
              </div>
            )}
            {splitMethod === 'percentage' && (
              <div className="px-3 py-1.5 bg-surface-container text-right text-[11px] text-fg-muted">
                {formatText(t.expenseModal.splitPercentageTotal, {
                  percent: includedValueSum,
                })}
              </div>
            )}
            {splitMethod === 'shares' && (
              <div className="px-3 py-1.5 bg-surface-container text-right text-[11px] text-fg-muted">
                {formatText(t.expenseModal.splitSharesTotal, { shares: includedValueSum })}
              </div>
            )}
          </div>
        </div>

        {/* Recurring Rule */}
        {!editingExpense && (
          <div className="card-muted p-3 space-y-2.5">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="flex items-center gap-2 text-xs font-medium text-fg">
                <RepeatRecurringIcon size={14} className="text-fg-muted" />
                {t.expenseModal.recurringToggle}
              </span>
              <input
                type="checkbox"
                checked={recurringEnabled}
                onChange={(e) => setRecurringEnabled(e.target.checked)}
                className="w-4 h-4 accent-[var(--primary)]"
              />
            </label>

            {recurringEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="field-label">{t.expenseModal.frequencyLabel}</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
                    className="input-field h-8 text-xs"
                  >
                    <option value="weekly">{t.expenseModal.frequencies.weekly}</option>
                    <option value="monthly">{t.expenseModal.frequencies.monthly}</option>
                    <option value="yearly">{t.expenseModal.frequencies.yearly}</option>
                  </select>
                </div>
                <div>
                  <label className="field-label">{t.expenseModal.startDateLabel}</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="input-field h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="field-label">{t.expenseModal.endDateLabel}</label>
                  <input
                    type="date"
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="input-field h-8 text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="h-1" />
      </form>
    </ModalSheet>
    <CategoryRulesModal
      open={rulesModalOpen}
      onClose={() => setRulesModalOpen(false)}
    />
    </>
  );
};
