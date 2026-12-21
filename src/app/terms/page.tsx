"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Globe } from "lucide-react";
import { Button, Card, CardContent } from "@/components/ui/primitives";

export default function TermsOfServicePage() {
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
                <FileText className="h-4 w-4" />
                {isEn ? "Terms & Conditions" : "Điều khoản Dịch vụ"}
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                {isEn ? "Terms of Service — LifeOS Command" : "Điều khoản Sử dụng — LifeOS Command"}
              </h1>
              <p className="text-xs text-slate-500">
                {isEn ? "Effective Date: December 21, 2026" : "Ngày hiệu lực: 21/12/2026"}
              </p>
            </div>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                1. {isEn ? "Scope of Service" : "Phạm vi Dịch vụ"}
              </h2>
              <p>
                {isEn
                  ? "LifeOS Command provides personal and founder productivity, multi-currency cash-flow tracking, project tracking, and human-in-the-loop AI handoff tools. LifeOS Command is a software utility and does NOT provide licensed financial, tax, accounting, or legal advice, nor does it execute live bank transfers or trades."
                  : "LifeOS Command cung cấp công cụ quản lý công việc, dự án, theo dõi dòng tiền đa tiền tệ và điều phối AI có kiểm duyệt. Ứng dụng là công cụ phần mềm hỗ trợ tổ chức, KHÔNG cung cấp tư vấn tài chính/thuế/pháp lý và KHÔNG thực hiện giao dịch chuyển tiền hay đầu tư tự động."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                2. {isEn ? "Local-First Responsibility & Backups" : "Trách nhiệm Dữ liệu Cục bộ & Sao lưu"}
              </h2>
              <p>
                {isEn
                  ? "In the Free Local-First tier, all data resides exclusively in your browser's local IndexedDB storage. Clearing browser storage or losing device access can permanently remove local records unless you export JSON backups regularly. Do not store passwords, restricted corporate documents, or confidential employer records in browser storage."
                  : "Ở gói Free Local-First, dữ liệu lưu hoàn toàn trên trình duyệt cục bộ (IndexedDB). Việc xóa dữ liệu trình duyệt có thể làm mất bản ghi nếu bạn không sao lưu JSON định kỳ. Không lưu mật khẩu, khóa bí mật hay tài liệu mật công ty trong bộ nhớ trình duyệt."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                3. {isEn ? "Pro Cloud Plans, BYOK & Merchant of Record Billing" : "Gói Pro Cloud, BYOK & Thanh toán MoR"}
              </h2>
              <p>
                {isEn
                  ? "Paid Phase 2 subscriptions ($12/month, $99/year) and Founding Lifetime licenses ($89 one-time, Bring-Your-Own-Key for external LLM APIs) are billed and taxed globally via Polar.sh or Paddle as Merchant of Record. Lifetime access covers the core Cloud Sync workspace for the commercial lifetime of the product and excludes third-party LLM token charges unless purchased as a separate managed AI add-on."
                  : "Các gói trả phí Giai đoạn 2 ($12/tháng, $99/năm) và gói Founding Lifetime ($89 một lần, tự dùng API Key — BYOK cho mô hình AI) được thanh toán và xử lý thuế quốc tế qua Polar.sh hoặc Paddle (Merchant of Record). Gói Lifetime áp dụng cho lõi Cloud Sync và không bao gồm chi phí token LLM bên thứ ba (trừ khi mua gói AI Credit riêng)."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                4. {isEn ? "Human Accountability for AI Outputs" : "Trách nhiệm Con người với Đầu ra AI"}
              </h2>
              <p>
                {isEn
                  ? "All AI-generated drafts, suggestions, or imported handoff payloads remain recommendations until reviewed and approved by you. You retain sole responsibility for verifying financial records, code releases, and external actions before execution."
                  : "Mọi gợi ý, bản nháp hoặc dữ liệu bàn giao từ AI chỉ mang tính tham khảo cho đến khi bạn tự kiểm tra và phê duyệt. Bạn hoàn toàn chịu trách nhiệm xác minh số liệu tài chính, bản phát hành và các hành động ra bên ngoài trước khi thực thi."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                5. {isEn ? "Refunds & Warranty Disclaimer" : "Hoàn tiền & Giới hạn Trách nhiệm"}
              </h2>
              <p>
                {isEn
                  ? "When Phase 2 paid plans launch, eligible new purchases will carry a 14-day refund window handled through Polar.sh / Paddle support. The software is provided 'as is' without implied warranties to the maximum extent permitted by applicable law."
                  : "Khi gói trả phí Giai đoạn 2 mở bán, giao dịch mua mới hợp lệ được áp dụng chính sách hoàn tiền trong 14 ngày thông qua Polar.sh / Paddle. Phần mềm được cung cấp theo nguyên trạng ('as is') trong phạm vi pháp luật cho phép."}
              </p>
            </section>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <Link href="/privacy" className="text-[#007AFF] hover:underline">
                {isEn ? "← Read Privacy Policy" : "← Xem Chính sách bảo mật"}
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
