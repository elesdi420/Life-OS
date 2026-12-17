# Personal OS v4.0 — Acceptance Criteria Traceability Matrix (AC-001 to AC-035)

| ID | Criterion | Verification Layer |
| --- | --- | --- |
| AC-001 | Create, edit, and archive tasks | `tests/integration/repositories.test.ts` + `tests/e2e/personal-os.spec.ts` |
| AC-002 | Task records persist after page reload | `tests/e2e/personal-os.spec.ts` (IndexedDB reload check) |
| AC-003 | Duplicate task identifiers are rejected | `tests/unit/taskRules.test.ts` + `tests/integration/repositories.test.ts` |
| AC-004 | Task filters return correct records | `/tasks` UI + `tests/e2e/personal-os.spec.ts` |
| AC-005 | Missing completion evidence blocks DONE status | `tests/unit/taskRules.test.ts` + `tests/integration/repositories.test.ts` + E2E |
| AC-006 | All four Eisenhower quadrants display correct tasks | `tests/unit/taskRules.test.ts` + `/matrix` |
| AC-007 | Moving a task updates importance and urgency | `tests/integration/repositories.test.ts` + E2E |
| AC-008 | Matrix counts match underlying task registry | `tests/unit/taskRules.test.ts` + `/matrix` |
| AC-009 | Quadrant changes persist after reload | `tests/e2e/personal-os.spec.ts` |
| AC-010 | Confirmed income increases recorded balance | `tests/unit/financeRules.test.ts` + `tests/integration/repositories.test.ts` |
| AC-011 | Confirmed expenses decrease recorded balance | `tests/unit/financeRules.test.ts` + `tests/integration/repositories.test.ts` |
| AC-012 | Expected income does not affect confirmed balances | `tests/unit/financeRules.test.ts` + `tests/integration/repositories.test.ts` |
| AC-013 | Transfers do not increase total income or expenses | `tests/unit/financeRules.test.ts` + `tests/integration/repositories.test.ts` |
| AC-014 | Budget calculations are accurate | `tests/unit/financeRules.test.ts` |
| AC-015 | Missing financial information is visibly marked | `tests/unit/financeRules.test.ts` (`null` -> `"Chưa có dữ liệu"`) |
| AC-016 | Daily Focus prevents more than 3 primary tasks | `tests/integration/repositories.test.ts` + E2E |
| AC-017 | Weekly Review supports partial data entry | `tests/integration/repositories.test.ts` |
| AC-018 | Weekly statistics match source records | `tests/integration/repositories.test.ts` |
| AC-019 | Suggested schedule/budget changes do not modify automatically | `tests/integration/repositories.test.ts` + `/reviews` |
| AC-020 | Approval requests can be created and reviewed | `tests/integration/repositories.test.ts` + `/approvals` |
| AC-021 | Required approvals block unauthorized task completion | `tests/unit/taskRules.test.ts` + `tests/integration/repositories.test.ts` |
| AC-022 | Critical changes generate audit entries | `tests/integration/repositories.test.ts` |
| AC-023 | JSON export contains schema version and timestamps | `tests/integration/repositories.test.ts` |
| AC-024 | Valid exported data can be restored | `tests/integration/repositories.test.ts` |
| AC-025 | Invalid imports do not modify existing records | `tests/unit/syncRules.test.ts` + `tests/integration/repositories.test.ts` |
| AC-026 | Duplicate imports do not create duplicate tasks | `tests/integration/repositories.test.ts` |
| AC-027 | Conflicting records require user confirmation | `tests/unit/syncRules.test.ts` + `tests/integration/repositories.test.ts` |
| AC-028 | Application works on desktop and mobile | `tests/e2e/personal-os.spec.ts` (desktop & mobile viewports) |
| AC-029 | Dark and light themes work consistently | `tests/e2e/personal-os.spec.ts` (theme toggle + class verification) |
| AC-030 | No active-looking controls without implemented functionality | Code review + `/planned` explicit badges |
| AC-031 | No hardcoded credentials | Security audit + `.env.example` |
| AC-032 | External services are not falsely represented as connected | `tests/integration/repositories.test.ts` + `/agents` & `/integrations` |
| AC-033 | Demo data is clearly distinguishable and cleanly removable | `tests/integration/repositories.test.ts` + `DemoBadge` |
| AC-034 | Production build succeeds | `npm run build` |
| AC-035 | Critical automated tests pass | `npm run test` + `npm run test:e2e` |
