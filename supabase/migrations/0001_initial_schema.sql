-- Personal OS / LifeOS Command v4.3 — Complete Phase 2 Supabase PostgreSQL Schema & Row Level Security (RLS) Blueprint
-- Covers all 19 Local-First Dexie v3 entity tables + Commercial SaaS Billing (`plans`, `subscriptions`).
-- Status: Ready for Owner approval & Supabase project provisioning (NOT executed automatically in Local-First mode).

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. OWNER PROFILE & WORKSPACE PREFERENCES
-- ============================================================================
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text,
  timezone text not null default 'UTC',
  locale text not null default 'en-US',
  currency text not null default 'USD',
  working_schedule jsonb not null default '{"days":[1,2,3,4,5],"start_time":"09:00","end_time":"18:00"}',
  preferences jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 2. COMMERCIAL SAAS PLANS & SUBSCRIPTIONS (Polar / LemonSqueezy / Stripe)
-- ============================================================================
create table if not exists public.plans (
  id text primary key,
  name text not null,
  price_monthly_cents integer not null default 0,
  price_lifetime_cents integer,
  currency text not null default 'USD',
  features jsonb not null default '[]',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.plans(id),
  provider text not null check (provider in ('POLAR', 'LEMONSQUEEZY', 'STRIPE', 'MANUAL')),
  provider_customer_id text,
  provider_subscription_id text unique,
  status text not null check (status in ('ACTIVE', 'TRIALING', 'PAST_DUE', 'CANCELLED', 'EXPIRED', 'LIFETIME')),
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 3. DYNAMIC PROJECT SPACES
-- ============================================================================
create table if not exists public.project_spaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  name text not null,
  description text,
  color text not null default '#007AFF',
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'PAUSED', 'ARCHIVED')),
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_demo boolean not null default false,
  unique (owner_id, code)
);

-- ============================================================================
-- 4. COMMAND & TASK OPERATIONS
-- ============================================================================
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
  project_id uuid references public.project_spaces(id) on delete set null,
  assigned_agent_id text,
  due_at date,
  estimated_minutes integer,
  next_action text,
  completion_criteria text,
  evidence text,
  source_id text,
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

create table if not exists public.task_dependencies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  depends_on_task_id uuid not null references public.tasks(id) on delete cascade,
  dependency_type text not null check (dependency_type in ('BLOCKS', 'RELATED')),
  is_demo boolean not null default false,
  unique (owner_id, task_id, depends_on_task_id)
);

create table if not exists public.daily_focus (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  focus_date date not null,
  task_id uuid not null references public.tasks(id) on delete cascade,
  rank integer not null check (rank in (1, 2, 3)),
  is_override boolean not null default false,
  created_at timestamptz not null default now(),
  is_demo boolean not null default false,
  unique (owner_id, focus_date, rank),
  unique (owner_id, focus_date, task_id)
);

create table if not exists public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  content text,
  source_type text not null,
  source_reference text,
  status text not null default 'UNPROCESSED',
  linked_task_id uuid references public.tasks(id) on delete set null,
  clarification_note text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  is_demo boolean not null default false
);

-- ============================================================================
-- 5. DETERMINISTIC MULTI-CURRENCY FINANCE (Minor Units: VND đồng / USD cents)
-- ============================================================================
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  account_type text not null,
  opening_balance bigint not null default 0,
  reserved_amount bigint not null default 0 check (reserved_amount >= 0),
  currency text not null default 'USD',
  reconciliation_status text not null default 'UNRECONCILED',
  reconciled_at timestamptz,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_demo boolean not null default false
);

create table if not exists public.categories (
  id text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('INCOME', 'EXPENSE')),
  color text not null,
  is_demo boolean not null default false,
  primary key (owner_id, id)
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

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  category_id text not null,
  period_start date not null,
  period_end date not null,
  allocated_amount bigint not null check (allocated_amount > 0),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'ARCHIVED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_demo boolean not null default false
);

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  creditor text not null,
  outstanding_amount bigint not null check (outstanding_amount >= 0),
  installment_amount bigint check (installment_amount is null or installment_amount >= 0),
  due_date date,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'PAID', 'OVERDUE')),
  verification_status text not null default 'USER_REPORTED',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_demo boolean not null default false
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  module text not null,
  project_id uuid references public.project_spaces(id) on delete set null,
  title text not null,
  target_value bigint not null check (target_value > 0),
  current_value bigint not null default 0 check (current_value >= 0),
  unit text not null default 'USD',
  target_date date,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'COMPLETED', 'PAUSED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_demo boolean not null default false
);

-- ============================================================================
-- 6. GOVERNANCE, INTELLIGENCE, REVIEWS & KNOWLEDGE
-- ============================================================================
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

create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  week_end date not null,
  calculated_income bigint,
  calculated_expenses bigint,
  calculated_available_funds bigint,
  reported_income bigint,
  reported_expenses bigint,
  reported_available_funds bigint,
  career_summary text,
  project_summary text,
  learning_summary text,
  average_sleep_hours numeric,
  gym_sessions integer,
  mobility_summary text,
  achievements text,
  obstacles text,
  risks text,
  lessons_learned text,
  next_week_priorities text[] not null default '{}',
  proposed_budget_adjustments text,
  proposed_schedule_adjustments text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_demo boolean not null default false,
  unique (owner_id, week_start, week_end)
);

create table if not exists public.agents (
  id text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  role text not null,
  capabilities text[] not null default '{}',
  restrictions text[] not null default '{}',
  integration_status text not null default 'MANUAL_HANDOFF',
  last_verified_at timestamptz,
  notes text,
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);

create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  source_type text not null,
  reference text not null,
  verification_status text not null default 'USER_REPORTED',
  last_checked_at timestamptz,
  is_demo boolean not null default false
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
  project_id uuid references public.project_spaces(id) on delete set null,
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

-- ============================================================================
-- 7. PERFORMANCE INDEXES
-- ============================================================================
create index if not exists idx_tasks_owner_status_due on public.tasks (owner_id, status, due_at) where archived_at is null;
create index if not exists idx_tasks_owner_project on public.tasks (owner_id, project_id) where archived_at is null;
create index if not exists idx_tx_owner_date on public.transactions (owner_id, transaction_date desc);
create index if not exists idx_audit_owner_ts on public.audit_logs (owner_id, timestamp desc);

-- ============================================================================
-- 8. MANDATORY ROW LEVEL SECURITY (Multi-Tenant Single-Owner Isolation)
-- ============================================================================
alter table public.user_profiles enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.project_spaces enable row level security;
alter table public.tasks enable row level security;
alter table public.task_dependencies enable row level security;
alter table public.daily_focus enable row level security;
alter table public.inbox_items enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.debts enable row level security;
alter table public.goals enable row level security;
alter table public.approvals enable row level security;
alter table public.weekly_reviews enable row level security;
alter table public.agents enable row level security;
alter table public.sources enable row level security;
alter table public.knowledge_notes enable row level security;
alter table public.module_entries enable row level security;
alter table public.audit_logs enable row level security;

create policy "plans_public_read" on public.plans for select using (is_active = true);
create policy "owner_subscriptions_read" on public.subscriptions for select using (auth.uid() = owner_id);

create policy "owner_profile_only" on public.user_profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "owner_projects_only" on public.project_spaces for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_tasks_only" on public.tasks for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_deps_only" on public.task_dependencies for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_focus_only" on public.daily_focus for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_inbox_only" on public.inbox_items for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_accounts_only" on public.accounts for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_categories_only" on public.categories for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_transactions_only" on public.transactions for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_budgets_only" on public.budgets for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_debts_only" on public.debts for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_goals_only" on public.goals for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_approvals_only" on public.approvals for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_reviews_only" on public.weekly_reviews for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_agents_only" on public.agents for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_sources_only" on public.sources for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_knowledge_only" on public.knowledge_notes for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner_module_entries_only" on public.module_entries for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Append-only audit logs in production (SELECT + INSERT only; no UPDATE/DELETE policy)
create policy "owner_audit_read" on public.audit_logs for select using (auth.uid() = owner_id);
create policy "owner_audit_insert" on public.audit_logs for insert with check (auth.uid() = owner_id);
