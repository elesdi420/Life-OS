# Personal OS v4.0 — Security & Privacy Specification

## 1. Data Classification
- **PUBLIC:** Non-sensitive reference documentation.
- **PERSONAL:** Daily tasks, learning progress, health habits, life notes.
- **CONFIDENTIAL:** Personal financial figures, personal income/debt obligations, career strategy.
- **RESTRICTED:** Passwords, API keys, OAuth tokens, corporate confidential files — **PROHIBITED from browser storage in MVP**.

## 2. Implemented Security Controls (Phase 1 MVP)
1. **No Hardcoded Secrets (`AC-031`):** Zero credentials, tokens, or API keys exist in source code or frontend bundles. `.env.example` contains placeholder comments only.
2. **Boundary Input Validation:** All mutations and JSON imports are validated with strict Zod schemas (`src/domain/schemas/index.ts`).
3. **XSS & Content Safety:** All text fields are rendered via React JSX escaping (no `dangerouslySetInnerHTML`, no `eval`, no dynamic code execution on imported JSON payloads). Control characters are stripped via `sanitizePlainText()`.
4. **HTTP Security Headers (`next.config.ts`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, restrictive `Permissions-Policy`, and `poweredByHeader: false`.
5. **Import Safety Controls (`FR-011`):**
   - Strict 5 MB file/payload size cap (`MAX_IMPORT_BYTES`).
   - Full schema validation prior to any write; invalid payloads never modify existing records (`AC-025`).
   - Explicit conflict confirmation prevents silent overwrite (`BR-011`, `AC-027`).
   - Idempotent duplicate handling prevents duplicate insertion (`BR-023`, `AC-026`).
6. **Company Data Isolation (`BR-014`):** UI warns whenever `PROFESSIONAL_ABSTRACT` scope is selected and explicitly marks `WORK Shared Workspace` outside application boundaries.
7. **Honest Connectivity Representation (`BR-015`, `AC-032`):** External services and AI agents cannot be falsely marked `CONNECTED` in Phase 1 MVP.

## 3. Known Local-First Security Limitations (Section 12.3)
- IndexedDB browser storage is **not encrypted at rest** and is unsuitable for shared/untrusted devices.
- Clearing browser storage deletes local records unless backed up via JSON export.
- Local audit logs are append-only via application code, not cryptographically tamper-proof; server-side audit integrity and Supabase Row Level Security (RLS) are mandatory prerequisites before cloud migration in Phase 2.
