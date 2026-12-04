import { getCategoryLabel } from '../icons/categories';
import type {
  Expense,
  Group,
  GroupMember,
  Profile,
  Settlement,
} from '../types/models';
import { roundMoney } from './currency';
import { calculateMemberBalances } from './debtSimplifier';

function escapeCsvCell(raw: string): string {
  const str = String(raw ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function cleanDisplayName(raw?: string): string {
  return raw?.replace(/\(.*?\)/g, '').trim() || 'Member';
}

export interface ExportGroupCsvParams {
  group: Group;
  members: GroupMember[];
  historicalProfiles: Record<string, Profile>;
  expenses: Expense[];
  settlements: Settlement[];
  categoryLabels: Record<string, string>;
}

export function buildGroupSplitwiseCsv(params: ExportGroupCsvParams): {
  csvContent: string;
  rowCount: number;
} {
  const {
    group,
    members,
    historicalProfiles,
    expenses,
    settlements,
    categoryLabels,
  } = params;

  // Collect ordered member userIds: active group members first, then any historical participants
  const orderedUserIds: string[] = [];
  const seen = new Set<string>();

  for (const m of members) {
    if (!seen.has(m.user_id)) {
      seen.add(m.user_id);
      orderedUserIds.push(m.user_id);
    }
  }

  for (const exp of expenses) {
    if (exp.paid_by && !seen.has(exp.paid_by)) {
      seen.add(exp.paid_by);
      orderedUserIds.push(exp.paid_by);
    }
    for (const sp of exp.splits ?? []) {
      if (sp.user_id && !seen.has(sp.user_id)) {
        seen.add(sp.user_id);
        orderedUserIds.push(sp.user_id);
      }
    }
  }

  for (const set of settlements) {
    if (set.from_user_id && !seen.has(set.from_user_id)) {
      seen.add(set.from_user_id);
      orderedUserIds.push(set.from_user_id);
    }
    if (set.to_user_id && !seen.has(set.to_user_id)) {
      seen.add(set.to_user_id);
      orderedUserIds.push(set.to_user_id);
    }
  }

  const getName = (uid: string) => {
    const activeMember = members.find((m) => m.user_id === uid);
    return cleanDisplayName(
      activeMember?.profile?.full_name ?? historicalProfiles[uid]?.full_name
    );
  };

  // Deduplicate column headers if two members share the exact same display name
  const nameCounts = new Map<string, number>();
  const memberHeaders = orderedUserIds.map((uid) => {
    const base = getName(uid);
    const count = (nameCounts.get(base) ?? 0) + 1;
    nameCounts.set(base, count);
    return count > 1 ? `${base} (${count})` : base;
  });

  const headerRow = [
    'Date',
    'Description',
    'Category',
    'Cost',
    'Currency',
    ...memberHeaders,
  ];

  type TimelineEntry =
    | { kind: 'expense'; date: string; createdAt: string; expense: Expense }
    | { kind: 'settlement'; date: string; createdAt: string; settlement: Settlement };

  const timeline: TimelineEntry[] = [
    ...expenses.map((expense) => ({
      kind: 'expense' as const,
      date: expense.expense_date,
      createdAt: expense.created_at,
      expense,
    })),
    ...settlements.map((settlement) => ({
      kind: 'settlement' as const,
      date: settlement.settled_at,
      createdAt: settlement.created_at,
      settlement,
    })),
  ].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
  );

  const lines: string[][] = [headerRow];

  for (const entry of timeline) {
    if (entry.kind === 'settlement') {
      const s = entry.settlement;
      const fromName = getName(s.from_user_id);
      const toName = getName(s.to_user_id);
      const desc = `${fromName} paid ${toName}`;
      const amt = roundMoney(Number(s.amount || 0));

      const deltas = orderedUserIds.map((uid) => {
        if (uid === s.from_user_id) return amt.toFixed(2);
        if (uid === s.to_user_id) return (-amt).toFixed(2);
        return '0.00';
      });

      lines.push([
        s.settled_at,
        desc,
        'Payment',
        amt.toFixed(2),
        s.currency,
        ...deltas,
      ]);
    } else {
      const exp = entry.expense;
      const splits = exp.splits ?? [];
      const catLabel = getCategoryLabel(exp.category, categoryLabels);
      const amt = roundMoney(Number(exp.amount || 0));

      const deltas = orderedUserIds.map((uid) => {
        const sp = splits.find((item) => item.user_id === uid);
        const paid =
          splits.length > 0
            ? Number(sp?.paid_amount ?? 0)
            : uid === exp.paid_by
            ? amt
            : 0;
        const owed = Number(sp?.owed_amount ?? 0);
        const delta = roundMoney(paid - owed);
        return (Object.is(delta, -0) ? 0 : delta).toFixed(2);
      });

      lines.push([
        exp.expense_date,
        exp.title,
        catLabel,
        amt.toFixed(2),
        exp.currency,
        ...deltas,
      ]);
    }
  }

  // Append Splitwise-style "Total balance" summary row in group base currency
  const balances = calculateMemberBalances(orderedUserIds, expenses, settlements);
  const balanceMap = new Map(balances.map((b) => [b.userId, b.netBalance]));
  const todayIso = new Date().toISOString().slice(0, 10);

  lines.push([
    todayIso,
    'Total balance',
    '',
    '',
    group.base_currency,
    ...orderedUserIds.map((uid) => {
      const net = roundMoney(balanceMap.get(uid) ?? 0);
      return (Object.is(net, -0) ? 0 : net).toFixed(2);
    }),
  ]);

  const csvBody = lines
    .map((cols) => cols.map(escapeCsvCell).join(','))
    .join('\r\n');

  return {
    csvContent: `\uFEFF${csvBody}\r\n`,
    rowCount: timeline.length,
  };
}

export function downloadGroupCsvFile(filenameBase: string, csvContent: string): void {
  const safeSlug =
    filenameBase
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Quota_Export';
  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `${safeSlug}_${datePart}.csv`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
