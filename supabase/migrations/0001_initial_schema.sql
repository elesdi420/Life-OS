-- Personal OS v4.0 — Phase 2 Supabase PostgreSQL Schema & Row Level Security (RLS) Blueprint
-- Status: Ready for Owner approval & Supabase project provisioning (NOT executed automatically in Phase 1 Local-First MVP).

create extension if not exists "pgcrypto";

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text,
  timezone text not null default 'Asia/Ho_Chi_Minh',
  locale text not null default 'vi-VN',
  currency text not null default 'VND',
  working_schedule jsonb not null default '{"days":[1,2,3,4,5,6],"start_time":"08:30","end_time":"17:30"}',
  preferences jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  display_id text not null,
  title text not null,
  description text,
  module text not null,
  scope text not null default 'PERSONAL',
  status text not null default 'NEW',
  priority text not null default 'P2',
  importance text not null default 'HIGH',
  urgency text not null default 'LOW',
  assigned_agent_id text,
  due_at date,
  estimated_minutes integer,
  next_action text,
  completion_criteria text,
  evidence text,
  source_reference text,
  verification_status text not null default 'USER_REPORTED',
  requires_approval boolean not null default false,
  approval_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  archived_at timestamptz,
  revision integer not null default 1,
  is_demo boolean not null default false,
  unique (owner_id, display_id)
);

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  account_type text not null,
  opening_balance bigint not null default 0,
  reserved_amount bigint not null default 0 check (reserved_amount >= 0),
  currency text not null default 'VND',
  reconciliation_status text not null default 'UNRECONCILED',
  reconciled_at timestamptz,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_demo boolean not null default false
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id),
  destination_account_id uuid references public.accounts(id),
  transaction_type text not null check (transaction_type in ('INCOME', 'EXPENSE', 'TRANSFER')),
  amount bigint not null check (amount > 0),
  category_id text,
  status text not null default 'CONFIRMED' check (status in ('EXPECTED', 'CONFIRMED', 'CANCELLED')),
  verification_status text not null default 'USER_REPORTED',
  transaction_date date not null,
  description text not null,
  source_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_demo boolean not null default false
);

create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  request_code text not null,
  requested_action text not null,
  category text not null,
  target_entity text not null,
  target_id text,
  requester text not null,
  risk_level text not null,
  scope text not null,
  status text not null default 'PENDING',
  decision_maker text,
  decision_reason text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  is_demo boolean not null default false,
  unique (owner_id, request_code)
);

create table if not exists public.knowledge_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  content text not null,
  module text not null,
  tags text[] not null default '{}',
  linked_task_id uuid references public.tasks(id) on delete set null,
  source_reference text,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_demo boolean not null default false
);

create table if not exists public.module_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  module text not null,
  entry_type text not null,
  title text not null,
  detail text,
  entry_date date not null,
  metric_value numeric,
  metric_unit text,
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_demo boolean not null default false
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  previous_value jsonb,
  new_value jsonb,
  timestamp timestamptz not null default now(),
  result text not null default 'SUCCESS',
  detail text
);

-- Mandatory Row Level Security (Section 12.2: single-owner strict isolation)
alter table public.user_profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.accounts enable row level security;
alter table public.transactions enable row level security;
alter table public.approvals enable row level security;
alter table public.knowledge_notes enable row level security;
alter table public.module_entries enable row level security;
alter table public.audit_logs enable row level security;

create policy "owner_profile_only" on public.user_profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "owner_tasks_only" on public.tasks for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_accounts_only" on public.accounts for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_transactions_only" on public.transactions for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_approvals_only" on public.approvals for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_knowledge_only" on public.knowledge_notes for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_module_entries_only" on public.module_entries for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
-- Append-only audit logs in production (SELECT + INSERT only; no UPDATE/DELETE policy)
create policy "owner_audit_read" on public.audit_logs for select using (auth.uid() = owner_id);
create policy "owner_audit_insert" on public.audit_logs for insert with check (auth.uid() = owner_id);
