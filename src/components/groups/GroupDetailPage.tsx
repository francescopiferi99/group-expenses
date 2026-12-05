import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { getCategoryMeta } from '../../icons/categories';
import {
  ArrowRightIcon,
  ChartPieIcon,
  CheckIcon,
  CopyIcon,
  EditPencilIcon,
  HandshakeSettleIcon,
  PlusIcon,
  ReceiptListIcon,
  RefreshCwIcon,
  RepeatRecurringIcon,
  ScaleBalanceIcon,
  SearchIcon,
  SettingsGearIcon,
  ShareInviteIcon,
  TrashIcon,
} from '../../icons/Icons';
import {
  createSettlementRecord,
  deleteExpenseRecord,
  deleteGroupRecord,
  deleteRecurringRule,
  deleteSettlementRecord,
  fetchGroupBundle,
  leaveOrRemoveGroupMember,
  regenerateGroupInviteCode,
  saveExpenseRecord,
  saveRecurringRuleRecord,
  subscribeToGroupRealtime,
  syncDueRecurringExpenses,
  toggleRecurringRule,
  updateGroupDetails,
  updateSettlementRecord,
  type GroupBundle,
  type SaveExpensePayload,
  type SaveRecurringRulePayload,
} from '../../lib/dataService';
import type {
  Expense,
  ExpenseCategoryId,
  RecurringExpense,
  Settlement,
  SimplifiedDebt,
} from '../../types/models';
import {
  buildGroupSplitwiseCsv,
  downloadGroupCsvFile,
} from '../../utils/csvExporter';
import { formatCurrency } from '../../utils/currency';
import { calculateMemberBalances, simplifyDebts } from '../../utils/debtSimplifier';
import { AnalyticsTab } from '../analytics/AnalyticsTab';
import { BalancesTab } from '../balances/BalancesTab';
import { SettleUpModal } from '../balances/SettleUpModal';
import { Avatar } from '../common/Avatar';
import { ConfirmModal } from '../common/ConfirmModal';
import { ModalSheet } from '../common/ModalSheet';
import {
  ExpenseDetailModal,
  type SelectedActivityDetail,
} from '../expenses/ExpenseDetailModal';
import { ExpenseModal } from '../expenses/ExpenseModal';
import {
  DEFAULT_LEDGER_FILTERS,
  LedgerFilterBar,
  type LedgerFiltersState,
} from '../expenses/LedgerFilterBar';
import { RecurringRuleModal } from '../expenses/RecurringRuleModal';
import { RecurringTab } from '../expenses/RecurringTab';
import { GroupSettingsModal } from './GroupSettingsModal';

type GroupTab = 'expenses' | 'balances' | 'analytics' | 'recurring';

type ActivityItem =
  | { kind: 'expense'; date: string; createdAt: string; expense: Expense }
  | { kind: 'settlement'; date: string; createdAt: string; settlement: Settlement };

export const GroupDetailPage: React.FC = () => {
  const { groupId = '' } = useParams<{ groupId: string }>();
  const { profile, isDemo } = useAuth();
  const { t, language, formatText } = useI18n();
  const navigate = useNavigate();
  const locale = language === 'it' ? 'it-IT' : 'en-US';

  const [bundle, setBundle] = useState<GroupBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<GroupTab>('expenses');
  const [toast, setToast] = useState<string | null>(null);

  const loadSeqRef = useRef(0);
  const loadedGroupIdRef = useRef<string | null>(null);

  // Ledger filters
  const [ledgerFilters, setLedgerFilters] = useState<LedgerFiltersState>(
    DEFAULT_LEDGER_FILTERS
  );

  // Modals
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<SelectedActivityDetail | null>(null);

  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [editingSettlement, setEditingSettlement] = useState<Settlement | null>(null);
  const [prefilledDebt, setPrefilledDebt] = useState<SimplifiedDebt | undefined>(undefined);

  const [recurringModalOpen, setRecurringModalOpen] = useState(false);
  const [editingRecurringRule, setEditingRecurringRule] =
    useState<RecurringExpense | null>(null);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);

  // Destructive confirmation modals
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [settlementToDelete, setSettlementToDelete] = useState<Settlement | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((cur) => (cur === message ? null : cur));
    }, 3500);
  }, []);

  const loadBundle = useCallback(async () => {
    if (!groupId) return;
    const seq = ++loadSeqRef.current;
    try {
      const loaded = await fetchGroupBundle(groupId, isDemo);
      if (seq !== loadSeqRef.current) return;
      if (!loaded) {
        navigate('/', { replace: true });
        return;
      }
      loadedGroupIdRef.current = groupId;
      setBundle(loaded);
      setSelectedDetail((prev) => {
        if (!prev) return null;
        if (prev.kind === 'expense') {
          const updatedExp = loaded.expenses.find((e) => e.id === prev.expense.id);
          return updatedExp ? { kind: 'expense', expense: updatedExp } : null;
        }
        const updatedSet = loaded.settlements.find((s) => s.id === prev.settlement.id);
        return updatedSet ? { kind: 'settlement', settlement: updatedSet } : null;
      });
      setLoading(false);
    } catch {
      if (seq !== loadSeqRef.current) return;
      setLoading(false);
    }
  }, [groupId, isDemo, navigate]);

  const handleManualRefresh = useCallback(async () => {
    if (manualRefreshing) return;
    setManualRefreshing(true);
    try {
      await loadBundle();
    } finally {
      setManualRefreshing(false);
    }
  }, [loadBundle, manualRefreshing]);

  useEffect(() => {
    setLedgerFilters(DEFAULT_LEDGER_FILTERS);
  }, [groupId]);

  useEffect(() => {
    let mounted = true;

    async function initGroup() {
      if (!groupId) return;
      if (loadedGroupIdRef.current !== groupId) {
        setLoading(true);
      }
      try {
        const generated = await syncDueRecurringExpenses(groupId, isDemo);
        if (mounted && generated > 0) {
          showToast(formatText(t.recurring.generatedToast, { count: generated }));
        }
      } catch {
        // non-blocking
      }
      if (mounted) {
        await loadBundle();
      }
    }

    void initGroup();

    const unsubscribe = subscribeToGroupRealtime(groupId, isDemo, () => {
      void loadBundle();
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, isDemo, loadBundle]);

  const balances = useMemo(() => {
    if (!bundle) return [];
    return calculateMemberBalances(
      bundle.members.map((m) => m.user_id),
      bundle.expenses,
      bundle.settlements
    );
  }, [bundle]);

  const simplifiedDebts = useMemo(() => simplifyDebts(balances), [balances]);

  const myBalance = useMemo(() => {
    if (!profile) return 0;
    return balances.find((b) => b.userId === profile.id)?.netBalance ?? 0;
  }, [balances, profile]);

  const headerDebts = useMemo(() => {
    if (!profile) return simplifiedDebts;
    const mine = simplifiedDebts.filter(
      (d) => d.fromUserId === profile.id || d.toUserId === profile.id
    );
    return mine.length > 0 ? mine : simplifiedDebts;
  }, [simplifiedDebts, profile]);

  const getMemberNameFromBundle = useCallback(
    (uid: string) => {
      if (!bundle) return 'Member';
      const raw =
        bundle.members.find((m) => m.user_id === uid)?.profile?.full_name ??
        bundle.historicalProfiles[uid]?.full_name;
      return raw?.replace(/\(.*?\)/g, '').trim() || 'Member';
    },
    [bundle]
  );

  const getMemberAvatarFromBundle = useCallback(
    (uid: string) => {
      if (!bundle) return null;
      return (
        bundle.members.find((m) => m.user_id === uid)?.profile?.avatar_url ??
        bundle.historicalProfiles[uid]?.avatar_url ??
        null
      );
    },
    [bundle]
  );

  const availableCategories = useMemo<ExpenseCategoryId[]>(() => {
    if (!bundle) return [];
    return Array.from(new Set(bundle.expenses.map((e) => e.category)));
  }, [bundle]);

  const allActivityItems = useMemo<ActivityItem[]>(() => {
    if (!bundle) return [];
    const expItems: ActivityItem[] = bundle.expenses.map((expense) => ({
      kind: 'expense',
      date: expense.expense_date,
      createdAt: expense.created_at,
      expense,
    }));
    const setItems: ActivityItem[] = bundle.settlements.map((settlement) => ({
      kind: 'settlement',
      date: settlement.settled_at,
      createdAt: settlement.created_at,
      settlement,
    }));
    return [...expItems, ...setItems].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
    );
  }, [bundle]);

  const filteredActivityItems = useMemo<ActivityItem[]>(() => {
    const q = ledgerFilters.query.trim().toLowerCase();

    let minDate = '';
    let maxDate = '';
    if (
      ledgerFilters.datePreset === '7d' ||
      ledgerFilters.datePreset === '30d' ||
      ledgerFilters.datePreset === '90d'
    ) {
      const days =
        ledgerFilters.datePreset === '7d'
          ? 7
          : ledgerFilters.datePreset === '30d'
          ? 30
          : 90;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - days);
      minDate = cutoff.toISOString().slice(0, 10);
    } else if (ledgerFilters.datePreset === 'custom') {
      minDate = ledgerFilters.dateFrom;
      maxDate = ledgerFilters.dateTo;
    }

    return allActivityItems.filter((item) => {
      if (ledgerFilters.activityType === 'expenses' && item.kind !== 'expense') {
        return false;
      }
      if (ledgerFilters.activityType === 'settlements' && item.kind !== 'settlement') {
        return false;
      }

      if (minDate && item.date < minDate) return false;
      if (maxDate && item.date > maxDate) return false;

      if (item.kind === 'expense') {
        const exp = item.expense;
        if (ledgerFilters.category !== 'all' && exp.category !== ledgerFilters.category) {
          return false;
        }
        if (ledgerFilters.memberId !== 'all') {
          const mid = ledgerFilters.memberId;
          const inSplits = exp.splits?.some(
            (sp) =>
              sp.user_id === mid &&
              (Number(sp.paid_amount) > 0.005 || Number(sp.owed_amount) > 0.005)
          );
          if (exp.paid_by !== mid && !inSplits) {
            return false;
          }
        }
        if (q) {
          const payerName = getMemberNameFromBundle(exp.paid_by).toLowerCase();
          const splitNames = (exp.splits ?? [])
            .filter(
              (sp) => Number(sp.paid_amount) > 0.005 || Number(sp.owed_amount) > 0.005
            )
            .map((sp) => getMemberNameFromBundle(sp.user_id).toLowerCase())
            .join(' ');
          const haystack = `${exp.title} ${exp.notes ?? ''} ${payerName} ${splitNames}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      }

      // Settlement item
      if (ledgerFilters.category !== 'all') {
        return false;
      }
      const s = item.settlement;
      if (
        ledgerFilters.memberId !== 'all' &&
        s.from_user_id !== ledgerFilters.memberId &&
        s.to_user_id !== ledgerFilters.memberId
      ) {
        return false;
      }
      if (q) {
        const fromName = getMemberNameFromBundle(s.from_user_id).toLowerCase();
        const toName = getMemberNameFromBundle(s.to_user_id).toLowerCase();
        const haystack = `${fromName} ${toName} ${s.notes ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allActivityItems, ledgerFilters, getMemberNameFromBundle]);

  const groupedActivity = useMemo(() => {
    const sections: {
      date: string;
      dayExpenseBaseTotal: number;
      items: ActivityItem[];
    }[] = [];
    for (const item of filteredActivityItems) {
      const addBase =
        item.kind === 'expense' ? Number(item.expense.base_amount || 0) : 0;
      const last = sections[sections.length - 1];
      if (last && last.date === item.date) {
        last.items.push(item);
        last.dayExpenseBaseTotal += addBase;
      } else {
        sections.push({
          date: item.date,
          dayExpenseBaseTotal: addBase,
          items: [item],
        });
      }
    }
    return sections;
  }, [filteredActivityItems]);

  const matchingExpenseSubtotalBase = useMemo(
    () =>
      filteredActivityItems.reduce(
        (sum, item) =>
          item.kind === 'expense' ? sum + Number(item.expense.base_amount || 0) : sum,
        0
      ),
    [filteredActivityItems]
  );

  const formatDateHeader = (isoDate: string) => {
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    const dateObj = new Date(y, m - 1, d);
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(dateObj);
  };

  if (loading || !bundle || !profile) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <div className="h-14 rounded-xl bg-surface border border-border animate-pulse" />
        <div className="h-64 rounded-xl bg-surface border border-border animate-pulse" />
      </div>
    );
  }

  const { group, members, expenses, settlements, recurringExpenses, historicalProfiles } =
    bundle;
  const activeMemberIds = new Set(members.map((m) => m.user_id));
  const sidebarBalances = balances.filter((b) => activeMemberIds.has(b.userId));

  const shareableLink = `${window.location.origin}${window.location.pathname}#/join/${group.invite_code}`;

  const handleCopy = async (type: 'code' | 'link', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(type);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleSaveExpense = async (payload: SaveExpensePayload) => {
    await saveExpenseRecord(payload, isDemo);
    await loadBundle();
  };

  const handleConfirmDeleteExpense = async () => {
    if (!expenseToDelete) return;
    await deleteExpenseRecord(expenseToDelete.id, isDemo);
    await loadBundle();
  };

  const handleSaveSettlement = async (params: {
    id?: string;
    fromUserId: string;
    toUserId: string;
    amount: number;
    currency: string;
    exchangeRate: number;
    baseAmount: number;
    settledAt: string;
    notes: string;
  }) => {
    if (params.id) {
      await updateSettlementRecord(
        {
          id: params.id,
          fromUserId: params.fromUserId,
          toUserId: params.toUserId,
          amount: params.amount,
          currency: params.currency,
          exchangeRate: params.exchangeRate,
          baseAmount: params.baseAmount,
          settledAt: params.settledAt,
          notes: params.notes,
        },
        isDemo
      );
    } else {
      await createSettlementRecord(
        {
          groupId: group.id,
          createdBy: profile.id,
          ...params,
        },
        isDemo
      );
    }
    await loadBundle();
  };

  const handleConfirmDeleteSettlement = async () => {
    if (!settlementToDelete) return;
    await deleteSettlementRecord(settlementToDelete.id, isDemo);
    await loadBundle();
  };

  const handleSaveRecurringRule = async (payload: SaveRecurringRulePayload) => {
    await saveRecurringRuleRecord(payload, isDemo);
    await loadBundle();
  };

  const handleExportCsv = (scope: 'filtered' | 'full') => {
    const targetExpenses =
      scope === 'full'
        ? expenses
        : filteredActivityItems
            .filter((i): i is Extract<ActivityItem, { kind: 'expense' }> => i.kind === 'expense')
            .map((i) => i.expense);
    const targetSettlements =
      scope === 'full'
        ? settlements
        : filteredActivityItems
            .filter(
              (i): i is Extract<ActivityItem, { kind: 'settlement' }> =>
                i.kind === 'settlement'
            )
            .map((i) => i.settlement);

    const { csvContent, rowCount } = buildGroupSplitwiseCsv({
      group,
      members,
      historicalProfiles,
      expenses: targetExpenses,
      settlements: targetSettlements,
      categoryLabels: t.categories,
    });

    downloadGroupCsvFile(group.name, csvContent);
    showToast(formatText(t.groupSettings.exportedToast, { count: rowCount }));
  };

  const openSettleWithDebt = (debt?: SimplifiedDebt) => {
    setEditingSettlement(null);
    if (debt) {
      setPrefilledDebt(debt);
    } else {
      const myFirstDebt =
        simplifiedDebts.find((d) => d.fromUserId === profile.id) ??
        simplifiedDebts.find((d) => d.toUserId === profile.id) ??
        simplifiedDebts[0];
      setPrefilledDebt(myFirstDebt);
    }
    setSettleModalOpen(true);
  };

  const navItems: {
    id: GroupTab;
    label: string;
    count?: number;
    Icon: React.FC<{ size?: number; className?: string }>;
  }[] = [
    { id: 'expenses', label: t.nav.expenses, count: expenses.length, Icon: ReceiptListIcon },
    { id: 'balances', label: t.nav.balances, Icon: ScaleBalanceIcon },
    { id: 'analytics', label: t.nav.analytics, Icon: ChartPieIcon },
    {
      id: 'recurring',
      label: t.nav.recurring,
      count: recurringExpenses.length || undefined,
      Icon: RepeatRecurringIcon,
    },
  ];

  const isLedgerFiltered =
    Boolean(ledgerFilters.query.trim()) ||
    ledgerFilters.activityType !== 'all' ||
    ledgerFilters.category !== 'all' ||
    ledgerFilters.memberId !== 'all' ||
    ledgerFilters.datePreset !== 'all';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-28 sm:pb-16 space-y-6">
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 bottom-20 sm:bottom-6 z-50 w-[calc(100%-2rem)] max-w-sm rounded-xl bg-surface border border-border shadow-floating px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-medium text-fg animate-toast-in"
        >
          <span className="truncate">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-fg-muted hover:text-fg shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {/* Group Title & Grounded Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <Avatar name={group.name} shape="square" size="lg" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-fg truncate">
                {group.name}
              </h1>
              <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-surface-container text-fg-muted border border-border">
                {group.base_currency}
              </span>
            </div>
            {group.description && (
              <p className="text-xs text-fg-muted mt-0.5 line-clamp-1">
                {group.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setInviteModalOpen(true)}
            className="btn-secondary"
          >
            <ShareInviteIcon size={14} className="text-fg-muted" />
            <span>{t.group.invite}</span>
          </button>

          <button
            type="button"
            onClick={() => openSettleWithDebt(undefined)}
            className="btn-secondary"
          >
            <HandshakeSettleIcon size={14} className="text-fg-muted" />
            <span>{t.group.settleUp}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={manualRefreshing}
            title={t.group.refresh}
            aria-label={t.group.refresh}
            className="btn-secondary px-2.5"
          >
            <RefreshCwIcon
              size={15}
              className={`text-fg-muted ${manualRefreshing ? 'animate-spin' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            title={t.groupSettings.buttonLabel}
            aria-label={t.groupSettings.buttonLabel}
            className="btn-secondary px-2.5"
          >
            <SettingsGearIcon size={15} className="text-fg-muted" />
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingExpense(null);
              setExpenseModalOpen(true);
            }}
            className="hidden sm:inline-flex btn-primary"
          >
            <PlusIcon size={15} />
            <span>{t.group.addExpense}</span>
          </button>
        </div>
      </div>

      {/* Compact Side-by-Side Balance & Repayments Widget */}
      <div className="card px-3.5 sm:px-5 py-3 flex items-center gap-3.5 sm:gap-6 tabular-nums">
        {/* Left: Personal Net Balance */}
        <div className="pr-3.5 sm:pr-6 border-r border-border shrink-0 self-stretch flex flex-col justify-center">
          <div className="text-[11px] sm:text-xs text-fg-muted whitespace-nowrap">
            {myBalance > 0.005
              ? t.dashboard.youAreOwed
              : myBalance < -0.005
              ? t.dashboard.youOwe
              : t.nav.balances}
          </div>
          <div
            className={`text-lg sm:text-2xl font-semibold tracking-[-0.02em] mt-0.5 whitespace-nowrap ${
              myBalance > 0.005
                ? 'text-positive'
                : myBalance < -0.005
                ? 'text-negative'
                : 'text-fg'
            }`}
          >
            {myBalance > 0.005
              ? `+${formatCurrency(myBalance, group.base_currency, locale)}`
              : myBalance < -0.005
              ? `−${formatCurrency(Math.abs(myBalance), group.base_currency, locale)}`
              : t.dashboard.settledUp}
          </div>
        </div>

        {/* Right: Directly Adjacent Counterparty Breakdown */}
        <div className="flex-1 min-w-0">
          {headerDebts.length === 0 ? (
            <p className="text-xs text-fg-muted">{t.balances.allSettledDesc}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5">
              {headerDebts.map((debt, i) => {
                const involvesMe =
                  debt.toUserId === profile.id || debt.fromUserId === profile.id;
                const counterpartId =
                  debt.toUserId === profile.id ? debt.fromUserId : debt.toUserId;

                return (
                  <div
                    key={`${debt.fromUserId}-${debt.toUserId}-${i}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    {involvesMe ? (
                      <div className="flex items-center gap-1.5 min-w-0 text-fg">
                        <Avatar
                          name={getMemberNameFromBundle(counterpartId)}
                          avatarUrl={getMemberAvatarFromBundle(counterpartId)}
                          size="xs"
                        />
                        <span className="font-medium truncate">
                          {getMemberNameFromBundle(counterpartId).split(' ')[0]}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 min-w-0 text-fg">
                        <Avatar
                          name={getMemberNameFromBundle(debt.fromUserId)}
                          avatarUrl={getMemberAvatarFromBundle(debt.fromUserId)}
                          size="xs"
                        />
                        <span className="font-medium truncate">
                          {getMemberNameFromBundle(debt.fromUserId).split(' ')[0]}
                        </span>
                        <ArrowRightIcon size={11} className="text-fg-subtle shrink-0" />
                        <span className="font-medium truncate">
                          {getMemberNameFromBundle(debt.toUserId).split(' ')[0]}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      <span
                        className={`font-semibold ${
                          debt.toUserId === profile.id
                            ? 'text-positive'
                            : debt.fromUserId === profile.id
                            ? 'text-negative'
                            : 'text-fg'
                        }`}
                      >
                        {formatCurrency(debt.amount, group.base_currency, locale)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openSettleWithDebt(debt)}
                        className="px-2 py-0.5 rounded bg-surface-container hover:bg-surface-high border border-border text-[11px] font-medium text-fg transition-colors"
                      >
                        {t.balances.settleBtn}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Desktop Underline Tab Bar */}
      <div className="hidden sm:flex items-center gap-6 border-b border-border">
        {navItems.map(({ id, label, count }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`relative pb-3 text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
                active ? 'text-fg' : 'text-fg-muted hover:text-fg'
              }`}
            >
              <span>{label}</span>
              {typeof count === 'number' && (
                <span className="px-1.5 py-0.2 rounded text-[11px] bg-surface-container text-fg-muted tabular-nums">
                  {count}
                </span>
              )}
              {active && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-primary rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      {activeTab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Cols: Search/Filter Bar + Chronological Ledger */}
          <div className="lg:col-span-8 space-y-5">
            <LedgerFilterBar
              filters={ledgerFilters}
              onChange={setLedgerFilters}
              availableCategories={availableCategories}
              members={members}
              baseCurrency={group.base_currency}
              hasAnyActivity={allActivityItems.length > 0}
              matchingItemCount={filteredActivityItems.length}
              matchingExpenseSubtotalBase={matchingExpenseSubtotalBase}
              onExportCsv={() =>
                handleExportCsv(isLedgerFiltered ? 'filtered' : 'full')
              }
            />

            {allActivityItems.length === 0 ? (
              <div className="card p-10 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-lg bg-surface-container border border-border text-fg-muted flex items-center justify-center mx-auto">
                  <ReceiptListIcon size={18} />
                </div>
                <h2 className="text-sm font-semibold text-fg">
                  {t.group.noActivityTitle}
                </h2>
                <p className="text-xs text-fg-muted max-w-xs mx-auto leading-relaxed">
                  {t.group.noActivityDesc}
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingExpense(null);
                      setExpenseModalOpen(true);
                    }}
                    className="btn-primary"
                  >
                    <PlusIcon size={15} />
                    <span>{t.group.addExpense}</span>
                  </button>
                </div>
              </div>
            ) : groupedActivity.length === 0 ? (
              <div className="card p-10 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-lg bg-surface-container border border-border text-fg-muted flex items-center justify-center mx-auto">
                  <SearchIcon size={17} />
                </div>
                <h2 className="text-sm font-semibold text-fg">
                  {t.ledgerFilter.noMatchesTitle}
                </h2>
                <p className="text-xs text-fg-muted max-w-xs mx-auto leading-relaxed">
                  {t.ledgerFilter.noMatchesDesc}
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setLedgerFilters({ ...DEFAULT_LEDGER_FILTERS })}
                    className="btn-secondary h-8 text-xs"
                  >
                    {t.ledgerFilter.clearBtn}
                  </button>
                </div>
              </div>
            ) : (
              groupedActivity.map((section) => (
                <section key={section.date} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 px-1 tabular-nums">
                    <h2 className="text-xs font-semibold text-fg-muted capitalize">
                      {formatDateHeader(section.date)}
                    </h2>
                    {section.dayExpenseBaseTotal > 0.005 && (
                      <span className="text-[11px] font-medium text-fg-subtle">
                        {formatCurrency(
                          section.dayExpenseBaseTotal,
                          group.base_currency,
                          locale
                        )}
                      </span>
                    )}
                  </div>

                  <div className="card list-divide overflow-hidden">
                    {section.items.map((item) => {
                      if (item.kind === 'settlement') {
                        const s = item.settlement;
                        const fromName = getMemberNameFromBundle(s.from_user_id);
                        const toName = getMemberNameFromBundle(s.to_user_id);
                        return (
                          <div
                            key={`set-${s.id}`}
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                              setSelectedDetail({ kind: 'settlement', settlement: s })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedDetail({ kind: 'settlement', settlement: s });
                              }
                            }}
                            className="px-4 py-3.5 flex items-center justify-between gap-3 group hover:bg-surface-container transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-lg bg-positive-bg text-positive flex items-center justify-center shrink-0">
                                <HandshakeSettleIcon size={16} />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-fg truncate">
                                  {formatText(t.group.paidTo, {
                                    from: fromName,
                                    to: toName,
                                  })}
                                </p>
                                <p className="text-xs text-fg-muted truncate">
                                  {t.group.settlementRecord}
                                  {s.notes ? ` · ${s.notes}` : ''}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 tabular-nums">
                              <div className="text-right">
                                <p className="text-sm font-semibold text-positive">
                                  {formatCurrency(
                                    s.base_amount,
                                    group.base_currency,
                                    locale
                                  )}
                                </p>
                                {s.currency !== group.base_currency && (
                                  <p className="text-[11px] text-fg-muted">
                                    {formatCurrency(s.amount, s.currency, locale)}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingSettlement(s);
                                    setSettleModalOpen(true);
                                  }}
                                  title={t.group.edit}
                                  className="w-7 h-7 rounded-md flex items-center justify-center text-fg-subtle hover:text-fg hover:bg-surface-container transition-colors"
                                >
                                  <EditPencilIcon size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSettlementToDelete(s);
                                  }}
                                  title={t.group.delete}
                                  className="w-7 h-7 rounded-md flex items-center justify-center text-fg-subtle hover:text-negative hover:bg-negative-bg transition-colors"
                                >
                                  <TrashIcon size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      const exp = item.expense;
                      const cat = getCategoryMeta(exp.category);
                      const CatIcon = cat.Icon;
                      const payersCount =
                        exp.splits?.filter((sp) => Number(sp.paid_amount) > 0).length ?? 1;
                      const mySplit = exp.splits?.find((sp) => sp.user_id === profile.id);
                      const myPaidBase = Number(mySplit?.paid_base_amount ?? 0);
                      const myOwedBase = Number(mySplit?.owed_base_amount ?? 0);
                      const myDelta = myPaidBase - myOwedBase;
                      const isInvolved = myOwedBase > 0.005 || myPaidBase > 0.005;

                      return (
                        <div
                          key={`exp-${exp.id}`}
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            setSelectedDetail({ kind: 'expense', expense: exp })
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedDetail({ kind: 'expense', expense: exp });
                            }
                          }}
                          className="px-4 py-3.5 flex items-center justify-between gap-3 group hover:bg-surface-container transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              style={{ backgroundColor: cat.bgSoft, color: cat.color }}
                              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                            >
                              <CatIcon size={17} />
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h3 className="text-sm font-medium text-fg truncate">
                                  {exp.title}
                                </h3>
                                {exp.recurring_expense_id && (
                                  <RepeatRecurringIcon
                                    size={12}
                                    className="text-fg-subtle shrink-0"
                                  />
                                )}
                              </div>

                              <p className="text-xs text-fg-muted truncate">
                                {exp.is_multi_payer && payersCount > 1
                                  ? formatText(t.group.paidByMultiple, {
                                      count: payersCount,
                                    })
                                  : formatText(t.group.paidBy, {
                                      name: getMemberNameFromBundle(exp.paid_by),
                                    })}
                                {exp.currency !== group.base_currency
                                  ? ` · ${formatCurrency(exp.amount, exp.currency, locale)}`
                                  : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 tabular-nums">
                            <div className="text-right">
                              <div className="text-sm font-semibold text-fg">
                                {formatCurrency(
                                  exp.base_amount,
                                  group.base_currency,
                                  locale
                                )}
                              </div>
                              {myDelta > 0.005 ? (
                                <div className="text-[11px] font-medium text-positive">
                                  +{formatCurrency(myDelta, group.base_currency, locale)}
                                </div>
                              ) : myDelta < -0.005 ? (
                                <div className="text-[11px] font-medium text-negative">
                                  −
                                  {formatCurrency(
                                    Math.abs(myDelta),
                                    group.base_currency,
                                    locale
                                  )}
                                </div>
                              ) : isInvolved ? (
                                <div className="text-[11px] text-fg-muted">
                                  {formatText(t.group.settledShare, {
                                    amount: formatCurrency(
                                      myOwedBase,
                                      group.base_currency,
                                      locale
                                    ),
                                  })}
                                </div>
                              ) : (
                                <div className="text-[11px] text-fg-subtle">
                                  {t.group.notInvolved}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingExpense(exp);
                                  setExpenseModalOpen(true);
                                }}
                                title={t.group.edit}
                                className="w-7 h-7 rounded-md flex items-center justify-center text-fg-subtle hover:text-fg hover:bg-surface-container transition-colors"
                              >
                                <EditPencilIcon size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpenseToDelete(exp);
                                }}
                                title={t.group.delete}
                                className="w-7 h-7 rounded-md flex items-center justify-center text-fg-subtle hover:text-negative hover:bg-negative-bg transition-colors"
                              >
                                <TrashIcon size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>

          {/* Right 4 Cols: Contextual Group Sidebar (Members & Invite Code) */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="card p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-fg-muted">
                  {t.group.membersLabel} ({members.length})
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy('code', group.invite_code)}
                  className="inline-flex items-center gap-1 text-xs font-mono text-fg-muted hover:text-fg transition-colors"
                  title={t.group.copyCode}
                >
                  <span>{group.invite_code}</span>
                  {copiedField === 'code' ? (
                    <CheckIcon size={12} />
                  ) : (
                    <CopyIcon size={12} />
                  )}
                </button>
              </div>

              <div className="space-y-2 tabular-nums">
                {sidebarBalances.map((b) => {
                  const name = getMemberNameFromBundle(b.userId);
                  return (
                    <div
                      key={b.userId}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar
                          name={name}
                          avatarUrl={getMemberAvatarFromBundle(b.userId)}
                          size="xs"
                        />
                        <span className="text-fg truncate">{name}</span>
                      </div>
                      <span
                        className={`font-medium shrink-0 ${
                          b.netBalance > 0.005
                            ? 'text-positive'
                            : b.netBalance < -0.005
                            ? 'text-negative'
                            : 'text-fg-subtle'
                        }`}
                      >
                        {b.netBalance > 0.005 ? '+' : ''}
                        {formatCurrency(b.netBalance, group.base_currency, locale)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}

      {activeTab === 'balances' && (
        <BalancesTab
          baseCurrency={group.base_currency}
          members={members}
          historicalProfiles={historicalProfiles}
          balances={balances}
          simplifiedDebts={simplifiedDebts}
          onTriggerSettle={openSettleWithDebt}
        />
      )}

      {activeTab === 'analytics' && (
        <AnalyticsTab
          baseCurrency={group.base_currency}
          expenses={expenses}
          members={members}
        />
      )}

      {activeTab === 'recurring' && (
        <RecurringTab
          baseCurrency={group.base_currency}
          recurringExpenses={recurringExpenses}
          members={members}
          historicalProfiles={historicalProfiles}
          onAddRule={() => {
            setEditingRecurringRule(null);
            setRecurringModalOpen(true);
          }}
          onEditRule={(rule) => {
            setEditingRecurringRule(rule);
            setRecurringModalOpen(true);
          }}
          onToggleActive={async (id, next) => {
            await toggleRecurringRule(id, next, isDemo);
            await loadBundle();
          }}
          onDelete={async (id) => {
            await deleteRecurringRule(id, isDemo);
            await loadBundle();
          }}
        />
      )}

      {/* Mobile Ergonomic Bottom Bar + Quick Add Expense Button */}
      <button
        type="button"
        onClick={() => {
          setEditingExpense(null);
          setExpenseModalOpen(true);
        }}
        aria-label={t.group.addExpense}
        className="sm:hidden fixed right-4 bottom-20 z-30 h-11 px-4 rounded-full bg-primary text-primary-fg shadow-fab inline-flex items-center gap-1.5 text-xs font-medium"
      >
        <PlusIcon size={16} />
        <span>{t.group.addExpense}</span>
      </button>

      <nav className="sm:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-safe">
        <div className="grid grid-cols-4 h-14">
          {navItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-primary' : 'text-fg-muted'
                }`}
              >
                <Icon size={18} />
                <span className="text-[11px] font-medium">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <ExpenseDetailModal
        detail={selectedDetail}
        onClose={() => setSelectedDetail(null)}
        baseCurrency={group.base_currency}
        members={members}
        historicalProfiles={historicalProfiles}
        onEditExpense={(exp) => {
          setEditingExpense(exp);
          setExpenseModalOpen(true);
        }}
        onDeleteExpense={(exp) => setExpenseToDelete(exp)}
        onEditSettlement={(s) => {
          setEditingSettlement(s);
          setSettleModalOpen(true);
        }}
        onDeleteSettlement={(s) => setSettlementToDelete(s)}
      />

      <ExpenseModal
        open={expenseModalOpen}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        groupId={group.id}
        baseCurrency={group.base_currency}
        currentUserId={profile.id}
        members={members}
        editingExpense={editingExpense}
        onSave={handleSaveExpense}
      />

      <SettleUpModal
        open={settleModalOpen}
        onClose={() => {
          setSettleModalOpen(false);
          setEditingSettlement(null);
        }}
        baseCurrency={group.base_currency}
        members={members}
        editingSettlement={editingSettlement}
        initialFromUserId={prefilledDebt?.fromUserId}
        initialToUserId={prefilledDebt?.toUserId}
        initialAmount={prefilledDebt?.amount}
        onConfirm={handleSaveSettlement}
      />

      <RecurringRuleModal
        open={recurringModalOpen}
        onClose={() => {
          setRecurringModalOpen(false);
          setEditingRecurringRule(null);
        }}
        groupId={group.id}
        baseCurrency={group.base_currency}
        currentUserId={profile.id}
        members={members}
        editingRule={editingRecurringRule}
        onSave={handleSaveRecurringRule}
      />

      <GroupSettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        group={group}
        members={members}
        balances={balances}
        currentUserId={profile.id}
        hasActivity={expenses.length > 0 || settlements.length > 0}
        onSaveDetails={async (params) => {
          await updateGroupDetails({ groupId: group.id, ...params }, isDemo);
          await loadBundle();
          showToast(t.groupSettings.savedToast);
        }}
        onRegenerateInvite={async () => {
          const next = await regenerateGroupInviteCode(group.id, isDemo);
          await loadBundle();
          showToast(t.groupSettings.regeneratedToast);
          return next;
        }}
        onRemoveMember={async (targetUserId, targetName) => {
          await leaveOrRemoveGroupMember({ groupId: group.id, targetUserId }, isDemo);
          await loadBundle();
          showToast(formatText(t.groupSettings.memberRemovedToast, { name: targetName }));
        }}
        onLeaveGroup={async () => {
          await leaveOrRemoveGroupMember(
            { groupId: group.id, targetUserId: profile.id },
            isDemo
          );
          navigate('/', { replace: true });
        }}
        onDeleteGroup={async () => {
          await deleteGroupRecord(group.id, isDemo);
          navigate('/', { replace: true });
        }}
        onExportFullCsv={() => handleExportCsv('full')}
      />

      <ConfirmModal
        open={Boolean(expenseToDelete)}
        onClose={() => setExpenseToDelete(null)}
        title={t.confirmModal.deleteExpenseTitle}
        description={formatText(t.confirmModal.deleteExpenseDesc, {
          title: expenseToDelete?.title ?? '',
        })}
        confirmLabel={t.group.delete}
        tone="danger"
        onConfirm={handleConfirmDeleteExpense}
      />

      <ConfirmModal
        open={Boolean(settlementToDelete)}
        onClose={() => setSettlementToDelete(null)}
        title={t.confirmModal.deleteSettlementTitle}
        description={t.confirmModal.deleteSettlementDesc}
        confirmLabel={t.group.delete}
        tone="danger"
        onConfirm={handleConfirmDeleteSettlement}
      />

      <ModalSheet
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title={t.group.inviteModalTitle}
        subtitle={t.group.inviteModalDesc}
      >
        <div className="space-y-4">
          <div className="card-muted p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-fg-muted">{t.group.inviteCode}</p>
              <p className="text-base font-semibold tracking-widest text-fg mt-0.5 font-mono">
                {group.invite_code}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy('code', group.invite_code)}
              className="btn-secondary h-8 text-xs"
            >
              {copiedField === 'code' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
              <span>{copiedField === 'code' ? t.group.copied : t.group.copyCode}</span>
            </button>
          </div>

          <div className="space-y-2">
            <label className="field-label">{t.group.inviteLink}</label>
            <p className="text-xs text-fg-muted break-all font-mono p-3 rounded-lg bg-surface-container border border-border">
              {shareableLink}
            </p>
            <button
              type="button"
              onClick={() => void handleCopy('link', shareableLink)}
              className="btn-primary w-full"
            >
              {copiedField === 'link' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
              <span>{copiedField === 'link' ? t.group.copied : t.group.copyLink}</span>
            </button>
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};
