# Personal OS / LifeOS Command v4.3 — Data Model (IndexedDB / Dexie Schema v3 + Supabase SQL)

Database name: `PersonalOSv4DB` | Schema version: `4.0.0` | Protocol version: `3.0`

## Tables & Constraints (19 Stores + 2 SaaS Billing Tables)

| Table | Primary Key | Unique / Indexed Columns | Notes |
| --- | --- | --- | --- |
| `user_profiles` | `id` | `updated_at` | Owner profile (`owner-local`), timezone, `locale` (`vi-VN`/`en-US`), `currency` (`VND`/`USD`/`EUR`/`SGD`), working schedule & persona |
| `project_spaces` | `id` (UUID) | `code`, `status`, `updated_at`, `is_demo` | Dynamic commercial/personal project spaces linking `tasks`, `goals`, and `module_entries` |
| `tasks` | `id` (UUID, immutable `BR-001`) | `&display_id` (unique `BR-002`), `module`, `status`, `priority`, `importance`, `urgency`, `due_at`, `assigned_agent_id`, `approval_id`, `archived_at`, `updated_at`, `is_demo` | Soft deletion via `archived_at`; quadrant strictly derived from `(importance, urgency)` (`BR-013`) |
| `task_dependencies` | `id` | `task_id`, `depends_on_task_id`, `is_demo` | `BLOCKS` or `RELATED` links between tasks |
| `daily_focus` | `id` | `focus_date`, `task_id`, `rank`, `is_demo` | Max 3 entries per `focus_date` enforced by `DailyFocusRepository` (`BR-006`) |
| `inbox_items` | `id` | `status`, `source_type`, `linked_task_id`, `received_at`, `is_demo` | Tracks conversion/linkage/clarification/duplicate/archive lifecycle |
| `accounts` | `id` | `account_type`, `reconciliation_status`, `archived_at`, `is_demo` | `opening_balance` & `reserved_amount` stored as integer VND (`BR-009`) |
| `categories` | `id` | `kind`, `name`, `is_demo` | `INCOME` or `EXPENSE` categories |
| `transactions` | `id` | `account_id`, `destination_account_id`, `transaction_type`, `category_id`, `status`, `transaction_date`, `is_demo` | Integer `amount > 0`; `EXPECTED` excluded from balances (`BR-007`); `TRANSFER` excluded from income/expense (`BR-008`) |
| `budgets` | `id` | `category_id`, `period_start`, `period_end`, `status`, `is_demo` | Integer `allocated_amount > 0` |
| `debts` | `id` | `status`, `due_date`, `is_demo` | Integer `outstanding_amount`, nullable integer `installment_amount` |
| `goals` | `id` | `module`, `status`, `target_date`, `is_demo` | Financial & personal goals |
| `approvals` | `id` | `&request_code` (unique), `status`, `category`, `target_entity`, `target_id`, `risk_level`, `created_at`, `is_demo` | Scoped to `(requested_action, target_entity, target_id, scope)` (`BR-024`) |
| `weekly_reviews` | `id` | `week_start`, `week_end`, `created_at`, `is_demo` | Separates `calculated_*` from nullable `reported_*` fields (`BR-016`) |
| `agents` | `id` | `name`, `integration_status` | Defaults to `MANUAL_HANDOFF` or `NOT_CONNECTED` (`BR-015`) |
| `audit_logs` | `id` | `timestamp`, `actor`, `action`, `entity_type`, `entity_id`, `result` | Append-only through application workflows (`BR-018`) |
| `sources` | `id` | `source_type`, `verification_status`, `is_demo` | External authoritative source references |
| `knowledge_notes` | `id` | `module`, `pinned`, `linked_task_id`, `updated_at`, `is_demo` | Searchable knowledge & playbooks |
| `module_entries` | `id` | `module`, `entry_type`, `entry_date`, `status`, `is_demo` | Entries across Career, Learning, Health, Life & Projects |
| `plans` / `subscriptions` | `id` | `owner_id`, `provider_subscription_id` | Supabase-only SaaS monetization tables (`supabase/migrations/0001_initial_schema.sql`) |
