"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Globe, ShieldCheck } from "lucide-react";
import { Button, Card, CardContent } from "@/components/ui/primitives";

export default function PrivacyPolicyPage() {
  const [lang, setLang] = useState<"en" | "vi">("en");
  const isEn = lang === "en";

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100 px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              {isEn ? "Back to Home" : "Về trang chủ"}
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLang((l) => (l === "en" ? "vi" : "en"))}
            >
              <Globe className="h-3.5 w-3.5 text-[#007AFF]" />
              {lang.toUpperCase()}
            </Button>
            <Link href="/dashboard">
              <Button size="sm">{isEn ? "Open App" : "Mở ứng dụng"}</Button>
            </Link>
          </div>
        </div>

        <Card>
          <CardContent className="p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            <div className="space-y-1.5 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2 text-[#007AFF] text-xs font-semibold uppercase tracking-wider">
                <ShieldCheck className="h-4 w-4" />
                {isEn ? "Legal & Data Governance" : "Pháp lý & Bảo vệ Dữ liệu"}
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                {isEn ? "Privacy Policy — LifeOS Command" : "Chính sách Bảo mật — LifeOS Command"}
              </h1>
              <p className="text-xs text-slate-500">
                {isEn ? "Effective Date: December 21, 2026" : "Ngày hiệu lực: 21/12/2026"}
              </p>
            </div>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                1. {isEn ? "Local-First Storage (Free Tier)" : "Lưu trữ Cục bộ (Gói Miễn phí)"}
              </h2>
              <p>
                {isEn
                  ? "By default, LifeOS Command operates 100% locally inside your browser using IndexedDB (Dexie). Your tasks, financial entries, notes, and audit logs remain strictly on your device and are not transmitted to any LifeOS backend server unless you explicitly opt into Phase 2 Cloud Sync."
                  : "Mặc định, LifeOS Command hoạt động 100% cục bộ trên trình duyệt của bạn bằng IndexedDB (Dexie). Mọi công việc, giao dịch tài chính, ghi chú và nhật ký đều lưu ngay trên thiết bị của bạn và không tự động gửi về máy chủ nào cho đến khi bạn chủ động kích hoạt Cloud Sync ở Giai đoạn 2."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                2. {isEn ? "No Automated Bank Credentials or Data Selling" : "Không thu thập mật khẩu Ngân hàng & Không bán dữ liệu"}
              </h2>
              <p>
                {isEn
                  ? "LifeOS Command never asks for, collects, or stores bank logins, payment passwords, or third-party open-banking credentials. We never sell, rent, or use your personal or financial records for advertising or AI model training."
                  : "LifeOS Command không bao giờ yêu cầu, thu thập hay lưu mật khẩu ngân hàng, ví điện tử hay khóa API nội bộ. Chúng tôi tuyệt đối không bán dữ liệu hoặc dùng dữ liệu cá nhân/tài chính của bạn để quảng cáo hay huấn luyện AI."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                3. {isEn ? "Optional Cloud Sync, Google OAuth & Payments (Phase 2)" : "Đồng bộ Cloud, Google OAuth & Thanh toán (Giai đoạn 2)"}
              </h2>
              <p>
                {isEn
                  ? "When Cloud Sync is enabled, authentication (such as Google OAuth) uses only your basic identity profile (email, display name, unique user ID) to isolate your workspace in Supabase PostgreSQL via strict Row Level Security (RLS). Paid subscriptions and lifetime licenses are processed exclusively by our Merchant of Record (Polar.sh or Paddle), which handles payment card processing and global VAT/sales tax compliance; LifeOS never stores full credit card numbers."
                  : "Khi bạn bật Cloud Sync ở Giai đoạn 2, đăng nhập Google OAuth chỉ dùng thông tin định danh cơ bản (email, tên hiển thị, ID người dùng) để cô lập dữ liệu trên Supabase PostgreSQL bằng Row Level Security (RLS). Mọi giao dịch thanh toán gói Pro được xử lý độc lập qua Merchant of Record (Polar.sh hoặc Paddle); LifeOS không lưu số thẻ thanh toán."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                4. {isEn ? "Your Rights: Portability & Full Deletion" : "Quyền của bạn: Xuất dữ liệu & Xóa vĩnh viễn"}
              </h2>
              <p>
                {isEn
                  ? "You can export 100% of your workspace at any time in standard JSON format under Sync & Data (/data), or permanently erase all local browser data via Settings (/settings). For Cloud accounts in Phase 2, full account and database deletion is available directly in Settings."
                  : "Bạn luôn có quyền xuất toàn bộ dữ liệu dưới định dạng JSON chuẩn tại mục Quản lý dữ liệu (/data) hoặc xóa vĩnh viễn toàn bộ dữ liệu cục bộ tại Cài đặt (/settings). Với tài khoản Cloud ở Giai đoạn 2, nút xóa vĩnh viễn tài khoản và toàn bộ bản ghi trên server được tích hợp trực tiếp trong Cài đặt."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                5. {isEn ? "Contact" : "Liên hệ"}
              </h2>
              <p>
                {isEn
                  ? "For privacy inquiries or data deletion requests, reach out via the official repository or support channels published on LifeOS Command."
                  : "Mọi thắc mắc về bảo mật hoặc yêu cầu hỗ trợ dữ liệu, vui lòng liên hệ qua kênh hỗ trợ chính thức được công bố trên LifeOS Command."}
              </p>
            </section>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <Link href="/terms" className="text-[#007AFF] hover:underline">
                {isEn ? "Read Terms of Service →" : "Xem Điều khoản sử dụng →"}
              </Link>
              <Link href="/pricing" className="hover:underline">
                {isEn ? "Plans & Pricing" : "Bảng giá"}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
