# Personal OS v4.0 — Architecture & Design Decisions

**Document ID:** POS-ARCH-001 | **Version:** 1.0 (Phase 1 MVP)

## 1. Layered Modular Architecture

```text
src/
  domain/                 # Pure domain entities, Zod schemas, deterministic business rules (UI-agnostic)
    entities/types.ts     # All 16 core entities + sync types
    schemas/index.ts      # Zod v4 schemas + strict integer VND validators + 5MB import cap
    rules/
      taskRules.ts        # BR-002..BR-005, BR-012, BR-013, BR-019..BR-021, BR-024
      financeRules.ts     # BR-007..BR-009, BR-016 deterministic integer VND calculations
      syncRules.ts        # BR-010, BR-011, BR-023 diff & conflict preview engine
  lib/
    storage/db.ts         # Versioned Dexie (IndexedDB) database abstraction
    repositories/         # Persistence & transactional boundary (all mutations write AuditLog atomically)
      index.ts            # Task, DailyFocus, Inbox, Finance, Approval, WeeklyReview, Agent, Settings, Sync, Workspace repos
      seed.ts             # Default owner profile, default agents, default categories, optional DEMO dataset
    dates/index.ts        # Timezone-aware (Asia/Ho_Chi_Minh) date keys, DD/MM/YYYY, Monday-start week boundaries
    currency/index.ts     # Integer VND parsing & tabular formatting
  hooks/
    usePersonalOS.ts      # Reactive dexie-react-hooks subscriptions + single bootstrap
  components/
    ui/primitives.tsx     # Accessible Tailwind v4 UI primitives (WCAG 2.2 AA focus states, reduced motion)
    layout/               # AppShell, ThemeProvider, CommandPalette
    tasks/                # TaskFormModal (React Hook Form + Zod)
  app/                    # Next.js App Router pages (one route per operational module)
```

## 2. Key Architectural Decisions (ADRs)

### ADR-001: Strict Separation of Domain Rules from UI & Storage
- All 24 business rules (`BR-001`–`BR-024`) live in pure TypeScript modules under `src/domain/rules/` and `src/domain/schemas/`.
- Repositories (`src/lib/repositories/index.ts`) enforce these rules before mutating IndexedDB, guaranteeing identical enforcement whether triggered via Kanban drag, Table inline edit, Inbox conversion, or JSON Sync import.

### ADR-002: Repository Abstraction for Phase 2 Supabase Migration
- UI pages never write directly to Dexie tables; all mutations go through `TaskRepository`, `FinanceRepository`, `ApprovalRepository`, etc., and read via reactive hooks in `src/hooks/usePersonalOS.ts`.
- In Phase 2, these repositories can be backed by a Supabase + local sync engine without rewriting UI components.

### ADR-003: Derived Eisenhower Quadrant (`BR-013`)
- `Task` persists `importance` (`HIGH | LOW`) and `urgency` (`HIGH | LOW`) — NEVER a separate stored `quadrant` column.
- `deriveQuadrant(importance, urgency)` eliminates any possibility of contradictory quadrant state.

### ADR-004: Deterministic Integer VND Arithmetic (`BR-009`)
- All monetary columns (`opening_balance`, `reserved_amount`, `amount`, `allocated_amount`, `outstanding_amount`, `installment_amount`) are validated as safe JavaScript integers via Zod `.int()` and `Number.isSafeInteger()`.
- `parseVndInput()` rejects decimal inputs explicitly so floating-point precision drift cannot occur.

### ADR-005: Atomic Transactional Audit Logging (`BR-018`)
- Every repository mutation executes inside a `database.transaction("rw", ...)` that atomically writes both the entity change and an append-only `AuditLog` record.
- Blocked `DONE` transitions also record a `BLOCKED` audit entry for traceability.

### ADR-006: Isolated DEMO Dataset (`Section 15` / `AC-033`)
- Every user-data entity carries an explicit `is_demo: boolean` flag.
- `WorkspaceRepository.clearDemoDataOnly()` deletes strictly `is_demo === true` records inside a single transaction, leaving real user data completely untouched.
