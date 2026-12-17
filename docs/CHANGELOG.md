# Changelog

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
