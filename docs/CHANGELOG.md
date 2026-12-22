# Changelog

## [4.5.1] — 2026-12-22
### Added — Complete Offline-First PWA for macOS & iOS (`BL-012` — $0 Install)
- **macOS Tahoe App Icon Suite (`public/icons/`):** Generated crisp `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, and solid full-bleed `apple-touch-icon.png` (`180×180`) for macOS Dock & iOS Home Screen.
- **Enhanced Web App Manifest & Apple Viewport (`public/manifest.json`, `src/app/layout.tsx`):** Added `display_override`, macOS/iOS app shortcuts (`Daily Focus`, `Universal Inbox`, `Tasks`, `Finance`), `viewportFit: "cover"`, Light/Dark `themeColor`, and `appleWebApp` standalone metadata.
- **Offline Service Worker (`public/sw.js`, `next.config.ts`, `src/hooks/usePwaInstall.ts`):** Pre-caches core application routes and assets on install, serves Network-First with seamless offline cache fallback for navigations and Cache-First with background refresh for static assets, and configures `Cache-Control: no-cache` headers for `/sw.js`.
- **Zero-Cost Mac & iPhone Install Guide (`PwaInstallModal.tsx`, `AppShell.tsx`, `CommandPalette.tsx`, `/settings`):** Added 1-click Chromium `beforeinstallprompt` installer, tailored macOS Safari (*Add to Dock*) & iOS Safari (*Add to Home Screen*) instructions, `navigator.storage.persist()` local-storage protection button, live Offline badge in the toolbar when disconnected, and Spotlight quick action.

## [4.5.0] — 2026-12-21
### Improved — Operate-Mode Productivity UX Refinement (`/impeccable`)
- **Keyboard-First Command Palette (`⌘K` / `/`):** Rebuilt `CommandPalette` with full `↑`/`↓`/`Home`/`End`/`Enter` selection, instant Inbox/Task capture on freeform text, 9 productivity Quick Actions (New Task, Quick Inbox, Record Transaction, Import CSV, Smart AI Bridge, Sidebar Rail Toggle, Theme, Language, Shortcuts), and direct in-place `JiraIssueDrawer` inspection without navigating away.
- **Global Productivity Shortcuts & Chord Engine (`AppShell`, `ShortcutsModal`, `QuickInboxModal`):** Added `G + key` chord navigation across 13 screens (`D/F/I/T/M/K/C/W/P/A/V/R/S`) with live chord indicator pill, `I` instant Quick Inbox modal, `[` collapsible desktop icon rail, `?` bilingual Keyboard Shortcuts cheatsheet, and `⌘/Ctrl + Enter` fast submit in `TaskFormModal`, `JiraIssueDrawer`, and Inbox capture.
- **Shell Performance & Chrome Distillation:** Extracted isolated `<LiveClock />` to stop 1-second full-shell re-renders; added `useLocalStorageValue` (`useSyncExternalStore`) for zero-flicker persisted preferences; added collapsible 1-line `AlertBanner` mode across Finance, Matrix, Approvals, AI Operations, Data, and Activity; added macOS Tahoe **Mobile Bottom Dock** (partial `BL-012`) and mobile-first above-the-fold onboarding CTAs.
- **Zero-Friction Core Views:** Added Command Center inline Quick Capture bar (`Inbox | Task`), clickable deep-link KPI cards (`/tasks?quick=OVERDUE`, `/tasks?quick=DUE_TODAY`, `/tasks?status=DONE`), and 1-click Focus `"Start"` buttons; added Tasks table **Compact / Comfortable** density toggle, sticky header, single-line `IssueKeyBadge`/`Badge` typography, and **1-click Undo toasts** on Task archive, Bulk archive, Focus removal, Inbox archive/duplicate, and Finance transaction cancel; added `/finance?action=tx|csv` deep-links and crisp non-clipping ledger table layout.

## [4.4.0] — 2026-12-21
### Added — Zero-Backend Power Workflows (`BL-007`, `BL-009`)
- **Smart CSV Statement Importer (`/finance`, `BL-007`):** Added RFC-4180 CSV/TSV parser (`src/domain/rules/csvStatementRules.ts`), `FinanceRepository.importTransactionsBatch`, and `CsvStatementImporterModal` supporting Wise, Payoneer, Stripe/Polar, and Vietnamese bank statements (both signed `Amount` and split `Debit`/`Credit` columns), auto column mapping, currency-scoped minor-unit parsing, duplicate detection (`BR-010`, `BR-023`), 1-click sample template, and atomic import with `FINANCE_CSV_IMPORT` audit logging.
- **Smart AI Output Importer & One-Click Context Briefing Prompt (`/agents` & `/inbox`, `BL-009`):** Added `src/domain/rules/aiBridgeRules.ts`, `AiBridgeRepository.applyApprovedProposals`, and `AiBridgePanel` enabling 1-click privacy-safe context prompts (3 presets: Daily/Weekly Briefing, Project Sprint Breakdown, Inbox & Risk Audit) plus a dual-strategy JSON + Markdown parser with duplicate flagging and explicit human approval before writing Tasks, Inbox items, or Approvals (`BR-014`, `BR-020`). Completed 100% EN/VI translation of `/agents`.

## [4.3.2] — 2026-12-21
### Fixed & Commercial Readiness (Group B — `BL-001`, `BL-003`, `BL-004`, `BL-006`)
- **100% EN/VI Internationalization Across Core Workspace (`BL-001`):** Localized `AppShell`, `CommandPalette`, `/dashboard`, `/tasks`, `/kanban`, `/matrix`, `/focus`, `/inbox`, `/calendar`, `/finance`, `/reviews`, `/approvals`, `/data`, `/settings`, `TaskFormModal`, and `JiraIssueDrawer` (plus deterministic rule-based focus suggestion reasons in `taskRules.ts`).
- **Multi-Currency Ledger Isolation (`BL-003`):** Updated `calculateFinanceSummary()` in `src/domain/rules/financeRules.ts` to strictly scope and group account balances, confirmed/expected cash flows, and budgets per `account.currency` (`balancesByCurrency`, `hasMixedCurrencies`, `allAccountBalances`). Added a multi-currency switcher banner, per-account currency selector, and same-currency transfer guard in `/finance`, plus currency-scoped summaries in `/dashboard` and `/reviews`.
- **Calendar Week-Start & Locale Fix (`BL-004`):** Added `getCalendarWeekdayHeaders()` and `buildCalendarMonthGrid()` in `src/lib/dates/index.ts` and updated `/calendar` to respect `profile.preferences.week_starts_on` (Monday vs Sunday) with EN/VI weekday headers.
- **Founder Command Center Landing & Legal Pages (`BL-006`):** Repositioned `/` around the **Privacy-First Founder Command Center** positioning (Projects + Multi-Currency Cash Flow without bank logins + Human-Approved AI), aligned `/pricing` with `$12/mo • $99/yr • $89 Founding LTD (BYOK)` via **Polar.sh / Paddle**, and added bilingual public `/privacy` and `/terms` routes required for Google OAuth & MoR review.

## [4.3.1] — 2026-12-20
### Simplified & Refined (Group A Cleanup — `BL-002`, `BL-005`)
- **Streamlined Sidebar & Optional Life Modules:** Hid `/career`, `/learning`, `/health`, `/life` from the main sidebar and Command Palette by default (`preferences.enable_life_modules`, auto-enabled only for `LIFE_RESET` persona and toggleable anytime in `/settings`).
- **Recurring Subscriptions inside Finance (`/finance`):** Added a dedicated *Đăng ký định kỳ (Subscriptions)* tab inside Finance Tracker with monthly burn calculation, full CRUD modal, and 1-click active/cancel toggling backed by `ModuleEntryRepository`.
- **Consolidated Integrations into Settings (`/settings#integrations`):** Removed `/integrations` from the sidebar, added a clean redirect at `/integrations`, and embedded a compact System Integrations status card in `/settings`.
- **Removed Lemon Squeezy References:** Replaced all `LemonSqueezy` mentions across Landing (`/`), Pricing (`/pricing`), Integrations/Settings, and Supabase schema (`0001_initial_schema.sql`) with **Polar.sh / Paddle**.

## [4.3.0] — 2026-12-17
### Added — Commercial SaaS Foundation (Stage 1)
- **Public SaaS Landing Page (`/`) & Plans View (`/pricing`):** macOS Tahoe Liquid Glass landing page with live EN/VI toggle, Light/Dark theme switcher, architecture trust matrix, and Freemium Free Local-First vs Pro Cloud pricing preview.
- **Global Localization (`vi` / `en`) & Live Language Toggle:** Added `src/lib/i18n/index.ts`, locale-aware clock/date formatting in `src/lib/dates/index.ts`, and instant toolbar language switching (`VI | EN`).
- **Multi-Currency Minor-Unit Integer Engine (`src/lib/currency/index.ts`):** Deterministic exact math for zero-decimal currencies (`VND`) and 2-decimal cent currencies (`USD`, `EUR`, `SGD`) across Finance Tracker and Weekly Review forms.
- **Dynamic Project Spaces (`/projects`, Dexie v3):** Added `ProjectSpace` entity, `project_spaces` IndexedDB store, `ProjectRepository` CRUD, optional `project_id` on Tasks/Goals/ModuleEntries, and `/goldcar12` legacy redirect to `/projects`.
- **Persona Onboarding & Neutral Ownership:** Removed personal hardcodes (`owner-ha`, `Hà`, `Goldcar12`) in favor of `owner-local` / customizable display name and 3 Persona demo presets (`SOLO_FOUNDER`, `TECH_PRO`, `LIFE_RESET`).
- **Complete 19-Table + SaaS Billing Cloud Migration Blueprint (`supabase/migrations/0001_initial_schema.sql`):** Expanded Supabase PostgreSQL + Row Level Security (RLS) migration to cover all 19 IndexedDB stores plus `plans` and `subscriptions` tables for Polar/LemonSqueezy/Stripe billing.

## [4.2.1] — 2026-12-17
### Fixed
- **Repository & Domain Invariant Hardening:** Added `TaskRepository.update` input sanitization and Zod schema validation, atomic `InboxRepository.convertToTask` transaction locking against double-conversion, `TaskRepository.removeDependency` audit logging + inherited `is_demo` on `addDependency`, strict `target_id` binding in `validateTaskTransitionToDone` (`BR-024`), case-insensitive `generateDisplayId` deduplication, active-account validation on `FinanceRepository.updateTransaction` (preserving already-archived account history in the UI), integer VND validation in `FinanceRepository.updateDebtStatus`, `WeeklyReview` week-scoped task completion (`countTasksCompletedInRange`), User Preferences default module/priority wiring in `TaskFormModal` & inline quick-create, and full `ModuleEntryRepository.update` CRUD editing in `DomainWorkspace`.

## [4.2.0] — 2026-12-16
### Added
- **macOS Tahoe Liquid Glass UI Kit** applied across all 22 pages: ambient mesh backdrop, floating translucent glass sidebar with macOS traffic lights, frosted unified toolbar with Spotlight search pill (`⌘K` / `/`), concentric glass cards/modals/drawers, Tahoe segmented controls, and Apple Tahoe semantic tints (Light & Dark).
- **Jira UX Layer:** Global `+ Tạo` toolbar CTA & `C` keyboard shortcut, Jira breadcrumb header, Slide-Over Issue Detail Drawer (`JiraIssueDrawer`) with inline editing, criteria/evidence panel, linked dependencies, audit history tab, and workflow sidebar across Dashboard, Tasks, Kanban, Matrix, Focus, Calendar, and all 6 Domain Workspaces; Jira Quick Filter pills, multi-select bulk actions, inline backlog creation, Kanban Swimlanes (None / Module / Priority), column inline quick-create, and `IN_PROGRESS` WIP indicator.

## [4.1.0] — 2026-12-16
### Added
- Completed all Phase 3 Local-First Personal & Project Modules: Calendar (`/calendar`), Knowledge Base (`/knowledge`), Career OS (`/career`), Learning OS (`/learning`), Health OS (`/health`), Life OS (`/life`), Goldcar12 (`/goldcar12`), and Other Projects (`/projects`) via unified `DomainWorkspace` + Dexie schema v2 (`knowledge_notes`, `module_entries`).
- Completed full Finance CRUD UI (edit transaction, custom categories, edit reserved funds, archive account, edit/archive budget, debt installment payment, goal progress update & delete) and Weekly Review editing with auto-derived Health OS metrics.
- Added native Web App Manifest (`public/manifest.json`) for PWA installability and turnkey Phase 2 Supabase PostgreSQL + RLS migration blueprint (`supabase/migrations/0001_initial_schema.sql`).

### Simplified (Ponytail Cleanup)
- Removed unused `@dnd-kit/sortable` and `class-variance-authority` dependencies; deleted obsolete `/planned` placeholder route.
- Replaced duplicated 16-table lists and `as never` maps with Dexie's native `database.tables` & `database.table(name)`, native `crypto.randomUUID()`, and native `FormData` modal/check-in forms.

## [4.0.0-mvp] — 2026-12-16
### Added
- Initial local-first Personal OS v4.0 MVP implementing Sprints 0, 1, 2, and 3 across 11 core operational modules, 16-table Dexie schema, audit logging, and AC-001..AC-035 test suite.
