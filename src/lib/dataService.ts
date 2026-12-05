import { isSupabaseConfigured, supabase } from './supabase';
import type {
  Expense,
  ExpenseCategoryId,
  ExpenseSplit,
  Group,
  GroupMember,
  GroupWithSummary,
  InviteGroupPreview,
  Profile,
  RecurringExpense,
  RecurringFrequency,
  Settlement,
  SplitMethod,
} from '../types/models';
import { calculateMemberBalances } from '../utils/debtSimplifier';
import { advanceDateByFrequency, getTodayIsoDate } from '../utils/recurringEngine';
import {
  buildMappedImportRecords,
  type SplitwiseParseResult,
} from '../utils/splitwiseImporter';

const DEMO_STORE_KEY = 'equisplit_demo_store_v1';

interface DemoStore {
  currentUser: Profile;
  profiles: Profile[];
  groups: Group[];
  groupMembers: GroupMember[];
  expenses: Expense[];
  settlements: Settlement[];
  recurringExpenses: RecurringExpense[];
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function randomInviteCode(): string {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
}

export function extractInviteCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  const match = trimmed.match(/\/join\/([A-Za-z0-9_-]+)/i);
  if (match?.[1]) {
    return match[1].toUpperCase();
  }
  return trimmed.toUpperCase();
}

/* ==========================================================================
   SEEDED DEMO STORE (used only when user activates Demo Mode without .env)
   ========================================================================== */

function createInitialDemoStore(): DemoStore {
  const now = new Date().toISOString();
  const today = getTodayIsoDate();

  const alex: Profile = {
    id: 'demo-user-alex',
    email: 'alex@example.com',
    full_name: 'Alex Rivera (You)',
    avatar_url: null,
    preferred_design: 'material3',
    preferred_mode: 'light',
    preferred_language: 'en',
    created_at: now,
  };
  const giulia: Profile = {
    id: 'demo-user-giulia',
    email: 'giulia@example.it',
    full_name: 'Giulia Conti',
    avatar_url: null,
    preferred_design: 'liquid-glass',
    preferred_mode: 'light',
    preferred_language: 'it',
    created_at: now,
  };
  const luca: Profile = {
    id: 'demo-user-luca',
    email: 'luca@example.it',
    full_name: 'Luca Moretti',
    avatar_url: null,
    preferred_design: 'material3',
    preferred_mode: 'dark',
    preferred_language: 'it',
    created_at: now,
  };
  const clara: Profile = {
    id: 'demo-user-clara',
    email: 'clara@example.com',
    full_name: 'Clara Rossi',
    avatar_url: null,
    preferred_design: 'liquid-glass',
    preferred_mode: 'dark',
    preferred_language: 'en',
    created_at: now,
  };

  const group1Id = 'demo-group-amalfi';
  const group2Id = 'demo-group-home';

  const groups: Group[] = [
    {
      id: group1Id,
      name: 'Amalfi Coast Roadtrip',
      description: 'Boutique villa, ferry tickets, cliffside dinners & lemon groves',
      base_currency: 'EUR',
      invite_code: 'AMALFI26',
      created_by: alex.id,
      created_at: now,
    },
    {
      id: group2Id,
      name: 'Milano Loft #4B',
      description: 'Monthly fiber internet, electricity, groceries & household supplies',
      base_currency: 'EUR',
      invite_code: 'MILANO4B',
      created_by: giulia.id,
      created_at: now,
    },
  ];

  const groupMembers: GroupMember[] = [
    { id: 'gm-1', group_id: group1Id, user_id: alex.id, role: 'owner', joined_at: now },
    { id: 'gm-2', group_id: group1Id, user_id: giulia.id, role: 'member', joined_at: now },
    { id: 'gm-3', group_id: group1Id, user_id: luca.id, role: 'member', joined_at: now },
    { id: 'gm-4', group_id: group1Id, user_id: clara.id, role: 'member', joined_at: now },
    { id: 'gm-5', group_id: group2Id, user_id: alex.id, role: 'member', joined_at: now },
    { id: 'gm-6', group_id: group2Id, user_id: giulia.id, role: 'owner', joined_at: now },
    { id: 'gm-7', group_id: group2Id, user_id: luca.id, role: 'member', joined_at: now },
  ];

  const expenses: Expense[] = [
    {
      id: 'exp-1',
      group_id: group1Id,
      created_by: alex.id,
      paid_by: alex.id,
      title: 'Villa Positano Sea View (3 nights)',
      notes: 'Booked with early check-in terrace',
      category: 'accommodation',
      amount: 640,
      currency: 'EUR',
      exchange_rate: 1,
      base_amount: 640,
      expense_date: today,
      split_method: 'equal',
      is_multi_payer: false,
      recurring_expense_id: null,
      occurrence_date: null,
      created_at: now,
      splits: [
        { user_id: alex.id, paid_amount: 640, paid_base_amount: 640, owed_amount: 160, owed_base_amount: 160, split_value: 1 },
        { user_id: giulia.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 160, owed_base_amount: 160, split_value: 1 },
        { user_id: luca.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 160, owed_base_amount: 160, split_value: 1 },
        { user_id: clara.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 160, owed_base_amount: 160, split_value: 1 },
      ],
    },
    {
      id: 'exp-2',
      group_id: group1Id,
      created_by: giulia.id,
      paid_by: giulia.id,
      title: 'Trattoria Da Gemma Dinner',
      notes: 'Fresh seafood pasta & local white wine',
      category: 'food',
      amount: 180,
      currency: 'EUR',
      exchange_rate: 1,
      base_amount: 180,
      expense_date: today,
      split_method: 'equal',
      is_multi_payer: false,
      recurring_expense_id: null,
      occurrence_date: null,
      created_at: now,
      splits: [
        { user_id: alex.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 45, owed_base_amount: 45, split_value: 1 },
        { user_id: giulia.id, paid_amount: 180, paid_base_amount: 180, owed_amount: 45, owed_base_amount: 45, split_value: 1 },
        { user_id: luca.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 45, owed_base_amount: 45, split_value: 1 },
        { user_id: clara.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 45, owed_base_amount: 45, split_value: 1 },
      ],
    },
    {
      id: 'exp-3',
      group_id: group1Id,
      created_by: luca.id,
      paid_by: luca.id,
      title: 'Capri Hydrofoil Tickets (USD Card)',
      notes: 'Booked via US travel portal in USD',
      category: 'transport',
      amount: 120,
      currency: 'USD',
      exchange_rate: 0.925,
      base_amount: 111,
      expense_date: today,
      split_method: 'equal',
      is_multi_payer: false,
      recurring_expense_id: null,
      occurrence_date: null,
      created_at: now,
      splits: [
        { user_id: alex.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 30, owed_base_amount: 27.75, split_value: 1 },
        { user_id: giulia.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 30, owed_base_amount: 27.75, split_value: 1 },
        { user_id: luca.id, paid_amount: 120, paid_base_amount: 111, owed_amount: 30, owed_base_amount: 27.75, split_value: 1 },
        { user_id: clara.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 30, owed_base_amount: 27.75, split_value: 1 },
      ],
    },
    {
      id: 'exp-4',
      group_id: group2Id,
      created_by: giulia.id,
      paid_by: giulia.id,
      title: 'Esselunga Weekly Groceries',
      notes: 'Coffee, olive oil, veggies & detergent',
      category: 'groceries',
      amount: 96,
      currency: 'EUR',
      exchange_rate: 1,
      base_amount: 96,
      expense_date: today,
      split_method: 'equal',
      is_multi_payer: false,
      recurring_expense_id: null,
      occurrence_date: null,
      created_at: now,
      splits: [
        { user_id: alex.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 32, owed_base_amount: 32, split_value: 1 },
        { user_id: giulia.id, paid_amount: 96, paid_base_amount: 96, owed_amount: 32, owed_base_amount: 32, split_value: 1 },
        { user_id: luca.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 32, owed_base_amount: 32, split_value: 1 },
      ],
    },
  ];

  const recurringExpenses: RecurringExpense[] = [
    {
      id: 'rec-1',
      group_id: group2Id,
      created_by: alex.id,
      paid_by: alex.id,
      title: 'Fastweb Gigabit Fiber',
      notes: 'Monthly apartment broadband',
      category: 'utilities',
      amount: 30,
      currency: 'EUR',
      exchange_rate: 1,
      base_amount: 30,
      split_method: 'equal',
      splits_template: [
        { user_id: alex.id, paid_amount: 30, paid_base_amount: 30, owed_amount: 10, owed_base_amount: 10, split_value: 1 },
        { user_id: giulia.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 10, owed_base_amount: 10, split_value: 1 },
        { user_id: luca.id, paid_amount: 0, paid_base_amount: 0, owed_amount: 10, owed_base_amount: 10, split_value: 1 },
      ],
      frequency: 'monthly',
      start_date: today,
      end_date: null,
      next_occurrence_date: advanceDateByFrequency(today, 'monthly'),
      last_generated_date: today,
      is_active: true,
      created_at: now,
    },
  ];

  return {
    currentUser: alex,
    profiles: [alex, giulia, luca, clara],
    groups,
    groupMembers,
    expenses,
    settlements: [],
    recurringExpenses,
  };
}

function readDemoStore(): DemoStore {
  try {
    const raw = localStorage.getItem(DEMO_STORE_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoStore;
    }
  } catch {
    // ignore
  }
  const seeded = createInitialDemoStore();
  writeDemoStore(seeded);
  return seeded;
}

function writeDemoStore(store: DemoStore): void {
  try {
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
  emitLocalTabSync();
}

/* ==========================================================================
   INSTANT REALTIME SYNC BUS (WEBSOCKET BROADCAST + CROSS-TAB + VISIBILITY)
   ========================================================================== */

type SyncListener = (groupId?: string) => void;
const broadcastListeners = new Set<SyncListener>();
let sharedBroadcastChannel: ReturnType<typeof supabase.channel> | null = null;
let sharedBroadcastReady = false;
let localTabChannel: BroadcastChannel | null = null;

if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    localTabChannel = new BroadcastChannel('quota-local-sync');
    localTabChannel.onmessage = (ev) => {
      const gid = typeof ev.data?.groupId === 'string' ? ev.data.groupId : undefined;
      broadcastListeners.forEach((fn) => fn(gid));
    };
  } catch {
    localTabChannel = null;
  }
}

function emitLocalTabSync(groupId?: string): void {
  try {
    localTabChannel?.postMessage({ groupId, ts: Date.now() });
  } catch {
    // ignore
  }
}

function ensureSharedBroadcastChannel() {
  if (!isSupabaseConfigured || sharedBroadcastChannel) return;
  sharedBroadcastChannel = supabase
    .channel('quota-live-sync', {
      config: { broadcast: { self: false } },
    })
    .on('broadcast', { event: 'data-changed' }, ({ payload }) => {
      const gid = typeof payload?.groupId === 'string' ? payload.groupId : undefined;
      broadcastListeners.forEach((fn) => fn(gid));
    })
    .subscribe((status) => {
      sharedBroadcastReady = status === 'SUBSCRIBED';
    });
}

function emitRealtimeSync(groupId?: string): void {
  emitLocalTabSync(groupId);
  if (!isSupabaseConfigured) return;
  ensureSharedBroadcastChannel();
  if (sharedBroadcastChannel && sharedBroadcastReady) {
    void sharedBroadcastChannel.send({
      type: 'broadcast',
      event: 'data-changed',
      payload: { groupId, ts: Date.now() },
    });
  }
}

/* ==========================================================================
   UNIFIED DATA SERVICE (SUPABASE + DEMO FALLBACK)
   ========================================================================== */

export interface GroupBundle {
  group: Group;
  members: GroupMember[];
  expenses: Expense[];
  settlements: Settlement[];
  recurringExpenses: RecurringExpense[];
  historicalProfiles: Record<string, Profile>;
}

export interface SaveRecurringRulePayload {
  id?: string;
  groupId: string;
  createdBy: string;
  paidBy: string;
  title: string;
  notes: string;
  category: ExpenseCategoryId;
  amount: number;
  currency: string;
  exchangeRate: number;
  baseAmount: number;
  splitMethod: SplitMethod;
  splitsTemplate: ExpenseSplit[];
  frequency: RecurringFrequency;
  startDate: string;
  nextOccurrenceDate: string;
  endDate: string | null;
}

export interface SaveExpensePayload {
  id?: string;
  groupId: string;
  createdBy: string;
  paidBy: string;
  title: string;
  notes: string;
  category: ExpenseCategoryId;
  amount: number;
  currency: string;
  exchangeRate: number;
  baseAmount: number;
  expenseDate: string;
  splitMethod: SplitMethod;
  isMultiPayer: boolean;
  splits: ExpenseSplit[];
  recurring?: {
    enabled: boolean;
    frequency: RecurringFrequency;
    startDate: string;
    endDate: string | null;
  };
}

export async function fetchOrEnsureProfile(
  user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> },
  isDemo: boolean
): Promise<Profile> {
  if (isDemo) {
    return readDemoStore().currentUser;
  }

  const { data: existing } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (existing) {
    return existing as Profile;
  }

  const fallbackName =
    (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
    (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
    user.email?.split('@')[0] ||
    'User';

  const newProfile = {
    id: user.id,
    email: user.email ?? null,
    full_name: fallbackName,
    avatar_url:
      typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : null,
  };

  const { data: inserted, error } = await supabase
    .from('profiles')
    .upsert(newProfile)
    .select('*')
    .single();

  if (error || !inserted) {
    return {
      ...newProfile,
      preferred_design: 'material3',
      preferred_mode: 'light',
      preferred_language: 'en',
      created_at: new Date().toISOString(),
    };
  }

  return inserted as Profile;
}

export async function updateUserProfile(
  userId: string,
  patch: Partial<Pick<Profile, 'full_name' | 'preferred_design' | 'preferred_mode' | 'preferred_language'>>,
  isDemo: boolean
): Promise<Profile | null> {
  if (isDemo) {
    const store = readDemoStore();
    store.currentUser = { ...store.currentUser, ...patch };
    store.profiles = store.profiles.map((p) =>
      p.id === userId ? { ...p, ...patch } : p
    );
    writeDemoStore(store);
    return store.currentUser;
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) return null;
  return data as Profile;
}

export async function fetchDashboardGroups(
  userId: string,
  isDemo: boolean
): Promise<GroupWithSummary[]> {
  if (isDemo) {
    const store = readDemoStore();
    const myGroupIds = new Set(
      store.groupMembers.filter((gm) => gm.user_id === userId).map((gm) => gm.group_id)
    );

    return store.groups
      .filter((g) => myGroupIds.has(g.id))
      .map((group) => {
        const members = store.groupMembers
          .filter((gm) => gm.group_id === group.id)
          .map((gm) => ({
            ...gm,
            profile: store.profiles.find((p) => p.id === gm.user_id),
          }));
        const expenses = store.expenses.filter((e) => e.group_id === group.id);
        const settlements = store.settlements.filter((s) => s.group_id === group.id);
        const balances = calculateMemberBalances(
          members.map((m) => m.user_id),
          expenses,
          settlements
        );
        const myNetBalance = balances.find((b) => b.userId === userId)?.netBalance ?? 0;
        const totalSpendBase = expenses.reduce((sum, e) => sum + Number(e.base_amount || 0), 0);

        return {
          ...group,
          memberCount: members.length,
          myNetBalance,
          totalSpendBase,
          members,
        };
      });
  }

  const { data: groupsData, error: groupsErr } = await supabase
    .from('groups')
    .select('*')
    .order('created_at', { ascending: false });

  if (groupsErr) {
    throw new Error(groupsErr.message);
  }
  if (!groupsData || groupsData.length === 0) {
    return [];
  }

  const groups = groupsData as Group[];
  const groupIds = groups.map((g) => g.id);

  const [membersRes, expensesRes, settlementsRes] = await Promise.all([
    supabase
      .from('group_members')
      .select('*, profile:profiles(*)')
      .in('group_id', groupIds),
    supabase
      .from('expenses')
      .select('*, splits:expense_splits(*)')
      .in('group_id', groupIds),
    supabase
      .from('settlements')
      .select('*')
      .in('group_id', groupIds),
  ]);

  if (membersRes.error) throw new Error(membersRes.error.message);
  if (expensesRes.error) throw new Error(expensesRes.error.message);
  if (settlementsRes.error) throw new Error(settlementsRes.error.message);

  const allMembers = (membersRes.data ?? []) as GroupMember[];
  const allExpenses = (expensesRes.data ?? []) as Expense[];
  const allSettlements = (settlementsRes.data ?? []) as Settlement[];

  return groups.map((group) => {
    const members = allMembers.filter((m) => m.group_id === group.id);
    const expenses = allExpenses.filter((e) => e.group_id === group.id);
    const settlements = allSettlements.filter((s) => s.group_id === group.id);
    const balances = calculateMemberBalances(
      members.map((m) => m.user_id),
      expenses,
      settlements
    );
    const myNetBalance = balances.find((b) => b.userId === userId)?.netBalance ?? 0;
    const totalSpendBase = expenses.reduce((sum, e) => sum + Number(e.base_amount || 0), 0);

    return {
      ...group,
      memberCount: members.length,
      myNetBalance,
      totalSpendBase,
      members,
    };
  });
}

export async function createNewGroup(
  params: { name: string; description: string; baseCurrency: string; userId: string },
  isDemo: boolean
): Promise<Group> {
  if (isDemo) {
    const store = readDemoStore();
    const now = new Date().toISOString();
    const group: Group = {
      id: randomId(),
      name: params.name.trim(),
      description: params.description.trim(),
      base_currency: params.baseCurrency,
      invite_code: randomInviteCode(),
      created_by: params.userId,
      created_at: now,
    };
    store.groups.unshift(group);
    store.groupMembers.push({
      id: randomId(),
      group_id: group.id,
      user_id: params.userId,
      role: 'owner',
      joined_at: now,
    });
    writeDemoStore(store);
    return group;
  }

  const { data, error } = await supabase
    .from('groups')
    .insert({
      name: params.name.trim(),
      description: params.description.trim(),
      base_currency: params.baseCurrency,
      created_by: params.userId,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to create group');
  }

  const created = data as Group;
  emitRealtimeSync(created.id);
  return created;
}

export async function previewInviteCode(
  rawCode: string,
  userId: string,
  isDemo: boolean
): Promise<InviteGroupPreview | null> {
  const code = extractInviteCode(rawCode);
  if (!code) return null;

  if (isDemo) {
    const store = readDemoStore();
    const group = store.groups.find((g) => g.invite_code.toUpperCase() === code);
    if (!group) return null;
    const members = store.groupMembers.filter((m) => m.group_id === group.id);
    return {
      id: group.id,
      name: group.name,
      description: group.description,
      base_currency: group.base_currency,
      member_count: members.length,
      already_member: members.some((m) => m.user_id === userId),
    };
  }

  const { data, error } = await supabase.rpc('preview_group_by_invite', {
    _invite_code: code,
  });

  if (error || !data || (Array.isArray(data) && data.length === 0)) {
    return null;
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    base_currency: row.base_currency,
    member_count: Number(row.member_count ?? 1),
    already_member: Boolean(row.already_member),
  };
}

export async function joinGroupWithCode(
  rawCode: string,
  userId: string,
  isDemo: boolean
): Promise<string> {
  const code = extractInviteCode(rawCode);
  if (!code) throw new Error('Invalid invite code');

  if (isDemo) {
    const store = readDemoStore();
    const group = store.groups.find((g) => g.invite_code.toUpperCase() === code);
    if (!group) throw new Error('Invalid invite code');
    const exists = store.groupMembers.some(
      (gm) => gm.group_id === group.id && gm.user_id === userId
    );
    if (!exists) {
      store.groupMembers.push({
        id: randomId(),
        group_id: group.id,
        user_id: userId,
        role: 'member',
        joined_at: new Date().toISOString(),
      });
      writeDemoStore(store);
    }
    return group.id;
  }

  const { data, error } = await supabase.rpc('join_group_by_invite', {
    _invite_code: code,
  });

  if (error || !data) {
    throw new Error(error?.message ?? 'Invalid invite code');
  }

  const joinedId = String(data);
  emitRealtimeSync(joinedId);
  return joinedId;
}

/**
 * Runs both the server-side RPC (if available) and an idempotent client-side fallback
 * to materialize any due recurring expenses for a group without duplicates.
 */
export async function syncDueRecurringExpenses(
  groupId: string,
  isDemo: boolean
): Promise<number> {
  const today = getTodayIsoDate();

  if (isDemo) {
    const store = readDemoStore();
    let generated = 0;

    for (const rec of store.recurringExpenses) {
      if (rec.group_id !== groupId || !rec.is_active) continue;
      let occDate = rec.next_occurrence_date;
      let guard = 0;

      while (occDate <= today && guard < 60) {
        guard += 1;
        if (rec.end_date && occDate > rec.end_date) {
          rec.is_active = false;
          break;
        }

        const alreadyExists = store.expenses.some(
          (e) => e.recurring_expense_id === rec.id && e.occurrence_date === occDate
        );

        if (!alreadyExists) {
          store.expenses.unshift({
            id: randomId(),
            group_id: rec.group_id,
            created_by: rec.created_by,
            paid_by: rec.paid_by,
            title: rec.title,
            notes: rec.notes,
            category: rec.category,
            amount: rec.amount,
            currency: rec.currency,
            exchange_rate: rec.exchange_rate,
            base_amount: rec.base_amount,
            expense_date: occDate,
            split_method: rec.split_method,
            is_multi_payer:
              rec.splits_template.filter((s) => Number(s.paid_amount) > 0).length > 1,
            recurring_expense_id: rec.id,
            occurrence_date: occDate,
            created_at: new Date().toISOString(),
            splits: rec.splits_template.map((s) => ({ ...s })),
          });
          generated += 1;
        }

        occDate = advanceDateByFrequency(occDate, rec.frequency);
        rec.last_generated_date = today;
        rec.next_occurrence_date = occDate;
        if (rec.end_date && occDate > rec.end_date) {
          rec.is_active = false;
        }
      }
    }

    if (generated > 0) {
      writeDemoStore(store);
    }
    return generated;
  }

  // 1. Attempt server-side SECURITY DEFINER function first
  const { data: rpcCount, error: rpcError } = await supabase.rpc(
    'process_due_recurring_expenses',
    { _target_group_id: groupId }
  );

  if (!rpcError && typeof rpcCount === 'number') {
    return rpcCount;
  }

  // 2. Reliable idempotent client-side fallback
  const { data: dueRules } = await supabase
    .from('recurring_expenses')
    .select('*')
    .eq('group_id', groupId)
    .eq('is_active', true)
    .lte('next_occurrence_date', today);

  if (!dueRules || dueRules.length === 0) return 0;

  let generatedCount = 0;

  for (const rawRule of dueRules as RecurringExpense[]) {
    let occDate = rawRule.next_occurrence_date;
    let guard = 0;

    while (occDate <= today && guard < 60) {
      guard += 1;

      if (rawRule.end_date && occDate > rawRule.end_date) {
        await supabase
          .from('recurring_expenses')
          .update({ is_active: false })
          .eq('id', rawRule.id);
        break;
      }

      const { data: existing } = await supabase
        .from('expenses')
        .select('id')
        .eq('recurring_expense_id', rawRule.id)
        .eq('occurrence_date', occDate)
        .maybeSingle();

      if (!existing) {
        const splitsTemplate = Array.isArray(rawRule.splits_template)
          ? rawRule.splits_template
          : [];
        const isMultiPayer =
          splitsTemplate.filter((s) => Number(s.paid_amount) > 0).length > 1;

        const { data: insertedExp, error: expErr } = await supabase
          .from('expenses')
          .insert({
            group_id: rawRule.group_id,
            created_by: rawRule.created_by,
            paid_by: rawRule.paid_by,
            title: rawRule.title,
            notes: rawRule.notes,
            category: rawRule.category,
            amount: rawRule.amount,
            currency: rawRule.currency,
            exchange_rate: rawRule.exchange_rate,
            base_amount: rawRule.base_amount,
            expense_date: occDate,
            split_method: rawRule.split_method,
            is_multi_payer: isMultiPayer,
            recurring_expense_id: rawRule.id,
            occurrence_date: occDate,
          })
          .select('id')
          .maybeSingle();

        if (!expErr && insertedExp?.id && splitsTemplate.length > 0) {
          await supabase.from('expense_splits').insert(
            splitsTemplate.map((s) => ({
              expense_id: insertedExp.id,
              user_id: s.user_id,
              paid_amount: s.paid_amount,
              paid_base_amount: s.paid_base_amount,
              owed_amount: s.owed_amount,
              owed_base_amount: s.owed_base_amount,
              split_value: s.split_value,
            }))
          );
          generatedCount += 1;
        }
      }

      occDate = advanceDateByFrequency(occDate, rawRule.frequency);
      const stillActive = !(rawRule.end_date && occDate > rawRule.end_date);

      await supabase
        .from('recurring_expenses')
        .update({
          last_generated_date: today,
          next_occurrence_date: occDate,
          is_active: stillActive,
        })
        .eq('id', rawRule.id);
    }
  }

  return generatedCount;
}

function collectReferencedUserIds(
  expenses: Expense[],
  settlements: Settlement[],
  recurringExpenses: RecurringExpense[]
): Set<string> {
  const ids = new Set<string>();
  for (const e of expenses) {
    if (e.paid_by) ids.add(e.paid_by);
    if (e.created_by) ids.add(e.created_by);
    for (const sp of e.splits ?? []) {
      if (sp.user_id) ids.add(sp.user_id);
    }
  }
  for (const s of settlements) {
    if (s.from_user_id) ids.add(s.from_user_id);
    if (s.to_user_id) ids.add(s.to_user_id);
  }
  for (const r of recurringExpenses) {
    if (r.paid_by) ids.add(r.paid_by);
    for (const sp of r.splits_template ?? []) {
      if (sp.user_id) ids.add(sp.user_id);
    }
  }
  return ids;
}

export async function fetchGroupBundle(
  groupId: string,
  isDemo: boolean
): Promise<GroupBundle | null> {
  if (isDemo) {
    const store = readDemoStore();
    const group = store.groups.find((g) => g.id === groupId);
    if (!group) return null;
    const members = store.groupMembers
      .filter((gm) => gm.group_id === groupId)
      .sort((a, b) => a.joined_at.localeCompare(b.joined_at))
      .map((gm) => ({
        ...gm,
        profile: store.profiles.find((p) => p.id === gm.user_id),
      }));
    const expenses = [...store.expenses]
      .filter((e) => e.group_id === groupId)
      .sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.created_at.localeCompare(a.created_at));
    const settlements = [...store.settlements]
      .filter((s) => s.group_id === groupId)
      .sort((a, b) => b.settled_at.localeCompare(a.settled_at) || b.created_at.localeCompare(a.created_at));
    const recurringExpenses = store.recurringExpenses.filter((r) => r.group_id === groupId);

    const historicalProfiles: Record<string, Profile> = {};
    for (const m of members) {
      if (m.profile) historicalProfiles[m.user_id] = m.profile;
    }
    const referenced = collectReferencedUserIds(expenses, settlements, recurringExpenses);
    for (const uid of referenced) {
      if (!historicalProfiles[uid]) {
        const found = store.profiles.find((p) => p.id === uid);
        if (found) historicalProfiles[uid] = found;
      }
    }

    return { group, members, expenses, settlements, recurringExpenses, historicalProfiles };
  }

  const [groupRes, membersRes, expensesRes, settlementsRes, recurringRes] = await Promise.all([
    supabase.from('groups').select('*').eq('id', groupId).maybeSingle(),
    supabase
      .from('group_members')
      .select('*, profile:profiles(*)')
      .eq('group_id', groupId)
      .order('joined_at', { ascending: true }),
    supabase
      .from('expenses')
      .select('*, splits:expense_splits(*)')
      .eq('group_id', groupId)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('settlements')
      .select('*')
      .eq('group_id', groupId)
      .order('settled_at', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('recurring_expenses')
      .select('*')
      .eq('group_id', groupId)
      .order('created_at', { ascending: false }),
  ]);

  if (groupRes.error) {
    throw new Error(groupRes.error.message);
  }
  if (!groupRes.data) {
    return null;
  }
  if (membersRes.error) {
    throw new Error(membersRes.error.message);
  }
  if (expensesRes.error) {
    throw new Error(expensesRes.error.message);
  }
  if (settlementsRes.error) {
    throw new Error(settlementsRes.error.message);
  }

  const members = (membersRes.data ?? []) as GroupMember[];
  const expenses = (expensesRes.data ?? []) as Expense[];
  const settlements = (settlementsRes.data ?? []) as Settlement[];
  const recurringExpenses = (recurringRes.data ?? []) as RecurringExpense[];

  const historicalProfiles: Record<string, Profile> = {};
  for (const m of members) {
    if (m.profile) historicalProfiles[m.user_id] = m.profile;
  }

  const referenced = collectReferencedUserIds(expenses, settlements, recurringExpenses);
  const missingIds = Array.from(referenced).filter((uid) => !historicalProfiles[uid]);
  if (missingIds.length > 0) {
    try {
      const { data: extraProfiles } = await supabase
        .from('profiles')
        .select('*')
        .in('id', missingIds);
      for (const p of (extraProfiles ?? []) as Profile[]) {
        historicalProfiles[p.id] = p;
      }
    } catch {
      // Safe fallback if departed member profile RLS is not yet updated
    }
  }

  return {
    group: groupRes.data as Group,
    members,
    expenses,
    settlements,
    recurringExpenses,
    historicalProfiles,
  };
}

export async function updateGroupDetails(
  params: {
    groupId: string;
    name: string;
    description: string;
    baseCurrency?: string;
  },
  isDemo: boolean
): Promise<Group> {
  const patch: Partial<Pick<Group, 'name' | 'description' | 'base_currency'>> = {
    name: params.name.trim(),
    description: params.description.trim(),
  };
  if (params.baseCurrency) {
    patch.base_currency = params.baseCurrency;
  }

  if (isDemo) {
    const store = readDemoStore();
    let updated: Group | null = null;
    store.groups = store.groups.map((g) => {
      if (g.id !== params.groupId) return g;
      updated = { ...g, ...patch, updated_at: new Date().toISOString() };
      return updated;
    });
    writeDemoStore(store);
    if (!updated) throw new Error('Group not found');
    return updated;
  }

  const { data, error } = await supabase
    .from('groups')
    .update(patch)
    .eq('id', params.groupId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to update group');
  }
  emitRealtimeSync(params.groupId);
  return data as Group;
}

export async function regenerateGroupInviteCode(
  groupId: string,
  isDemo: boolean
): Promise<string> {
  const nextCode = randomInviteCode();

  if (isDemo) {
    const store = readDemoStore();
    store.groups = store.groups.map((g) =>
      g.id === groupId ? { ...g, invite_code: nextCode } : g
    );
    writeDemoStore(store);
    return nextCode;
  }

  const { data, error } = await supabase
    .from('groups')
    .update({ invite_code: nextCode })
    .eq('id', groupId)
    .select('invite_code')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to regenerate invite code');
  }
  emitRealtimeSync(groupId);
  return String(data.invite_code);
}

export async function deleteGroupRecord(groupId: string, isDemo: boolean): Promise<void> {
  if (isDemo) {
    const store = readDemoStore();
    store.groups = store.groups.filter((g) => g.id !== groupId);
    store.groupMembers = store.groupMembers.filter((gm) => gm.group_id !== groupId);
    store.expenses = store.expenses.filter((e) => e.group_id !== groupId);
    store.settlements = store.settlements.filter((s) => s.group_id !== groupId);
    store.recurringExpenses = store.recurringExpenses.filter((r) => r.group_id !== groupId);
    writeDemoStore(store);
    return;
  }

  const { error } = await supabase.from('groups').delete().eq('id', groupId);
  if (error) throw new Error(error.message);
  emitRealtimeSync(groupId);
}

export async function leaveOrRemoveGroupMember(
  params: { groupId: string; targetUserId: string },
  isDemo: boolean
): Promise<void> {
  const { groupId, targetUserId } = params;

  if (isDemo) {
    const store = readDemoStore();
    const groupMembers = store.groupMembers
      .filter((gm) => gm.group_id === groupId)
      .sort((a, b) => a.joined_at.localeCompare(b.joined_at));
    const target = groupMembers.find((gm) => gm.user_id === targetUserId);
    if (!target) return;

    const remaining = groupMembers.filter((gm) => gm.user_id !== targetUserId);
    if (
      target.role === 'owner' &&
      remaining.length > 0 &&
      !remaining.some((gm) => gm.role === 'owner')
    ) {
      const nextOwnerId = remaining[0].id;
      store.groupMembers = store.groupMembers.map((gm) =>
        gm.id === nextOwnerId ? { ...gm, role: 'owner' } : gm
      );
    }

    store.groupMembers = store.groupMembers.filter(
      (gm) => !(gm.group_id === groupId && gm.user_id === targetUserId)
    );
    writeDemoStore(store);
    return;
  }

  // 1. Prefer atomic SECURITY DEFINER RPC when available
  const { error: rpcError } = await supabase.rpc('leave_or_remove_group_member', {
    _group_id: groupId,
    _target_user_id: targetUserId,
  });

  if (!rpcError) {
    emitRealtimeSync(groupId);
    return;
  }

  // 2. Client-side fallback if the SQL snippet hasn't been applied yet
  const { data: currentMembers } = await supabase
    .from('group_members')
    .select('*')
    .eq('group_id', groupId)
    .order('joined_at', { ascending: true });

  const list = (currentMembers ?? []) as GroupMember[];
  const target = list.find((m) => m.user_id === targetUserId);
  const remaining = list.filter((m) => m.user_id !== targetUserId);

  if (
    target?.role === 'owner' &&
    remaining.length > 0 &&
    !remaining.some((m) => m.role === 'owner')
  ) {
    await supabase
      .from('group_members')
      .update({ role: 'owner' })
      .eq('id', remaining[0].id);
  }

  const { error: delErr } = await supabase
    .from('group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', targetUserId);

  if (delErr) throw new Error(delErr.message);
  emitRealtimeSync(groupId);
}

export async function saveExpenseRecord(
  payload: SaveExpensePayload,
  isDemo: boolean
): Promise<void> {
  const today = getTodayIsoDate();

  if (isDemo) {
    const store = readDemoStore();
    const now = new Date().toISOString();

    if (payload.id) {
      store.expenses = store.expenses.map((exp) =>
        exp.id === payload.id
          ? {
              ...exp,
              paid_by: payload.paidBy,
              title: payload.title,
              notes: payload.notes,
              category: payload.category,
              amount: payload.amount,
              currency: payload.currency,
              exchange_rate: payload.exchangeRate,
              base_amount: payload.baseAmount,
              expense_date: payload.expenseDate,
              split_method: payload.splitMethod,
              is_multi_payer: payload.isMultiPayer,
              splits: payload.splits,
            }
          : exp
      );
    } else {
      let recurringId: string | null = null;
      let occurrenceDate: string | null = null;

      if (payload.recurring?.enabled) {
        recurringId = randomId();
        const start = payload.recurring.startDate || payload.expenseDate;
        const matchesInitialExpenseDate =
          start <= today || payload.expenseDate === start;
        occurrenceDate = matchesInitialExpenseDate ? start : null;
        const nextOcc = matchesInitialExpenseDate
          ? advanceDateByFrequency(start, payload.recurring.frequency)
          : start;

        store.recurringExpenses.unshift({
          id: recurringId,
          group_id: payload.groupId,
          created_by: payload.createdBy,
          paid_by: payload.paidBy,
          title: payload.title,
          notes: payload.notes,
          category: payload.category,
          amount: payload.amount,
          currency: payload.currency,
          exchange_rate: payload.exchangeRate,
          base_amount: payload.baseAmount,
          split_method: payload.splitMethod,
          splits_template: payload.splits,
          frequency: payload.recurring.frequency,
          start_date: start,
          end_date: payload.recurring.endDate,
          next_occurrence_date: nextOcc,
          last_generated_date: matchesInitialExpenseDate ? today : null,
          is_active: true,
          created_at: now,
        });
      }

      store.expenses.unshift({
        id: randomId(),
        group_id: payload.groupId,
        created_by: payload.createdBy,
        paid_by: payload.paidBy,
        title: payload.title,
        notes: payload.notes,
        category: payload.category,
        amount: payload.amount,
        currency: payload.currency,
        exchange_rate: payload.exchangeRate,
        base_amount: payload.baseAmount,
        expense_date: payload.expenseDate,
        split_method: payload.splitMethod,
        is_multi_payer: payload.isMultiPayer,
        recurring_expense_id: recurringId,
        occurrence_date: occurrenceDate,
        created_at: now,
        splits: payload.splits,
      });
    }

    writeDemoStore(store);
    return;
  }

  if (payload.id) {
    const { error: updateErr } = await supabase
      .from('expenses')
      .update({
        paid_by: payload.paidBy,
        title: payload.title,
        notes: payload.notes,
        category: payload.category,
        amount: payload.amount,
        currency: payload.currency,
        exchange_rate: payload.exchangeRate,
        base_amount: payload.baseAmount,
        expense_date: payload.expenseDate,
        split_method: payload.splitMethod,
        is_multi_payer: payload.isMultiPayer,
      })
      .eq('id', payload.id);

    if (updateErr) throw new Error(updateErr.message);

    await supabase.from('expense_splits').delete().eq('expense_id', payload.id);
    const { error: splitErr } = await supabase.from('expense_splits').insert(
      payload.splits.map((s) => ({
        expense_id: payload.id,
        user_id: s.user_id,
        paid_amount: s.paid_amount,
        paid_base_amount: s.paid_base_amount,
        owed_amount: s.owed_amount,
        owed_base_amount: s.owed_base_amount,
        split_value: s.split_value,
      }))
    );
    if (splitErr) throw new Error(splitErr.message);
    emitRealtimeSync(payload.groupId);
    return;
  }

  let recurringId: string | null = null;
  let occurrenceDate: string | null = null;

  if (payload.recurring?.enabled) {
    const start = payload.recurring.startDate || payload.expenseDate;
    const matchesInitialExpenseDate =
      start <= today || payload.expenseDate === start;
    occurrenceDate = matchesInitialExpenseDate ? start : null;
    const nextOcc = matchesInitialExpenseDate
      ? advanceDateByFrequency(start, payload.recurring.frequency)
      : start;

    const { data: recRow, error: recErr } = await supabase
      .from('recurring_expenses')
      .insert({
        group_id: payload.groupId,
        created_by: payload.createdBy,
        paid_by: payload.paidBy,
        title: payload.title,
        notes: payload.notes,
        category: payload.category,
        amount: payload.amount,
        currency: payload.currency,
        exchange_rate: payload.exchangeRate,
        base_amount: payload.baseAmount,
        split_method: payload.splitMethod,
        splits_template: payload.splits,
        frequency: payload.recurring.frequency,
        start_date: start,
        end_date: payload.recurring.endDate,
        next_occurrence_date: nextOcc,
        last_generated_date: matchesInitialExpenseDate ? today : null,
        is_active: true,
      })
      .select('id')
      .single();

    if (recErr) throw new Error(recErr.message);
    recurringId = recRow.id;
  }

  const { data: createdExp, error: createErr } = await supabase
    .from('expenses')
    .insert({
      group_id: payload.groupId,
      created_by: payload.createdBy,
      paid_by: payload.paidBy,
      title: payload.title,
      notes: payload.notes,
      category: payload.category,
      amount: payload.amount,
      currency: payload.currency,
      exchange_rate: payload.exchangeRate,
      base_amount: payload.baseAmount,
      expense_date: payload.expenseDate,
      split_method: payload.splitMethod,
      is_multi_payer: payload.isMultiPayer,
      recurring_expense_id: recurringId,
      occurrence_date: occurrenceDate,
    })
    .select('id')
    .single();

  if (createErr || !createdExp) {
    throw new Error(createErr?.message ?? 'Failed to create expense');
  }

  const { error: splitsErr } = await supabase.from('expense_splits').insert(
    payload.splits.map((s) => ({
      expense_id: createdExp.id,
      user_id: s.user_id,
      paid_amount: s.paid_amount,
      paid_base_amount: s.paid_base_amount,
      owed_amount: s.owed_amount,
      owed_base_amount: s.owed_base_amount,
      split_value: s.split_value,
    }))
  );

  if (splitsErr) throw new Error(splitsErr.message);
  emitRealtimeSync(payload.groupId);
}

export async function deleteExpenseRecord(expenseId: string, isDemo: boolean): Promise<void> {
  if (isDemo) {
    const store = readDemoStore();
    store.expenses = store.expenses.filter((e) => e.id !== expenseId);
    writeDemoStore(store);
    return;
  }

  const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
  if (error) throw new Error(error.message);
  emitRealtimeSync();
}

export async function createSettlementRecord(
  params: {
    groupId: string;
    fromUserId: string;
    toUserId: string;
    amount: number;
    currency: string;
    exchangeRate: number;
    baseAmount: number;
    settledAt: string;
    notes: string;
    createdBy: string;
  },
  isDemo: boolean
): Promise<void> {
  if (isDemo) {
    const store = readDemoStore();
    store.settlements.unshift({
      id: randomId(),
      group_id: params.groupId,
      from_user_id: params.fromUserId,
      to_user_id: params.toUserId,
      amount: params.amount,
      currency: params.currency,
      exchange_rate: params.exchangeRate,
      base_amount: params.baseAmount,
      settled_at: params.settledAt,
      notes: params.notes,
      created_by: params.createdBy,
      created_at: new Date().toISOString(),
    });
    writeDemoStore(store);
    return;
  }

  const { error } = await supabase.from('settlements').insert({
    group_id: params.groupId,
    from_user_id: params.fromUserId,
    to_user_id: params.toUserId,
    amount: params.amount,
    currency: params.currency,
    exchange_rate: params.exchangeRate,
    base_amount: params.baseAmount,
    settled_at: params.settledAt,
    notes: params.notes,
    created_by: params.createdBy,
  });

  if (error) throw new Error(error.message);
  emitRealtimeSync(params.groupId);
}

export async function updateSettlementRecord(
  params: {
    id: string;
    fromUserId: string;
    toUserId: string;
    amount: number;
    currency: string;
    exchangeRate: number;
    baseAmount: number;
    settledAt: string;
    notes: string;
  },
  isDemo: boolean
): Promise<void> {
  if (isDemo) {
    const store = readDemoStore();
    store.settlements = store.settlements.map((s) =>
      s.id === params.id
        ? {
            ...s,
            from_user_id: params.fromUserId,
            to_user_id: params.toUserId,
            amount: params.amount,
            currency: params.currency,
            exchange_rate: params.exchangeRate,
            base_amount: params.baseAmount,
            settled_at: params.settledAt,
            notes: params.notes,
          }
        : s
    );
    writeDemoStore(store);
    return;
  }

  const { error } = await supabase
    .from('settlements')
    .update({
      from_user_id: params.fromUserId,
      to_user_id: params.toUserId,
      amount: params.amount,
      currency: params.currency,
      exchange_rate: params.exchangeRate,
      base_amount: params.baseAmount,
      settled_at: params.settledAt,
      notes: params.notes,
    })
    .eq('id', params.id);

  if (error) throw new Error(error.message);
  emitRealtimeSync();
}

export async function deleteSettlementRecord(settlementId: string, isDemo: boolean): Promise<void> {
  if (isDemo) {
    const store = readDemoStore();
    store.settlements = store.settlements.filter((s) => s.id !== settlementId);
    writeDemoStore(store);
    return;
  }

  const { error } = await supabase.from('settlements').delete().eq('id', settlementId);
  if (error) throw new Error(error.message);
  emitRealtimeSync();
}

export async function saveRecurringRuleRecord(
  payload: SaveRecurringRulePayload,
  isDemo: boolean
): Promise<void> {
  const effectiveStart =
    payload.startDate <= payload.nextOccurrenceDate
      ? payload.startDate
      : payload.nextOccurrenceDate;
  const shouldBeActive =
    !payload.endDate || payload.nextOccurrenceDate <= payload.endDate;

  if (isDemo) {
    const store = readDemoStore();
    if (payload.id) {
      store.recurringExpenses = store.recurringExpenses.map((r) =>
        r.id === payload.id
          ? {
              ...r,
              paid_by: payload.paidBy,
              title: payload.title,
              notes: payload.notes,
              category: payload.category,
              amount: payload.amount,
              currency: payload.currency,
              exchange_rate: payload.exchangeRate,
              base_amount: payload.baseAmount,
              split_method: payload.splitMethod,
              splits_template: payload.splitsTemplate,
              frequency: payload.frequency,
              start_date: effectiveStart,
              end_date: payload.endDate,
              next_occurrence_date: payload.nextOccurrenceDate,
              is_active: shouldBeActive ? r.is_active : false,
            }
          : r
      );
    } else {
      store.recurringExpenses.unshift({
        id: randomId(),
        group_id: payload.groupId,
        created_by: payload.createdBy,
        paid_by: payload.paidBy,
        title: payload.title,
        notes: payload.notes,
        category: payload.category,
        amount: payload.amount,
        currency: payload.currency,
        exchange_rate: payload.exchangeRate,
        base_amount: payload.baseAmount,
        split_method: payload.splitMethod,
        splits_template: payload.splitsTemplate,
        frequency: payload.frequency,
        start_date: effectiveStart,
        end_date: payload.endDate,
        next_occurrence_date: payload.nextOccurrenceDate,
        last_generated_date: null,
        is_active: shouldBeActive,
        created_at: new Date().toISOString(),
      });
    }
    writeDemoStore(store);
    if (!payload.id) {
      await syncDueRecurringExpenses(payload.groupId, true);
    }
    return;
  }

  if (payload.id) {
    const updateBody: Record<string, unknown> = {
      paid_by: payload.paidBy,
      title: payload.title,
      notes: payload.notes,
      category: payload.category,
      amount: payload.amount,
      currency: payload.currency,
      exchange_rate: payload.exchangeRate,
      base_amount: payload.baseAmount,
      split_method: payload.splitMethod,
      splits_template: payload.splitsTemplate,
      frequency: payload.frequency,
      start_date: effectiveStart,
      end_date: payload.endDate,
      next_occurrence_date: payload.nextOccurrenceDate,
    };
    if (!shouldBeActive) {
      updateBody.is_active = false;
    }

    const { error } = await supabase
      .from('recurring_expenses')
      .update(updateBody)
      .eq('id', payload.id);

    if (error) throw new Error(error.message);
    emitRealtimeSync(payload.groupId);
    return;
  }

  const { error } = await supabase.from('recurring_expenses').insert({
    group_id: payload.groupId,
    created_by: payload.createdBy,
    paid_by: payload.paidBy,
    title: payload.title,
    notes: payload.notes,
    category: payload.category,
    amount: payload.amount,
    currency: payload.currency,
    exchange_rate: payload.exchangeRate,
    base_amount: payload.baseAmount,
    split_method: payload.splitMethod,
    splits_template: payload.splitsTemplate,
    frequency: payload.frequency,
    start_date: effectiveStart,
    end_date: payload.endDate,
    next_occurrence_date: payload.nextOccurrenceDate,
    last_generated_date: null,
    is_active: shouldBeActive,
  });

  if (error) throw new Error(error.message);
  await syncDueRecurringExpenses(payload.groupId, false);
  emitRealtimeSync(payload.groupId);
}

export async function toggleRecurringRule(
  recurringId: string,
  isActive: boolean,
  isDemo: boolean
): Promise<void> {
  if (isDemo) {
    const store = readDemoStore();
    store.recurringExpenses = store.recurringExpenses.map((r) =>
      r.id === recurringId ? { ...r, is_active: isActive } : r
    );
    writeDemoStore(store);
    return;
  }

  const { error } = await supabase
    .from('recurring_expenses')
    .update({ is_active: isActive })
    .eq('id', recurringId);
  if (error) throw new Error(error.message);
  emitRealtimeSync();
}

export async function deleteRecurringRule(recurringId: string, isDemo: boolean): Promise<void> {
  if (isDemo) {
    const store = readDemoStore();
    store.recurringExpenses = store.recurringExpenses.filter((r) => r.id !== recurringId);
    writeDemoStore(store);
    return;
  }

  const { error } = await supabase.from('recurring_expenses').delete().eq('id', recurringId);
  if (error) throw new Error(error.message);
  emitRealtimeSync();
}

export interface SplitwiseBatchImportParams {
  target:
    | { mode: 'existing'; groupId: string; baseCurrency: string }
    | {
        mode: 'new';
        name: string;
        baseCurrency: string;
        autoCreateDemoMembers?: boolean;
      };
  currentUserId: string;
  currentUserName: string;
  parsed: SplitwiseParseResult;
  columnToUserId: Record<number, string>;
  ratesToBase: Record<string, number>;
  onProgress?: (done: number, total: number) => void;
}

export async function importSplitwiseBatch(
  params: SplitwiseBatchImportParams,
  isDemo: boolean
): Promise<{ groupId: string; importedExpenses: number; importedSettlements: number }> {
  const { target, currentUserId, currentUserName, parsed, ratesToBase, onProgress } = params;
  const effectiveMapping: Record<number, string> = { ...params.columnToUserId };

  if (isDemo) {
    const store = readDemoStore();
    const now = new Date().toISOString();
    let groupId = '';
    const baseCurrency = target.baseCurrency;

    if (target.mode === 'existing') {
      groupId = target.groupId;
    } else {
      const newGroup: Group = {
        id: randomId(),
        name: target.name.trim() || 'Splitwise',
        description: 'Importato da Splitwise',
        base_currency: baseCurrency,
        invite_code: randomInviteCode(),
        created_by: currentUserId,
        created_at: now,
      };
      store.groups.unshift(newGroup);
      store.groupMembers.push({
        id: randomId(),
        group_id: newGroup.id,
        user_id: currentUserId,
        role: 'owner',
        joined_at: now,
      });
      groupId = newGroup.id;

      // In local demo mode, automatically create profiles & memberships for CSV participants
      if (target.autoCreateDemoMembers) {
        const cleanSelf = currentUserName.replace(/\(.*?\)/g, '').trim().toLowerCase();
        parsed.memberColumns.forEach((colName, idx) => {
          const normalizedCol = colName.trim().toLowerCase();
          if (
            normalizedCol === cleanSelf ||
            (cleanSelf.length >= 3 && normalizedCol.includes(cleanSelf.split(' ')[0]))
          ) {
            effectiveMapping[idx] = currentUserId;
            return;
          }

          let existingProf = store.profiles.find(
            (p) => p.full_name.replace(/\(.*?\)/g, '').trim().toLowerCase() === normalizedCol
          );
          if (!existingProf) {
            existingProf = {
              id: randomId(),
              email: null,
              full_name: colName.trim(),
              avatar_url: null,
              preferred_design: 'material3',
              preferred_mode: 'light',
              preferred_language: 'it',
              created_at: now,
            };
            store.profiles.push(existingProf);
          }

          if (
            !store.groupMembers.some(
              (gm) => gm.group_id === groupId && gm.user_id === existingProf!.id
            )
          ) {
            store.groupMembers.push({
              id: randomId(),
              group_id: groupId,
              user_id: existingProf.id,
              role: 'member',
              joined_at: now,
            });
          }
          effectiveMapping[idx] = existingProf.id;
        });
      }
    }

    const { expenses, settlements } = buildMappedImportRecords({
      parsed,
      columnToUserId: effectiveMapping,
      baseCurrency,
      ratesToBase,
    });

    for (const s of settlements) {
      store.settlements.push({
        id: randomId(),
        group_id: groupId,
        from_user_id: s.fromUserId,
        to_user_id: s.toUserId,
        amount: s.amount,
        currency: s.currency,
        exchange_rate: s.exchangeRate,
        base_amount: s.baseAmount,
        settled_at: s.settledAt,
        notes: s.notes,
        created_by: currentUserId,
        created_at: now,
      });
    }

    for (const e of expenses) {
      store.expenses.push({
        id: randomId(),
        group_id: groupId,
        created_by: currentUserId,
        paid_by: e.paidBy,
        title: e.title,
        notes: e.notes,
        category: e.category,
        amount: e.amount,
        currency: e.currency,
        exchange_rate: e.exchangeRate,
        base_amount: e.baseAmount,
        expense_date: e.expenseDate,
        split_method: 'exact',
        is_multi_payer: e.isMultiPayer,
        recurring_expense_id: null,
        occurrence_date: null,
        created_at: now,
        splits: e.splits,
      });
    }

    onProgress?.(expenses.length + settlements.length, expenses.length + settlements.length);
    writeDemoStore(store);

    return {
      groupId,
      importedExpenses: expenses.length,
      importedSettlements: settlements.length,
    };
  }

  // Live Supabase Import
  let groupId = '';
  const baseCurrency = target.baseCurrency;

  if (target.mode === 'existing') {
    groupId = target.groupId;
  } else {
    const createdGroup = await createNewGroup(
      {
        name: target.name.trim() || 'Splitwise',
        description: 'Importato da Splitwise',
        baseCurrency,
        userId: currentUserId,
      },
      false
    );
    groupId = createdGroup.id;
  }

  const { expenses, settlements } = buildMappedImportRecords({
    parsed,
    columnToUserId: effectiveMapping,
    baseCurrency,
    ratesToBase,
  });

  const totalOps = expenses.length + settlements.length;
  let completedOps = 0;

  if (settlements.length > 0) {
    const { error: setErr } = await supabase.from('settlements').insert(
      settlements.map((s) => ({
        group_id: groupId,
        from_user_id: s.fromUserId,
        to_user_id: s.toUserId,
        amount: s.amount,
        currency: s.currency,
        exchange_rate: s.exchangeRate,
        base_amount: s.baseAmount,
        settled_at: s.settledAt,
        notes: s.notes,
        created_by: currentUserId,
      }))
    );
    if (setErr) throw new Error(setErr.message);
    completedOps += settlements.length;
    onProgress?.(completedOps, totalOps);
  }

  // Insert expenses in chunks of 25 for fast batch inserts with split foreign keys
  const CHUNK_SIZE = 25;
  for (let i = 0; i < expenses.length; i += CHUNK_SIZE) {
    const batch = expenses.slice(i, i + CHUNK_SIZE);
    const { data: insertedRows, error: expErr } = await supabase
      .from('expenses')
      .insert(
        batch.map((e) => ({
          group_id: groupId,
          created_by: currentUserId,
          paid_by: e.paidBy,
          title: e.title,
          notes: e.notes,
          category: e.category,
          amount: e.amount,
          currency: e.currency,
          exchange_rate: e.exchangeRate,
          base_amount: e.baseAmount,
          expense_date: e.expenseDate,
          split_method: 'exact',
          is_multi_payer: e.isMultiPayer,
        }))
      )
      .select('id');

    if (expErr || !insertedRows) {
      throw new Error(expErr?.message ?? 'Failed to import expenses');
    }

    const allSplitsPayload = insertedRows.flatMap((row, idx) =>
      batch[idx].splits.map((sp) => ({
        expense_id: row.id,
        user_id: sp.user_id,
        paid_amount: sp.paid_amount,
        paid_base_amount: sp.paid_base_amount,
        owed_amount: sp.owed_amount,
        owed_base_amount: sp.owed_base_amount,
        split_value: sp.split_value,
      }))
    );

    if (allSplitsPayload.length > 0) {
      const { error: splitErr } = await supabase
        .from('expense_splits')
        .insert(allSplitsPayload);
      if (splitErr) throw new Error(splitErr.message);
    }

    completedOps += batch.length;
    onProgress?.(completedOps, totalOps);
  }

  emitRealtimeSync(groupId);
  return {
    groupId,
    importedExpenses: expenses.length,
    importedSettlements: settlements.length,
  };
}

export function subscribeToGroupRealtime(
  groupId: string,
  isDemo: boolean,
  onSyncNeeded: () => void
): () => void {
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleSync = (withTrailingSettle = false) => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onSyncNeeded();
    }, 100);

    if (withTrailingSettle) {
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        onSyncNeeded();
      }, 650);
    }
  };

  const onBroadcast: SyncListener = (changedGroupId) => {
    if (!changedGroupId || changedGroupId === groupId) {
      scheduleSync(false);
    }
  };
  broadcastListeners.add(onBroadcast);

  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      scheduleSync(false);
    }
  };
  const onOnline = () => scheduleSync(false);

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('online', onOnline);

  if (isDemo || !isSupabaseConfigured) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DEMO_STORE_KEY) scheduleSync(false);
    };
    window.addEventListener('storage', onStorage);
    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (settleTimer) clearTimeout(settleTimer);
      broadcastListeners.delete(onBroadcast);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('storage', onStorage);
    };
  }

  ensureSharedBroadcastChannel();

  let hasSubscribedOnce = false;
  const channel = supabase
    .channel(`equisplit-group-${groupId}-${Math.random().toString(36).slice(2, 7)}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'groups', filter: `id=eq.${groupId}` },
      () => scheduleSync(false)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'expenses', filter: `group_id=eq.${groupId}` },
      () => scheduleSync(true)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'expense_splits' },
      () => scheduleSync(false)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'settlements', filter: `group_id=eq.${groupId}` },
      () => scheduleSync(false)
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'recurring_expenses',
        filter: `group_id=eq.${groupId}`,
      },
      () => scheduleSync(false)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'group_members', filter: `group_id=eq.${groupId}` },
      () => scheduleSync(false)
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        if (hasSubscribedOnce) {
          scheduleSync(false);
        }
        hasSubscribedOnce = true;
      }
    });

  // Gentle safety heartbeat while visible & online (covers silently dropped carrier WebSocket frames)
  const pollInterval = setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      onSyncNeeded();
    }
  }, 15000);

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    if (settleTimer) clearTimeout(settleTimer);
    clearInterval(pollInterval);
    broadcastListeners.delete(onBroadcast);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('online', onOnline);
    void supabase.removeChannel(channel);
  };
}

export function subscribeToDashboardRealtime(
  userId: string,
  isDemo: boolean,
  onSyncNeeded: () => void
): () => void {
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleSync = (withTrailingSettle = false) => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onSyncNeeded();
    }, 120);

    if (withTrailingSettle) {
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        onSyncNeeded();
      }, 650);
    }
  };

  const onBroadcast: SyncListener = () => scheduleSync(false);
  broadcastListeners.add(onBroadcast);

  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      scheduleSync(false);
    }
  };
  const onOnline = () => scheduleSync(false);

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('online', onOnline);

  if (isDemo || !isSupabaseConfigured) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DEMO_STORE_KEY) scheduleSync(false);
    };
    window.addEventListener('storage', onStorage);
    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (settleTimer) clearTimeout(settleTimer);
      broadcastListeners.delete(onBroadcast);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('storage', onStorage);
    };
  }

  ensureSharedBroadcastChannel();

  let hasSubscribedOnce = false;
  const channel = supabase
    .channel(`equisplit-dashboard-${userId}-${Math.random().toString(36).slice(2, 7)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'groups' }, () =>
      scheduleSync(false)
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members' }, () =>
      scheduleSync(false)
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, () =>
      scheduleSync(true)
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: 'expense_splits' }, () =>
      scheduleSync(false)
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: 'settlements' }, () =>
      scheduleSync(false)
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        if (hasSubscribedOnce) {
          scheduleSync(false);
        }
        hasSubscribedOnce = true;
      }
    });

  const pollInterval = setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      onSyncNeeded();
    }
  }, 15000);

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    if (settleTimer) clearTimeout(settleTimer);
    clearInterval(pollInterval);
    broadcastListeners.delete(onBroadcast);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('online', onOnline);
    void supabase.removeChannel(channel);
  };
}
