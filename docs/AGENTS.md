# Personal OS v4.0 — AI Agent Governance & Collaboration Guide

## 1. Conceptual AI Roles (FR-010)
- **ChatGPT (`MANUAL_HANDOFF`):** Strategy, analysis, system design, QA review.
- **DOT (`MANUAL_HANDOFF`):** Operational coordination, task tracking, periodic reporting, inbox collection.
- **Codex (`NOT_CONNECTED`):** Software engineering, automated testing, technical maintenance.

## 2. Permission Model (Section 12.4)
- **Level 1 — Autonomous:** Read authorized handoff data, analyze, summarize, draft, suggest priorities, generate reports.
- **Level 2 — Approval Required:** External communication, permission changes, modifying official records, automation changes, data migration, merging code, production deployment.
- **Level 3 — Prohibited Autonomous Actions:** Transferring money, executing crypto trades, signing contracts, changing passwords, privilege escalation, deleting critical data, disclosing RESTRICTED information.

## 3. Manual Synchronization Protocol (`/sync`)
1. Export `/sync OUT` (or `/sync FULL`) from `/data`.
2. Share only authorized, non-company-confidential JSON with the designated AI role.
3. Import proposed updates via `/data` (`/sync IN`), inspect the validation & conflict preview, resolve conflicts explicitly, and apply atomically.
