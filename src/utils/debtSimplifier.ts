import type {
  Expense,
  ExpenseSplit,
  MemberBalance,
  Settlement,
  SimplifiedDebt,
  SplitMethod,
} from '../types/models';
import { roundMoney } from './currency';

/**
 * Distributes an integer cent total across weights so the sum of allocated cents
 * equals totalCents with zero rounding drift (largest-remainder method).
 */
function allocateCentsByWeights(totalCents: number, weights: number[]): number[] {
  const totalWeight = weights.reduce((sum, w) => sum + Math.max(0, w), 0);
  if (totalCents <= 0 || totalWeight <= 0) {
    return weights.map(() => 0);
  }

  const rawQuotas = weights.map((w) => (Math.max(0, w) / totalWeight) * totalCents);
  const floored = rawQuotas.map((q) => Math.floor(q));
  let remainder = totalCents - floored.reduce((a, b) => a + b, 0);

  const indicesByRemainder = rawQuotas
    .map((q, idx) => ({ idx, frac: q - floored[idx], weight: weights[idx] }))
    .filter((item) => item.weight > 0)
    .sort((a, b) => b.frac - a.frac || a.idx - b.idx);

  let cursor = 0;
  while (remainder > 0 && indicesByRemainder.length > 0) {
    floored[indicesByRemainder[cursor % indicesByRemainder.length].idx] += 1;
    remainder -= 1;
    cursor += 1;
  }

  return floored;
}

export interface SplitParticipantInput {
  userId: string;
  included: boolean;
  paidAmount: number;   // in expense original currency
  splitValue: number;   // exact amount, percentage (0-100), or shares (e.g. 1, 2)
}

/**
 * Builds normalized ExpenseSplit rows for all group members, converting both
 * paid and owed amounts to the group's base currency with exact cent reconciliation.
 */
export function buildNormalizedSplits(params: {
  totalAmount: number;
  exchangeRate: number;
  splitMethod: SplitMethod;
  participants: SplitParticipantInput[];
}): { baseAmount: number; splits: ExpenseSplit[] } {
  const { totalAmount, exchangeRate, splitMethod, participants } = params;
  const totalOrigCents = Math.round(totalAmount * 100);
  const baseAmount = roundMoney(totalAmount * exchangeRate);
  const totalBaseCents = Math.round(baseAmount * 100);

  // Paid weights -> exact original cents and base cents
  const paidWeights = participants.map((p) => Math.max(0, p.paidAmount));
  const paidOrigCents = allocateCentsByWeights(totalOrigCents, paidWeights);
  const paidBaseCents = allocateCentsByWeights(totalBaseCents, paidWeights);

  // Owed weights based on split method
  const owedWeights = participants.map((p) => {
    if (!p.included) return 0;
    switch (splitMethod) {
      case 'equal':
        return 1;
      case 'exact':
      case 'percentage':
      case 'shares':
        return Math.max(0, p.splitValue);
      default:
        return 0;
    }
  });

  const owedOrigCents = allocateCentsByWeights(totalOrigCents, owedWeights);
  const owedBaseCents = allocateCentsByWeights(totalBaseCents, owedWeights);

  const splits: ExpenseSplit[] = participants
    .map((p, idx) => ({
      user_id: p.userId,
      paid_amount: paidOrigCents[idx] / 100,
      paid_base_amount: paidBaseCents[idx] / 100,
      owed_amount: owedOrigCents[idx] / 100,
      owed_base_amount: owedBaseCents[idx] / 100,
      split_value: p.included
        ? splitMethod === 'equal'
          ? 1
          : roundMoney(p.splitValue)
        : 0,
    }))
    .filter((s) => s.paid_amount > 0 || s.owed_amount > 0);

  return { baseAmount, splits };
}

/**
 * Calculates each member's net balance in the group's base currency.
 * Positive netBalance = member is owed money overall.
 * Negative netBalance = member owes money overall.
 */
export function calculateMemberBalances(
  memberIds: string[],
  expenses: Expense[],
  settlements: Settlement[]
): MemberBalance[] {
  const map = new Map<
    string,
    {
      paidCents: number;
      owedCents: number;
      settledPaidCents: number;
      settledReceivedCents: number;
    }
  >();

  const ensureUser = (userId: string) => {
    if (!map.has(userId)) {
      map.set(userId, {
        paidCents: 0,
        owedCents: 0,
        settledPaidCents: 0,
        settledReceivedCents: 0,
      });
    }
    return map.get(userId)!;
  };

  for (const id of memberIds) {
    ensureUser(id);
  }

  for (const expense of expenses) {
    const splits = expense.splits ?? [];
    if (splits.length > 0) {
      for (const split of splits) {
        const entry = ensureUser(split.user_id);
        entry.paidCents += Math.round((Number(split.paid_base_amount) || 0) * 100);
        entry.owedCents += Math.round((Number(split.owed_base_amount) || 0) * 100);
      }
    }
  }

  for (const settlement of settlements) {
    const cents = Math.round((Number(settlement.base_amount) || 0) * 100);
    const debtor = ensureUser(settlement.from_user_id);
    const creditor = ensureUser(settlement.to_user_id);
    debtor.settledPaidCents += cents;
    creditor.settledReceivedCents += cents;
  }

  const results: MemberBalance[] = [];
  for (const [userId, v] of map.entries()) {
    const netCents = v.paidCents - v.owedCents + v.settledPaidCents - v.settledReceivedCents;
    results.push({
      userId,
      totalPaidBase: v.paidCents / 100,
      totalOwedBase: v.owedCents / 100,
      settlementsPaidBase: v.settledPaidCents / 100,
      settlementsReceivedBase: v.settledReceivedCents / 100,
      netBalance: netCents / 100,
    });
  }

  return results.sort((a, b) => b.netBalance - a.netBalance);
}

/**
 * Greedy Min-Cash-Flow Debt Simplification Algorithm (with exact-pair pre-matching).
 * Suggests the minimum number of reimbursement transactions to bring all balances to 0.
 */
export function simplifyDebts(balances: MemberBalance[]): SimplifiedDebt[] {
  const debtors: { userId: string; cents: number }[] = [];
  const creditors: { userId: string; cents: number }[] = [];

  for (const b of balances) {
    const cents = Math.round(b.netBalance * 100);
    if (cents < 0) {
      debtors.push({ userId: b.userId, cents: Math.abs(cents) });
    } else if (cents > 0) {
      creditors.push({ userId: b.userId, cents });
    }
  }

  const transactions: SimplifiedDebt[] = [];

  // Pass 1: Match exact 1-to-1 opposite balances first to eliminate sub-components cleanly
  for (const debtor of debtors) {
    if (debtor.cents === 0) continue;
    const exactCreditor = creditors.find((c) => c.cents === debtor.cents);
    if (exactCreditor) {
      transactions.push({
        fromUserId: debtor.userId,
        toUserId: exactCreditor.userId,
        amount: debtor.cents / 100,
      });
      debtor.cents = 0;
      exactCreditor.cents = 0;
    }
  }

  // Pass 2: Greedy largest-debtor to largest-creditor min-cash-flow
  while (true) {
    debtors.sort((a, b) => b.cents - a.cents);
    creditors.sort((a, b) => b.cents - a.cents);

    const maxDebtor = debtors[0];
    const maxCreditor = creditors[0];

    if (!maxDebtor || !maxCreditor || maxDebtor.cents <= 0 || maxCreditor.cents <= 0) {
      break;
    }

    const settledCents = Math.min(maxDebtor.cents, maxCreditor.cents);
    if (settledCents > 0) {
      transactions.push({
        fromUserId: maxDebtor.userId,
        toUserId: maxCreditor.userId,
        amount: settledCents / 100,
      });
    }

    maxDebtor.cents -= settledCents;
    maxCreditor.cents -= settledCents;
  }

  return transactions;
}
