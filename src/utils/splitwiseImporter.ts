import type { ExpenseCategoryId, ExpenseSplit } from '../types/models';
import { roundMoney } from './currency';
import { getTodayIsoDate } from './recurringEngine';

export interface ParsedSplitwiseRow {
  rowNumber: number;
  kind: 'expense' | 'settlement';
  date: string; // YYYY-MM-DD
  title: string;
  rawCategory: string;
  category: ExpenseCategoryId;
  amount: number;
  currency: string;
  /** Net delta per CSV member column (paid - owed) */
  memberDeltas: number[];
}

export interface SplitwiseParseResult {
  memberColumns: string[];
  rows: ParsedSplitwiseRow[];
  detectedCurrencies: string[];
  dominantCurrency: string;
  expenseCount: number;
  settlementCount: number;
  skippedRows: number;
}

export interface ReadyImportExpense {
  paidBy: string;
  title: string;
  notes: string;
  category: ExpenseCategoryId;
  amount: number;
  currency: string;
  exchangeRate: number;
  baseAmount: number;
  expenseDate: string;
  isMultiPayer: boolean;
  splits: ExpenseSplit[];
}

export interface ReadyImportSettlement {
  fromUserId: string;
  toUserId: string;
  amount: number;
  currency: string;
  exchangeRate: number;
  baseAmount: number;
  settledAt: string;
  notes: string;
}

const SUMMARY_DESCRIPTIONS = new Set([
  'total balance',
  'saldo totale',
  'totale',
  'solde total',
  'gesamtsaldo',
  'balance total',
]);

/**
 * Parses a single CSV line respecting quoted fields and escaped double quotes.
 */
function parseCsvLine(line: string, delimiter: ',' | ';'): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(headerLine: string): ',' | ';' {
  const commas = (headerLine.match(/,/g) ?? []).length;
  const semis = (headerLine.match(/;/g) ?? []).length;
  return semis > commas ? ';' : ',';
}

function parseNumericCell(raw: string | undefined, delimiter: ',' | ';'): number {
  if (!raw) return 0;
  let cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return 0;
  // In semicolon-separated European CSVs, decimals often use comma (e.g. "12,50")
  if (delimiter === ';' && cleaned.includes(',') && !cleaned.includes('.')) {
    cleaned = cleaned.replace(',', '.');
  } else {
    cleaned = cleaned.replace(/,/g, '');
  }
  cleaned = cleaned.replace(/[^0-9.+-]/g, '');
  const val = Number.parseFloat(cleaned);
  return Number.isFinite(val) ? val : 0;
}

function normalizeSplitwiseDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ISO YYYY-MM-DD (standard Splitwise format) or YYYY/MM/DD
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const [, first, second, y] = dmyMatch;
    const n1 = Number(first);
    const n2 = Number(second);
    // If second > 12 it's MM/DD/YYYY, otherwise assume DD/MM/YYYY
    const day = n2 > 12 ? second : first;
    const month = n2 > 12 ? first : second;
    if (n1 >= 1 && n2 >= 1) {
      return `${y}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }

  return null;
}

export function mapSplitwiseCategory(rawCategory: string): ExpenseCategoryId {
  const c = rawCategory.trim().toLowerCase();
  if (!c) return 'other';

  if (
    c.includes('dining') ||
    c.includes('restaurant') ||
    c.includes('ristor') ||
    c.includes('food') ||
    c.includes('cibo') ||
    c.includes('liquor') ||
    c.includes('bar')
  ) {
    return 'food';
  }
  if (c.includes('grocer') || c.includes('alimentar') || c.includes('spesa') || c.includes('supermerc')) {
    return 'groceries';
  }
  if (
    c.includes('taxi') ||
    c.includes('train') ||
    c.includes('treno') ||
    c.includes('bus') ||
    c.includes('car') ||
    c.includes('auto') ||
    c.includes('gas/fuel') ||
    c.includes('carburan') ||
    c.includes('benzina') ||
    c.includes('parking') ||
    c.includes('parchegg') ||
    c.includes('trasport') ||
    c.includes('transport') ||
    c.includes('bicycle')
  ) {
    return 'transport';
  }
  if (
    c.includes('hotel') ||
    c.includes('lodging') ||
    c.includes('rent') ||
    c.includes('affitto') ||
    c.includes('mortgage') ||
    c.includes('mutuo') ||
    c.includes('allogg') ||
    c.includes('household') ||
    c.includes('casa')
  ) {
    return 'accommodation';
  }
  if (
    c.includes('electric') ||
    c.includes('luce') ||
    c.includes('heat') ||
    c.includes('water') ||
    c.includes('acqua') ||
    c.includes('internet') ||
    c.includes('phone') ||
    c.includes('tv') ||
    c.includes('trash') ||
    c.includes('utilit') ||
    c.includes('bollett') ||
    c.includes('utenze')
  ) {
    return 'utilities';
  }
  if (
    c.includes('movie') ||
    c.includes('cinema') ||
    c.includes('music') ||
    c.includes('game') ||
    c.includes('gioch') ||
    c.includes('sport') ||
    c.includes('entertain') ||
    c.includes('leisure') ||
    c.includes('tempo libero') ||
    c.includes('svago')
  ) {
    return 'entertainment';
  }
  if (
    c.includes('cloth') ||
    c.includes('abbigliam') ||
    c.includes('electronic') ||
    c.includes('furniture') ||
    c.includes('shop') ||
    c.includes('acquist')
  ) {
    return 'shopping';
  }
  if (
    c.includes('medical') ||
    c.includes('medic') ||
    c.includes('doctor') ||
    c.includes('farmac') ||
    c.includes('salute') ||
    c.includes('health')
  ) {
    return 'health';
  }
  if (c.includes('plane') || c.includes('aereo') || c.includes('volo') || c.includes('travel') || c.includes('viagg')) {
    return 'travel';
  }
  if (c.includes('educat') || c.includes('istruz') || c.includes('studio') || c.includes('scuola')) {
    return 'education';
  }
  if (c.includes('gift') || c.includes('regal')) {
    return 'gifts';
  }
  return 'other';
}

function isSettlementRow(
  rawCategory: string,
  description: string,
  cost: number,
  deltas: number[]
): boolean {
  const cat = rawCategory.trim().toLowerCase();
  const isPaymentCategory = cat === 'payment' || cat === 'pagamento' || cat === 'rimborso';
  const isPaidDesc = /^.+\s+(paid|ha pagato|pagato a)\s+.+$/i.test(description.trim());

  if (!isPaymentCategory && !isPaidDesc) return false;

  const pos = deltas.filter((d) => d > 0.005);
  const neg = deltas.filter((d) => d < -0.005);
  return (
    pos.length === 1 &&
    neg.length === 1 &&
    Math.abs(pos[0] - cost) <= 0.05 &&
    Math.abs(Math.abs(neg[0]) - cost) <= 0.05
  );
}

/**
 * Parses a Splitwise CSV export text into structured rows and member columns.
 */
export function parseSplitwiseCsv(csvText: string): SplitwiseParseResult {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const rawLines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length < 2) {
    throw new Error('CSV_EMPTY');
  }

  const delimiter = detectDelimiter(rawLines[0]);
  const headerCells = parseCsvLine(rawLines[0], delimiter);

  // Splitwise CSV always has: [0]=Date, [1]=Description, [2]=Category, [3]=Cost, [4]=Currency, [5..]=Members
  if (headerCells.length < 6) {
    throw new Error('CSV_INVALID_FORMAT');
  }

  const memberColumns = headerCells.slice(5).map((name, idx) => name || `Member ${idx + 1}`);
  const rows: ParsedSplitwiseRow[] = [];
  const currencyFreq = new Map<string, number>();
  let skippedRows = 0;

  for (let lineIdx = 1; lineIdx < rawLines.length; lineIdx += 1) {
    const cells = parseCsvLine(rawLines[lineIdx], delimiter);
    if (cells.length < 5) {
      skippedRows += 1;
      continue;
    }

    const rawDate = cells[0] ?? '';
    const rawDesc = cells[1] ?? '';
    const rawCategory = cells[2] ?? '';
    const cost = roundMoney(Math.abs(parseNumericCell(cells[3], delimiter)));
    const currency = (cells[4] ?? 'EUR').trim().toUpperCase() || 'EUR';

    // Skip Splitwise's trailing "Total balance" / "Saldo totale" summary line
    if (SUMMARY_DESCRIPTIONS.has(rawDesc.trim().toLowerCase())) {
      continue;
    }

    const isoDate = normalizeSplitwiseDate(rawDate);
    if (!isoDate || cost <= 0) {
      skippedRows += 1;
      continue;
    }

    const memberDeltas = memberColumns.map((_, mIdx) =>
      roundMoney(parseNumericCell(cells[5 + mIdx], delimiter))
    );

    // Skip rows where nobody in the group was involved at all
    const hasNonZeroDelta = memberDeltas.some((d) => Math.abs(d) > 0.005);
    if (!hasNonZeroDelta) {
      skippedRows += 1;
      continue;
    }

    const settlement = isSettlementRow(rawCategory, rawDesc, cost, memberDeltas);
    currencyFreq.set(currency, (currencyFreq.get(currency) ?? 0) + 1);

    rows.push({
      rowNumber: lineIdx + 1,
      kind: settlement ? 'settlement' : 'expense',
      date: isoDate || getTodayIsoDate(),
      title: rawDesc.trim() || 'Splitwise',
      rawCategory,
      category: mapSplitwiseCategory(rawCategory),
      amount: cost,
      currency,
      memberDeltas,
    });
  }

  if (rows.length === 0) {
    throw new Error('CSV_NO_VALID_ROWS');
  }

  let dominantCurrency = 'EUR';
  let bestCount = -1;
  for (const [cur, count] of currencyFreq.entries()) {
    if (count > bestCount) {
      bestCount = count;
      dominantCurrency = cur;
    }
  }

  return {
    memberColumns,
    rows,
    detectedCurrencies: Array.from(currencyFreq.keys()),
    dominantCurrency,
    expenseCount: rows.filter((r) => r.kind === 'expense').length,
    settlementCount: rows.filter((r) => r.kind === 'settlement').length,
    skippedRows,
  };
}

/**
 * Converts parsed Splitwise rows + column->userId mapping + currency exchange rates
 * into normalized EquiSplit expenses and settlements with exact cent preservation.
 */
export function buildMappedImportRecords(params: {
  parsed: SplitwiseParseResult;
  columnToUserId: Record<number, string>;
  baseCurrency: string;
  ratesToBase: Record<string, number>;
}): {
  expenses: ReadyImportExpense[];
  settlements: ReadyImportSettlement[];
} {
  const { parsed, columnToUserId, baseCurrency, ratesToBase } = params;
  const expenses: ReadyImportExpense[] = [];
  const settlements: ReadyImportSettlement[] = [];

  for (const row of parsed.rows) {
    const rate =
      row.currency === baseCurrency
        ? 1
        : Math.max(0.000001, ratesToBase[row.currency] ?? 1);
    const baseAmount = roundMoney(row.amount * rate);

    if (row.kind === 'settlement') {
      const fromIdx = row.memberDeltas.findIndex((d) => d > 0.005);
      const toIdx = row.memberDeltas.findIndex((d) => d < -0.005);
      const fromUserId = fromIdx >= 0 ? columnToUserId[fromIdx] : undefined;
      const toUserId = toIdx >= 0 ? columnToUserId[toIdx] : undefined;

      if (fromUserId && toUserId && fromUserId !== toUserId) {
        settlements.push({
          fromUserId,
          toUserId,
          amount: row.amount,
          currency: row.currency,
          exchangeRate: rate,
          baseAmount,
          settledAt: row.date,
          notes: 'Importato da Splitwise',
        });
      }
      continue;
    }

    // Reconstruct paid & owed per CSV column from Splitwise net deltas (paid - owed = delta)
    const posSum = row.memberDeltas.reduce((s, d) => (d > 0 ? s + d : s), 0);
    const payerSelfOwedPool = Math.max(0, row.amount - posSum);

    // Aggregate per mapped EquiSplit userId (so mapping 2 CSV columns to 1 user works cleanly)
    const perUser = new Map<string, { paid: number; owed: number }>();

    row.memberDeltas.forEach((delta, colIdx) => {
      const targetUserId = columnToUserId[colIdx];
      if (!targetUserId) return;

      let colPaid = 0;
      let colOwed = 0;
      if (delta > 0.0001) {
        const shareOfPool = posSum > 0 ? payerSelfOwedPool * (delta / posSum) : 0;
        colOwed = shareOfPool;
        colPaid = delta + shareOfPool;
      } else if (delta < -0.0001) {
        colPaid = 0;
        colOwed = Math.abs(delta);
      }

      if (colPaid > 0 || colOwed > 0) {
        const prev = perUser.get(targetUserId) ?? { paid: 0, owed: 0 };
        prev.paid += colPaid;
        prev.owed += colOwed;
        perUser.set(targetUserId, prev);
      }
    });

    const entries = Array.from(perUser.entries());
    if (entries.length === 0) continue;

    // Normalize cent totals cleanly to match row.amount and baseAmount
    const rawPaidSum = entries.reduce((s, [, v]) => s + v.paid, 0) || 1;
    const rawOwedSum = entries.reduce((s, [, v]) => s + v.owed, 0) || 1;

    let primaryPayer = entries[0][0];
    let highestPaid = -1;
    let payersCount = 0;

    const splits: ExpenseSplit[] = entries.map(([userId, v]) => {
      const paidOrig = roundMoney((v.paid / rawPaidSum) * row.amount);
      const owedOrig = roundMoney((v.owed / rawOwedSum) * row.amount);
      const paidBase = roundMoney((v.paid / rawPaidSum) * baseAmount);
      const owedBase = roundMoney((v.owed / rawOwedSum) * baseAmount);

      if (paidOrig > 0.005) payersCount += 1;
      if (paidOrig > highestPaid) {
        highestPaid = paidOrig;
        primaryPayer = userId;
      }

      return {
        user_id: userId,
        paid_amount: paidOrig,
        paid_base_amount: paidBase,
        owed_amount: owedOrig,
        owed_base_amount: owedBase,
        split_value: owedOrig,
      };
    });

    // Reconcile 1-cent rounding drift on primary entry
    const paidDiff = roundMoney(
      row.amount - splits.reduce((s, sp) => s + sp.paid_amount, 0)
    );
    const paidBaseDiff = roundMoney(
      baseAmount - splits.reduce((s, sp) => s + sp.paid_base_amount, 0)
    );
    const owedDiff = roundMoney(
      row.amount - splits.reduce((s, sp) => s + sp.owed_amount, 0)
    );
    const owedBaseDiff = roundMoney(
      baseAmount - splits.reduce((s, sp) => s + sp.owed_base_amount, 0)
    );

    const payerSplit = splits.find((sp) => sp.user_id === primaryPayer) ?? splits[0];
    payerSplit.paid_amount = Math.max(0, roundMoney(payerSplit.paid_amount + paidDiff));
    payerSplit.paid_base_amount = Math.max(
      0,
      roundMoney(payerSplit.paid_base_amount + paidBaseDiff)
    );

    const firstDebtor = splits.find((sp) => sp.owed_amount > 0) ?? splits[0];
    firstDebtor.owed_amount = Math.max(0, roundMoney(firstDebtor.owed_amount + owedDiff));
    firstDebtor.owed_base_amount = Math.max(
      0,
      roundMoney(firstDebtor.owed_base_amount + owedBaseDiff)
    );
    firstDebtor.split_value = firstDebtor.owed_amount;

    expenses.push({
      paidBy: primaryPayer,
      title: row.title,
      notes: row.rawCategory ? `Splitwise · ${row.rawCategory}` : 'Splitwise',
      category: row.category,
      amount: row.amount,
      currency: row.currency,
      exchangeRate: rate,
      baseAmount,
      expenseDate: row.date,
      isMultiPayer: payersCount > 1,
      splits,
    });
  }

  return { expenses, settlements };
}
