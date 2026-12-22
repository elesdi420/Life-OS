# LifeOS Command — Product Review Backlog (Baseline `v4.3.0` / Commit `b7d4998`)

**Ngày lập:** 20/12/2026  
**Mục tiêu chiến lược:** Chuyển hóa từ Local-First MVP (điểm kỹ thuật **7.8/10**) sang Global Commercial SaaS sẵn sàng thu tiền USD qua **Polar.sh / Paddle** (điểm thương mại hiện tại **5.5/10** $\rightarrow$ mục tiêu **8.5+/10**).

---

## 1. Bảng Chấm Điểm Đánh Giá Tính Năng Hiện Tại (1–10)

| # | Tính năng / Phân hệ | File chính | Điểm | Quyết định |
| :--- | :--- | :--- | :---: | :--- |
| 1 | Master Task Registry + Jira Drawer | `src/app/tasks/page.tsx`, `src/components/tasks/JiraIssueDrawer.tsx` | **8.5** | Giữ & Nâng cấp |
| 2 | Kanban Board | `src/app/kanban/page.tsx` | **8.0** | Giữ & Nâng cấp |
| 3 | Eisenhower Matrix | `src/app/matrix/page.tsx` | **8.0** | Giữ & Tinh chỉnh |
| 4 | Daily Focus (Max 3) | `src/app/focus/page.tsx` | **8.0** | Giữ & Nâng cấp |
| 5 | Approval Center & Activity Log | `src/app/approvals/page.tsx`, `src/app/activity/page.tsx` | **8.0** | Giữ & Mở rộng Pro |
| 6 | Sync & Data (`/data`) | `src/app/data/page.tsx`, `src/domain/rules/syncRules.ts` | **8.0** | Giữ & Nâng cấp |
| 7 | Finance Tracker (Multi-Currency) | `src/app/finance/page.tsx`, `src/lib/currency/index.ts` | **7.5** | Giữ & Đại tu |
| 8 | Dynamic Projects Hub (`/projects`) | `src/app/projects/page.tsx` | **7.5** | Giữ & Nâng cấp |
| 9 | Command Center (`/dashboard`) | `src/app/dashboard/page.tsx` | **7.0** | Sửa |
| 10 | Universal Inbox (`/inbox`) | `src/app/inbox/page.tsx` | **7.0** | Giữ & Mở rộng Pro |
| 11 | Weekly Review (`/reviews`) | `src/app/reviews/page.tsx` | **7.0** | Sửa gọn |
| 12 | Calendar (`/calendar`) | `src/app/calendar/page.tsx` | **6.5** | Sửa bug & Tinh gọn |
| 13 | Knowledge Base (`/knowledge`) | `src/app/knowledge/page.tsx` | **6.0** | Thu gọn vai trò (Playbooks) |
| 14 | AI Operations (`/agents`) | `src/app/agents/page.tsx` | **6.0** | Nâng cấp (Prompt + MCP/BYOK) |
| 15 | Landing (`/`) & Pricing (`/pricing`) | `src/app/page.tsx`, `src/app/pricing/page.tsx` | **6.0** | Sửa ngay |
| 16 | 4 Phân hệ Cá nhân (`career/learning/health/life`) | `src/components/modules/DomainWorkspace.tsx` | **5.0** | Gộp / Ẩn mặc định |
| 17 | Integrations (`/integrations`) | `src/app/integrations/page.tsx` | **4.5** | Loại khỏi sidebar (gộp Settings) |
| 18 | Global i18n (EN/VI) & PWA / Mobile | `src/lib/i18n/index.ts`, `public/manifest.json`, `AppShell.tsx` | **4.5** | Sửa khẩn |

---

## 2. Backlog Ưu Tiên Triển Khai

### P0 — Sửa Lỗi Chí Mạng & Dọn Gọn Trước Khi Mở Beta Quốc Tế
* **`BL-001` [x DONE v4.3.2] — Phủ kín i18n EN/VI 100% các trang cốt lõi:** Đã dịch đầy đủ nội dung EN/VI trên `AppShell`, `CommandPalette`, `/dashboard`, `/tasks`, `/kanban`, `/matrix`, `/focus`, `/inbox`, `/calendar`, `/finance`, `/reviews`, `/approvals`, `/data`, `/settings`, `TaskFormModal`, và `JiraIssueDrawer`.
* **`BL-002` [x DONE v4.3.1] — Xóa hoàn toàn `LemonSqueezy` & cập nhật MoR sang `Polar.sh / Paddle`:** Đã cập nhật `src/app/page.tsx`, `src/app/pricing/page.tsx`, `src/app/integrations/page.tsx`, `supabase/migrations/0001_initial_schema.sql`.
* **`BL-003` [x DONE v4.3.2] — Sửa bug cộng gộp đa tiền tệ trong Finance (`financeRules.ts` & `/finance`):** Đã tách biệt hoàn toàn số dư, thu/chi, ngân sách theo từng `account.currency` (`balancesByCurrency`, `hasMixedCurrencies`, `allAccountBalances`), bổ sung bộ lọc tiền tệ và chọn tiền tệ khi tạo tài khoản, cấm chuyển khoản nội bộ chéo tiền tệ.
* **`BL-004` [x DONE v4.3.2] — Sửa bug `Calendar` (`src/app/calendar/page.tsx` & `src/lib/dates/index.ts`):** Đã tôn trọng `profile.preferences.week_starts_on` (Thứ 2 vs Chủ nhật) qua `getCalendarWeekdayHeaders` / `buildCalendarMonthGrid` và dịch tiêu đề thứ theo EN/VI.
* **`BL-005` [x DONE v4.3.1] — Thu gọn Sidebar & Gộp tính năng:**
  * Đã ẩn mặc định `/career`, `/learning`, `/health`, `/life` bằng `preferences.enable_life_modules` (tự bật cho Persona `LIFE_RESET`, bật/tắt tùy ý tại `/settings`).
  * Đã chuyển **Recurring Subscriptions (Đăng ký định kỳ)** sang tab mới trong `/finance` với đầy đủ CRUD.
  * Đã gỡ `/integrations` khỏi sidebar, chuyển hướng `/integrations` → `/settings#integrations` và gộp gọn trong `/settings`.
* **`BL-006` [x DONE v4.3.2] — Định vị lại Landing `/` & bổ sung Pháp lý (`/privacy`, `/terms`):** Đã định vị lại `/` theo mũi nhọn **Privacy-First Founder Command Center** (Projects + Multi-Currency Cashflow + Human-Approved AI), cập nhật bảng giá `$12/mo • $99/yr • $89 Founding LTD (BYOK)` qua Polar.sh / Paddle và tạo `/privacy`, `/terms` song ngữ EN/VI.

### P1 — Tính Năng Tạo Lý Do Trả Tiền & Giữ Chân (Local-First + Bridge)
* **`BL-007` [x DONE v4.4.0] — Smart CSV / Excel Statement Importer trong `/finance`:** Đã triển khai `csvStatementRules.ts`, `FinanceRepository.importTransactionsBatch` và `CsvStatementImporterModal` hỗ trợ kéo thả/dán CSV/TSV (Wise, Payoneer, Stripe/Polar, ngân hàng VN cột Nợ/Có tách riêng), tự động ánh xạ cột, tách tiền tệ chính xác theo tài khoản đích, xem trước chống trùng và nhập hàng loạt nguyên tử hoàn toàn cục bộ.
* **`BL-008` — Dependency `BLOCKS` Cycle Check & Blocker Indicators:** Thêm kiểm tra đồ thị vòng lặp trong `TaskRepository.addDependency`, hiện badge `"Bị chặn bởi ..."` trên Kanban/Tasks/Drawer.
* **`BL-009` [x DONE v4.4.0] — Smart AI Output Importer + One-Click Briefing Prompt (`/agents` & `/inbox`):** Đã triển khai `aiBridgeRules.ts`, `AiBridgeRepository.applyApprovedProposals` và `AiBridgePanel` cho phép tạo Briefing Prompt 1-click kèm ngữ cảnh sống & dán phản hồi từ ChatGPT/Claude/Gemini/Codex/Cursor (hỗ trợ cả JSON lẫn Markdown checklist) để trích xuất, phát hiện trùng và bấm duyệt vào Tasks/Inbox/Approval Center (`BR-020`).
* **`BL-010` — Encrypted Backup (`AES-GCM`) & Nhắc sao lưu 7 ngày (`/data`):** Tùy chọn đặt mật khẩu mã hóa file JSON xuất ra bằng Web Crypto API + gọi `navigator.storage.persist()` + diff xung đột từng trường.
* **`BL-011` — Nâng cấp Projects Hub, Daily Focus & Weekly Review:**
  * `/projects`: thêm nút tạo Goal trực tiếp gắn `project_id` và liên kết mở Kanban lọc sẵn theo project.
  * `/focus`: cho phép chọn ngày (Hôm nay / Ngày mai).
  * `/reviews`: thêm chế độ Quick Review (ẩn ô Health nếu không dùng) + nút Export Markdown.
* **`BL-012` [x DONE v4.5.1] — PWA Icons + Service Worker + Mobile Bottom Dock:** Đã hoàn thiện trọn bộ PWA Offline-First $0 cho macOS & iOS: bộ icon macOS Tahoe (`180/192/512/maskable/svg`), `manifest.json` kèm App Shortcuts, `viewport-fit=cover` & `appleWebApp`, Service Worker cache offline (`public/sw.js`), hướng dẫn cài đặt Mac/iPhone (`PwaInstallModal`), nút bảo vệ dữ liệu `navigator.storage.persist()`, chỉ báo Offline và **macOS Tahoe Mobile Bottom Dock**.

### P2 — Chặng 2 Thương Mại Hóa Thực Tế (Cloud Sync + Paywall + Real AI Integration)
* **`BL-013` — Supabase Auth (Google OAuth + Magic Link) & Triển khai `0001_initial_schema.sql` (19 bảng + RLS).**
* **`BL-014` — Two-Way Sync Engine (IndexedDB ↔ Supabase Postgres) cho gói Pro.**
* **`BL-015` — Polar.sh (ưu tiên #1) / Paddle Checkout + Webhook (`/api/webhooks/polar`)** ghi bảng `subscriptions` & enforce entitlements phía server (Free: tối đa 2 Projects cục bộ; Founding LTD `$89` BYOK; Pro `$12/mo` hoặc `$99/yr`).
* **`BL-016` — Direct AI Request Engine (`/api/ai/run` Next.js Proxy + BYOK OpenRouter/OpenAI/Anthropic/Gemini + Local Ollama option):** Hỗ trợ chạy AI trực tiếp từ trong app (Inbox triage, Review draft, Task breakdown) có rate limit & lưu key an toàn phía server/session.
* **`BL-017` — Remote MCP Server (`https://.../mcp`) & Inbound Webhook (`/api/v1/ingest`):** Cho phép ChatGPT Connectors, Claude Desktop/Code, Cursor, Codex, n8n đọc ngữ cảnh và đẩy output/đề xuất phê duyệt trực tiếp vào LifeOS (`Inbox` / `Approval Center`).
* **`BL-018` — Browser Extension / Bookmarklet "Clip to LifeOS Inbox" & Telegram Quick-Capture Bot.**

---

## 3. Hạng Mục Loại Bỏ / Không Đầu Tư (Stop-Doing List)
* ❌ **Loại bỏ Lemon Squeezy** (đóng cửa 31/03/2027).
* ❌ **Không tự xây Open Banking / kết nối trực tiếp ngân hàng** (giữ nguyên `BR-007`, dùng CSV Importer thay thế để giữ quyền riêng tư và tránh rào cản pháp lý).
* ❌ **Không bán Lifetime Deal bao gồm LLM token không giới hạn** (AI chạy bằng **BYOK** hoặc **Credit Add-on / Subscription** riêng để bảo toàn biên lợi nhuận >80%).
* ❌ **Không mở rộng thêm màn hình theo dõi sức khỏe/đời sống thủ công** cho đến khi đạt doanh thu lặp lại từ tệp khách hàng chính.
