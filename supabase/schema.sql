-- ============================================================================
-- EquiSplit — Collaborative Group Expense Tracker
-- Complete Supabase PostgreSQL Schema, RLS Policies, Realtime & Recurring Cron
-- Paste and execute this entire script in the Supabase SQL Editor.
-- ============================================================================

-- Enable required extensions
create extension if not exists "pgcrypto";
-- Optional: enable pg_cron if supported on your Supabase plan (Dashboard -> Database -> Extensions)
create extension if not exists "pg_cron";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- 1.1 User Profiles (synced automatically from auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default 'User',
  avatar_url text,
  preferred_design text not null default 'material3'
    check (preferred_design in ('material3', 'liquid-glass')),
  preferred_mode text not null default 'light'
    check (preferred_mode in ('light', 'dark')),
  preferred_language text not null default 'en'
    check (preferred_language in ('en', 'it')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1.2 Groups
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  description text not null default '',
  base_currency text not null default 'EUR' check (char_length(base_currency) = 3),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1.3 Group Members
create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

-- 1.4 Recurring Expenses (templates for automatic generation)
create table if not exists public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  paid_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  notes text not null default '',
  category text not null default 'other',
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null check (char_length(currency) = 3),
  exchange_rate numeric(18, 6) not null default 1 check (exchange_rate > 0),
  base_amount numeric(14, 2) not null check (base_amount > 0),
  split_method text not null default 'equal'
    check (split_method in ('equal', 'exact', 'percentage', 'shares')),
  -- JSON array of { user_id, paid_amount, paid_base_amount, owed_amount, owed_base_amount, split_value }
  splits_template jsonb not null default '[]'::jsonb,
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  start_date date not null,
  end_date date,
  next_occurrence_date date not null,
  last_generated_date date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);

-- 1.5 Expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  paid_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  notes text not null default '',
  category text not null default 'other',
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null check (char_length(currency) = 3),
  exchange_rate numeric(18, 6) not null default 1 check (exchange_rate > 0),
  base_amount numeric(14, 2) not null check (base_amount > 0),
  expense_date date not null default current_date,
  split_method text not null default 'equal'
    check (split_method in ('equal', 'exact', 'percentage', 'shares')),
  is_multi_payer boolean not null default false,
  recurring_expense_id uuid references public.recurring_expenses(id) on delete set null,
  occurrence_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Prevent duplicate recurring expense occurrences across pg_cron and client-side checks
create unique index if not exists expenses_recurring_occurrence_idx
  on public.expenses (recurring_expense_id, occurrence_date)
  where recurring_expense_id is not null;

create index if not exists expenses_group_date_idx
  on public.expenses (group_id, expense_date desc);

-- 1.6 Expense Splits (tracks both multi-payer contributions and owed splits per member)
create table if not exists public.expense_splits (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  paid_amount numeric(14, 2) not null default 0 check (paid_amount >= 0),
  paid_base_amount numeric(14, 2) not null default 0 check (paid_base_amount >= 0),
  owed_amount numeric(14, 2) not null default 0 check (owed_amount >= 0),
  owed_base_amount numeric(14, 2) not null default 0 check (owed_base_amount >= 0),
  split_value numeric(14, 4),
  unique (expense_id, user_id)
);

create index if not exists expense_splits_expense_idx
  on public.expense_splits (expense_id);

-- 1.7 Settlements (reimbursements between debtor and creditor)
create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  from_user_id uuid not null references public.profiles(id) on delete cascade,
  to_user_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null check (char_length(currency) = 3),
  exchange_rate numeric(18, 6) not null default 1 check (exchange_rate > 0),
  base_amount numeric(14, 2) not null check (base_amount > 0),
  settled_at date not null default current_date,
  notes text not null default '',
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (from_user_id <> to_user_id)
);

create index if not exists settlements_group_date_idx
  on public.settlements (group_id, settled_at desc);

-- ============================================================================
-- 2. TRIGGERS & AUTH AUTOMATION
-- ============================================================================

-- 2.1 Automatically create profile on new auth.users sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  derived_name text;
begin
  derived_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(coalesce(new.email, 'User'), '@', 1)
  );

  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    derived_name,
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name),
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2.2 Automatically add group creator as 'owner' in group_members
create or replace function public.handle_new_group()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.group_members (group_id, user_id, role)
  values (new.id, new.created_by, 'owner')
  on conflict (group_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_group_created on public.groups;
create trigger on_group_created
  after insert on public.groups
  for each row execute function public.handle_new_group();

-- 2.3 Updated_at timestamp helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_groups_updated_at on public.groups;
create trigger set_groups_updated_at
  before update on public.groups
  for each row execute function public.set_updated_at();

drop trigger if exists set_expenses_updated_at on public.expenses;
create trigger set_expenses_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

drop trigger if exists set_recurring_updated_at on public.recurring_expenses;
create trigger set_recurring_updated_at
  before update on public.recurring_expenses
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 3. SECURITY DEFINER HELPERS & INVITE RPCs
-- ============================================================================

-- Check whether the current authenticated user belongs to a group (avoids RLS recursion)
create or replace function public.is_group_member(_group_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members
    where group_id = _group_id
      and user_id = auth.uid()
  );
$$;

-- Check whether the current authenticated user is an owner of a group
create or replace function public.is_group_owner(_group_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members
    where group_id = _group_id
      and user_id = auth.uid()
      and role = 'owner'
  );
$$;

-- Check whether the current authenticated user shares any group or group history with target profile
create or replace function public.shares_group_with(_profile_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members gm1
    join public.group_members gm2 on gm1.group_id = gm2.group_id
    where gm1.user_id = auth.uid()
      and gm2.user_id = _profile_id
  )
  or exists (
    select 1
    from public.group_members gm
    join public.expenses e on e.group_id = gm.group_id
    left join public.expense_splits es on es.expense_id = e.id
    where gm.user_id = auth.uid()
      and (e.paid_by = _profile_id or e.created_by = _profile_id or es.user_id = _profile_id)
  )
  or exists (
    select 1
    from public.group_members gm
    join public.settlements s on s.group_id = gm.group_id
    where gm.user_id = auth.uid()
      and (s.from_user_id = _profile_id or s.to_user_id = _profile_id)
  );
$$;

-- Atomically leave a group or remove a settled member, promoting the earliest remaining member if owner leaves
create or replace function public.leave_or_remove_group_member(
  _group_id uuid,
  _target_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  target_role text;
  next_owner_member_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  if caller_id <> _target_user_id and not public.is_group_owner(_group_id) then
    raise exception 'Not authorized to remove this member';
  end if;

  select role into target_role
  from public.group_members
  where group_id = _group_id
    and user_id = _target_user_id;

  if target_role is null then
    return false;
  end if;

  -- If the departing member is an owner and other members exist, promote the earliest remaining member
  if target_role = 'owner' then
    if not exists (
      select 1
      from public.group_members
      where group_id = _group_id
        and user_id <> _target_user_id
        and role = 'owner'
    ) then
      select id into next_owner_member_id
      from public.group_members
      where group_id = _group_id
        and user_id <> _target_user_id
      order by joined_at asc
      limit 1;

      if next_owner_member_id is not null then
        update public.group_members
        set role = 'owner'
        where id = next_owner_member_id;
      end if;
    end if;
  end if;

  delete from public.group_members
  where group_id = _group_id
    and user_id = _target_user_id;

  return true;
end;
$$;

-- Preview basic group metadata from an invite code before joining
create or replace function public.preview_group_by_invite(_invite_code text)
returns table (
  id uuid,
  name text,
  description text,
  base_currency text,
  member_count bigint,
  already_member boolean
)
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  return query
  select
    g.id,
    g.name,
    g.description,
    g.base_currency,
    (select count(*) from public.group_members gm where gm.group_id = g.id) as member_count,
    public.is_group_member(g.id) as already_member
  from public.groups g
  where upper(trim(g.invite_code)) = upper(trim(_invite_code))
  limit 1;
end;
$$;

-- Join a group securely using its invite code
create or replace function public.join_group_by_invite(_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target_group_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select g.id into target_group_id
  from public.groups g
  where upper(trim(g.invite_code)) = upper(trim(_invite_code))
  limit 1;

  if target_group_id is null then
    raise exception 'Invalid invite code';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (target_group_id, auth.uid(), 'member')
  on conflict (group_id, user_id) do nothing;

  return target_group_id;
end;
$$;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;
alter table public.settlements enable row level security;
alter table public.recurring_expenses enable row level security;

-- 4.1 profiles policies
drop policy if exists "profiles_select_self_or_groupmates" on public.profiles;
create policy "profiles_select_self_or_groupmates"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.shares_group_with(id));

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- 4.2 groups policies
drop policy if exists "groups_select_members" on public.groups;
create policy "groups_select_members"
  on public.groups for select
  to authenticated
  using (created_by = auth.uid() or public.is_group_member(id));

drop policy if exists "groups_insert_authenticated" on public.groups;
create policy "groups_insert_authenticated"
  on public.groups for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "groups_update_members" on public.groups;
create policy "groups_update_members"
  on public.groups for update
  to authenticated
  using (public.is_group_member(id))
  with check (public.is_group_member(id));

drop policy if exists "groups_delete_owner" on public.groups;
create policy "groups_delete_owner"
  on public.groups for delete
  to authenticated
  using (public.is_group_owner(id));

-- 4.3 group_members policies
drop policy if exists "group_members_select_members" on public.group_members;
create policy "group_members_select_members"
  on public.group_members for select
  to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "group_members_update_owner" on public.group_members;
create policy "group_members_update_owner"
  on public.group_members for update
  to authenticated
  using (public.is_group_owner(group_id))
  with check (public.is_group_owner(group_id));

drop policy if exists "group_members_delete_self_or_owner" on public.group_members;
create policy "group_members_delete_self_or_owner"
  on public.group_members for delete
  to authenticated
  using (user_id = auth.uid() or public.is_group_owner(group_id));

-- 4.4 expenses policies
drop policy if exists "expenses_select_members" on public.expenses;
create policy "expenses_select_members"
  on public.expenses for select
  to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "expenses_insert_members" on public.expenses;
create policy "expenses_insert_members"
  on public.expenses for insert
  to authenticated
  with check (public.is_group_member(group_id));

drop policy if exists "expenses_update_members" on public.expenses;
create policy "expenses_update_members"
  on public.expenses for update
  to authenticated
  using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

drop policy if exists "expenses_delete_members" on public.expenses;
create policy "expenses_delete_members"
  on public.expenses for delete
  to authenticated
  using (public.is_group_member(group_id));

-- 4.5 expense_splits policies
drop policy if exists "expense_splits_select_members" on public.expense_splits;
create policy "expense_splits_select_members"
  on public.expense_splits for select
  to authenticated
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_splits.expense_id
        and public.is_group_member(e.group_id)
    )
  );

drop policy if exists "expense_splits_insert_members" on public.expense_splits;
create policy "expense_splits_insert_members"
  on public.expense_splits for insert
  to authenticated
  with check (
    exists (
      select 1 from public.expenses e
      where e.id = expense_splits.expense_id
        and public.is_group_member(e.group_id)
    )
  );

drop policy if exists "expense_splits_update_members" on public.expense_splits;
create policy "expense_splits_update_members"
  on public.expense_splits for update
  to authenticated
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_splits.expense_id
        and public.is_group_member(e.group_id)
    )
  );

drop policy if exists "expense_splits_delete_members" on public.expense_splits;
create policy "expense_splits_delete_members"
  on public.expense_splits for delete
  to authenticated
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_splits.expense_id
        and public.is_group_member(e.group_id)
    )
  );

-- 4.6 settlements policies
drop policy if exists "settlements_select_members" on public.settlements;
create policy "settlements_select_members"
  on public.settlements for select
  to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "settlements_insert_members" on public.settlements;
create policy "settlements_insert_members"
  on public.settlements for insert
  to authenticated
  with check (public.is_group_member(group_id));

drop policy if exists "settlements_update_members" on public.settlements;
create policy "settlements_update_members"
  on public.settlements for update
  to authenticated
  using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

drop policy if exists "settlements_delete_members" on public.settlements;
create policy "settlements_delete_members"
  on public.settlements for delete
  to authenticated
  using (public.is_group_member(group_id));

-- 4.7 recurring_expenses policies
drop policy if exists "recurring_select_members" on public.recurring_expenses;
create policy "recurring_select_members"
  on public.recurring_expenses for select
  to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "recurring_insert_members" on public.recurring_expenses;
create policy "recurring_insert_members"
  on public.recurring_expenses for insert
  to authenticated
  with check (public.is_group_member(group_id));

drop policy if exists "recurring_update_members" on public.recurring_expenses;
create policy "recurring_update_members"
  on public.recurring_expenses for update
  to authenticated
  using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

drop policy if exists "recurring_delete_members" on public.recurring_expenses;
create policy "recurring_delete_members"
  on public.recurring_expenses for delete
  to authenticated
  using (public.is_group_member(group_id));

-- ============================================================================
-- 5. RECURRING EXPENSE AUTOMATION (SERVER-SIDE FUNCTION + PG_CRON)
-- ============================================================================

create or replace function public.advance_recurring_date(_current date, _frequency text)
returns date
language sql
immutable
as $$
  select case _frequency
    when 'weekly' then (_current + interval '7 days')::date
    when 'monthly' then (_current + interval '1 month')::date
    when 'yearly' then (_current + interval '1 year')::date
    else (_current + interval '1 month')::date
  end;
$$;

-- Idempotent generator callable both by pg_cron (for all groups) and by authenticated clients (for a specific group)
create or replace function public.process_due_recurring_expenses(_target_group_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  rec record;
  occ_date date;
  new_expense_id uuid;
  split_item jsonb;
  generated_count integer := 0;
  safety_counter integer;
begin
  -- When invoked by an authenticated user for a specific group, verify membership
  if auth.uid() is not null and _target_group_id is not null then
    if not public.is_group_member(_target_group_id) then
      raise exception 'Not authorized for this group';
    end if;
  end if;

  for rec in
    select *
    from public.recurring_expenses r
    where r.is_active = true
      and r.next_occurrence_date <= current_date
      and (_target_group_id is null or r.group_id = _target_group_id)
    for update skip locked
  loop
    occ_date := rec.next_occurrence_date;
    safety_counter := 0;

    while occ_date <= current_date and safety_counter < 120 loop
      safety_counter := safety_counter + 1;

      if rec.end_date is not null and occ_date > rec.end_date then
        update public.recurring_expenses
        set is_active = false,
            updated_at = now()
        where id = rec.id;
        exit;
      end if;

      -- Insert occurrence idempotently using the unique (recurring_expense_id, occurrence_date) index
      insert into public.expenses (
        group_id,
        created_by,
        paid_by,
        title,
        notes,
        category,
        amount,
        currency,
        exchange_rate,
        base_amount,
        expense_date,
        split_method,
        is_multi_payer,
        recurring_expense_id,
        occurrence_date
      )
      values (
        rec.group_id,
        rec.created_by,
        rec.paid_by,
        rec.title,
        rec.notes,
        rec.category,
        rec.amount,
        rec.currency,
        rec.exchange_rate,
        rec.base_amount,
        occ_date,
        rec.split_method,
        (
          select count(*) > 1
          from jsonb_array_elements(rec.splits_template) elem
          where coalesce((elem->>'paid_amount')::numeric, 0) > 0
        ),
        rec.id,
        occ_date
      )
      on conflict (recurring_expense_id, occurrence_date) where recurring_expense_id is not null
      do nothing
      returning id into new_expense_id;

      if new_expense_id is not null then
        generated_count := generated_count + 1;

        for split_item in select * from jsonb_array_elements(rec.splits_template)
        loop
          insert into public.expense_splits (
            expense_id,
            user_id,
            paid_amount,
            paid_base_amount,
            owed_amount,
            owed_base_amount,
            split_value
          )
          values (
            new_expense_id,
            (split_item->>'user_id')::uuid,
            coalesce((split_item->>'paid_amount')::numeric, 0),
            coalesce((split_item->>'paid_base_amount')::numeric, 0),
            coalesce((split_item->>'owed_amount')::numeric, 0),
            coalesce((split_item->>'owed_base_amount')::numeric, 0),
            nullif(split_item->>'split_value', '')::numeric
          )
          on conflict (expense_id, user_id) do nothing;
        end loop;
      end if;

      occ_date := public.advance_recurring_date(occ_date, rec.frequency);

      update public.recurring_expenses
      set last_generated_date = current_date,
          next_occurrence_date = occ_date,
          is_active = case
            when rec.end_date is not null and occ_date > rec.end_date then false
            else true
          end,
          updated_at = now()
      where id = rec.id;
    end loop;
  end loop;

  return generated_count;
end;
$$;

-- Schedule hourly pg_cron job if pg_cron extension is available
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('process-recurring-group-expenses')
    where exists (
      select 1 from cron.job where jobname = 'process-recurring-group-expenses'
    );

    perform cron.schedule(
      'process-recurring-group-expenses',
      '5 * * * *',
      $cron$select public.process_due_recurring_expenses(null);$cron$
    );
  end if;
exception
  when others then
    raise notice 'pg_cron scheduling skipped (extension not active on this tier). Client-side idempotent fallback remains active.';
end;
$$;

-- ============================================================================
-- 6. REALTIME PUBLICATIONS
-- ============================================================================

alter table public.groups replica identity full;
alter table public.group_members replica identity full;
alter table public.expenses replica identity full;
alter table public.expense_splits replica identity full;
alter table public.settlements replica identity full;
alter table public.recurring_expenses replica identity full;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'groups',
    'group_members',
    'expenses',
    'expense_splits',
    'settlements',
    'recurring_expenses'
  ]
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I;', tbl);
    end if;
  end loop;
end;
$$;
