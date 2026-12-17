# Personal OS v4.0 — Personal Command Center

**Project ID:** `POS-004` | **Governance Baseline:** Personal OS Protocol v3.0 | **Phase:** Phase 1 Core MVP (Local-First)

Personal OS v4.0 là ứng dụng web điều hành cá nhân cục bộ (Local-First) được thiết kế theo triết lý:
> **Một bảng điều khiển. Một sổ đăng ký công việc. Một nguồn thẩm quyền cho từng miền dữ liệu. Vận hành AI dưới sự kiểm soát của con người.**

---

## Tính năng đã triển khai (Giai đoạn 1 MVP — Sprints 0–3)

- **Command Center (`/dashboard`):** Ngày giờ thực (`Asia/Ho_Chi_Minh`), tổng quan công việc mở/quá hạn/đến hạn hôm nay, phê duyệt đang chờ, tỷ lệ hoàn thành, Top 3 Trọng tâm hôm nay, biểu đồ Ma trận Eisenhower, tóm tắt tài chính tháng, hạn chót sắp tới và nhật ký hoạt động gần đây.
- **Master Task Registry (`/tasks`):** Tạo, xem, chỉnh sửa, tìm kiếm, lọc đa chiều, sắp xếp (TanStack Table), lưu trữ mềm (soft delete) & khôi phục, phụ thuộc công việc, sinh mã duy nhất `MODULE-YYYYMMDD-NNN` với khóa chính UUID bất biến (`BR-001`, `BR-002`). Chặn đóng `DONE` khi thiếu tiêu chí/bằng chứng (`BR-003`) hoặc phê duyệt hợp lệ (`BR-004`).
- **Eisenhower Matrix (`/matrix`):** Ma trận 2×2 tương tác (kéo thả `dnd-kit` + bộ chuyển bàn phím đạt chuẩn WCAG 2.2 AA). Góc phần tư luôn suy dẫn trực tiếp từ `importance` & `urgency` (`BR-013`).
- **Kanban Board (`/kanban`):** Điều phối 6 trạng thái vận hành với kéo thả & lựa chọn bàn phím, chỉ báo hạn chót/phê duyệt và chặn chuyển `DONE` kèm thông báo rõ ràng.
- **Daily Focus (`/focus`):** Giới hạn cứng tối đa 3 công việc chính mỗi ngày (`BR-006`) kèm gợi ý minh bạch theo quy tắc ưu tiên (`BR-020` — không gắn mác AI tự quyết) và quyền ghi đè hoàn toàn.
- **Universal Inbox (`/inbox`):** Thu thập nhanh ghi chú/ý tưởng/bàn giao, tự động kiểm tra trùng lặp theo tiêu đề & nguồn tham chiếu trước khi chuyển thành công việc hoặc liên kết công việc sẵn có.
- **Finance Tracker (`/finance`):** Tài khoản, giao dịch (Thu / Chi / Chuyển khoản nội bộ), ngân sách, nghĩa vụ nợ, mục tiêu tài chính và đối soát thủ công. Dùng **100% số nguyên VND** (`BR-009`), loại trừ `EXPECTED` khỏi số dư thực (`BR-007`), loại trừ `TRANSFER` khỏi tổng thu/chi (`BR-008`), tách riêng quỹ dự phòng và ghi rõ ranh giới với sổ gốc Finance OS (`BR-022`).
- **Weekly Review (`/reviews`):** Hỗ trợ nhập từng phần (`AC-017`), tách biệt rõ số liệu tính tự động từ bản ghi đã xác nhận với số liệu tự báo cáo (`BR-016`), không tự động sửa lịch hay ngân sách (`AC-019`).
- **Approval Center (`/approvals`):** Tạo và xét duyệt yêu cầu tác động cao (`PENDING`, `APPROVED`, `REJECTED`, `EXPIRED`, `REVOKED`) với phạm vi ràng buộc cụ thể (`BR-024`) và không tự động thực thi ra bên ngoài.
- **AI Operations (`/agents`):** Danh bạ 3 vai trò `ChatGPT`, `DOT`, `Codex` mặc định ở chế độ `MANUAL_HANDOFF` / `NOT_CONNECTED` (`BR-015`), kèm bảng phân quyền AI 3 cấp độ.
- **Synchronization & Data Management (`/data`):** Xuất `/sync FULL`, `/sync OUT`, `/sync IN` định dạng JSON có `schema_version` & `protocol_version`; nhập dữ liệu qua quy trình kiểm định schema, phát hiện trùng lặp idempotent (`BR-023`), xem trước xung đột có xác nhận tường minh (`BR-011`) và áp dụng nguyên tử (Atomic).
- **Activity Log (`/activity`), Integrations (`/integrations`), Settings (`/settings`):** Nhật ký kiểm toán tự động (`BR-018`), trạng thái tích hợp trung thực (`AC-032`), chuyển đổi Sáng/Tối (`AC-029`), bảng lệnh nhanh (`Cmd/Ctrl + K`), tùy chọn Khởi tạo dữ liệu mẫu `DEMO` (có thể xóa riêng mà không ảnh hưởng dữ liệu thật) hoặc Không gian trống.

---

## Hướng dẫn chạy cục bộ

### Yêu cầu môi trường
- Node.js >= 20 (đã kiểm chứng trên Node.js v26.8.1)
- npm >= 10

### Cài đặt & chạy phát triển
```bash
npm install
npm run dev
```
Mở trình duyệt tại `http://localhost:3000` (tự chuyển hướng tới `/dashboard`).

### Kiểm tra chất lượng & Build Production
```bash
npm run lint        # Kiểm tra ESLint
npm run typecheck   # Kiểm tra TypeScript strict mode
npm run test        # Chạy toàn bộ Unit & Integration tests (Vitest + fake-indexeddb)
npm run build       # Build Production Next.js
npm run start       # Chạy bản build Production
```

---

## Lưu ý & Giới hạn của Giai đoạn 1 MVP

- Dữ liệu được lưu hoàn toàn cục bộ trong **IndexedDB (Dexie)** của trình duyệt hiện tại. Xóa dữ liệu trình duyệt có thể làm mất dữ liệu cục bộ; hãy xuất sao lưu JSON định kỳ tại `/data`.
- Chưa bật đồng bộ đám mây (Supabase PostgreSQL + RLS sẽ triển khai ở Giai đoạn 2 sau khi nghiệm thu MVP).
- Không tự động kết nối Google Drive, Google Calendar, Gmail, GitHub, ngân hàng, MoMo hay AI API bên ngoài.
- Không lưu mật khẩu, khóa API hay tài liệu bảo mật công ty trong trình duyệt (`BR-014`).

Xem thêm tài liệu chi tiết tại thư mục `docs/`:
- `docs/ARCHITECTURE.md`
- `docs/DATA_MODEL.md`
- `docs/SECURITY.md`
- `docs/AGENTS.md`
- `docs/ACCEPTANCE_TESTS.md`
- `docs/ROADMAP.md`
- `docs/CHANGELOG.md`
