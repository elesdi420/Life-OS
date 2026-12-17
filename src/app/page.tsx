"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Check,
  Database,
  Globe,
  Grid2x2,
  Kanban,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Wallet,
} from "lucide-react";
import { useTheme } from "@/components/layout/ThemeProvider";
import { Badge, Button, Card, CardContent } from "@/components/ui/primitives";

type Lang = "en" | "vi";

export default function LandingPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const [lang, setLang] = useState<Lang>("en");
  const isEn = lang === "en";

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      {/* Top Frosted Glass Nav */}
      <div className="sticky top-0 z-30 px-4 pt-3">
        <header className="tahoe-toolbar mx-auto flex max-w-6xl items-center justify-between rounded-2xl px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-xs font-bold text-white shadow-[0_4px_12px_rgba(0,122,255,0.35)]">
              OS
            </div>
            <span className="text-sm font-bold tracking-tight">LifeOS Command</span>
            <Badge className="hidden sm:inline-flex bg-[#007AFF]/12 text-[#005CC8] dark:bg-[#0A84FF]/20 dark:text-[#66B2FF]">
              v4.3
            </Badge>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-[#007AFF] transition-colors">
              {isEn ? "Features" : "Tính năng"}
            </a>
            <a href="#architecture" className="hover:text-[#007AFF] transition-colors">
              {isEn ? "Architecture" : "Kiến trúc"}
            </a>
            <a href="#pricing" className="hover:text-[#007AFF] transition-colors">
              {isEn ? "Pricing" : "Bảng giá"}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLang((l) => (l === "en" ? "vi" : "en"))}
              aria-label="Toggle language"
            >
              <Globe className="h-3.5 w-3.5 text-[#007AFF]" />
              {lang.toUpperCase()}
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="h-8.5 w-8.5"
              onClick={() => void setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label="Toggle theme"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4 text-[#FF9F0A]" />
              ) : (
                <Moon className="h-4 w-4 text-[#007AFF]" />
              )}
            </Button>
            <Link href="/dashboard">
              <Button size="sm">
                {isEn ? "Launch App" : "Mở ứng dụng"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </header>
      </div>

      {/* Hero Section */}
      <main className="mx-auto max-w-6xl px-4 py-12 sm:py-16 space-y-20">
        <section className="text-center space-y-6 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#007AFF]/25 bg-[#007AFF]/10 px-3.5 py-1 text-xs font-semibold text-[#005CC8] dark:text-[#66B2FF]">
            <Sparkles className="h-3.5 w-3.5" />
            {isEn
              ? "Local-First Free Forever • Zero Signup Required to Start"
              : "Local-First Miễn phí trên 1 thiết bị • Dùng ngay không cần đăng ký"}
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.12] text-slate-900 dark:text-slate-50">
            {isEn
              ? "One Command Center for Your Tasks, Cash Flow & AI Governance"
              : "Một Trung tâm Điều hành cho Công việc, Dòng tiền & Vận hành AI"}
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            {isEn
              ? "Built for solo founders and professionals: combine Eisenhower Matrix, Jira-grade Kanban, exact minor-unit multi-currency finance (USD/VND), Weekly Reviews, and Human-Approved AI Handoff in one calm Liquid Glass workspace."
              : "Thiết kế cho Solo Founder và Chuyên gia: hợp nhất Ma trận Eisenhower, Kanban chuẩn Jira, Tài chính đa tiền tệ chuẩn xác (USD/VND), Review tuần tự động tính và Trung tâm Phê duyệt AI."}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/dashboard">
              <Button size="lg">
                {isEn ? "Start Free on This Browser" : "Bắt đầu miễn phí ngay"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <a href="#pricing">
              <Button size="lg" variant="outline">
                {isEn ? "View Free vs Pro Plans" : "Xem gói Free & Pro"}
              </Button>
            </a>
          </div>
          <p className="text-xs text-slate-500">
            {isEn
              ? "Runs natively in IndexedDB on your browser • Switch EN/VI & USD/VND inside onboarding"
              : "Dữ liệu khởi chạy trực tiếp trên IndexedDB của bạn • Chọn EN/VI & USD/VND ngay khi mở app"}
          </p>
        </section>

        {/* Feature Bento Grid */}
        <section id="features" className="space-y-6">
          <div className="text-center space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight">
              {isEn ? "Every Operational Pillar, Zero Fragmentation" : "Đủ mọi trụ cột điều hành, không phân mảnh"}
            </h2>
            <p className="text-sm text-slate-500">
              {isEn
                ? "Strict business rules prevent incomplete tasks, fabricated balances, and unapproved AI changes."
                : "Quy tắc nghiệp vụ chặt chẽ chống thiếu bằng chứng, chống số dư ảo và kiểm soát mọi thay đổi."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: Grid2x2,
                title: isEn ? "Eisenhower + Daily Focus (Max 3)" : "Eisenhower + Trọng tâm (Tối đa 3)",
                desc: isEn
                  ? "Automatic Q1–Q4 quadrant derivation paired with a hard 3-task daily cap so priorities stay real."
                  : "Tự động suy dẫn góc phần tư Q1–Q4 và giới hạn cứng 3 đầu việc trọng tâm mỗi ngày.",
              },
              {
                icon: Kanban,
                title: isEn ? "Kanban & Jira Issue Drawer" : "Kanban Swimlanes & Jira Drawer",
                desc: isEn
                  ? "Drag cards across swimlanes, block DONE when completion criteria or approval is missing, and inspect full audit history."
                  : "Kéo thả theo Swimlane, chặn DONE khi thiếu tiêu chí/phê duyệt và xem đầy đủ nhật ký trong Slide-Over Drawer.",
              },
              {
                icon: Wallet,
                title: isEn ? "Deterministic Multi-Currency Finance" : "Tài chính Đa tiền tệ Chuẩn xác",
                desc: isEn
                  ? "Zero floating-point drift: USD stored in cents, VND in integers. Expected income and reserved funds stay isolated."
                  : "Số học nguyên chuẩn xác (USD theo cent, VND số nguyên). Tách riêng khoản dự kiến và quỹ dự phòng.",
              },
              {
                icon: ShieldCheck,
                title: isEn ? "Human-in-the-Loop Approval Gate" : "Trung tâm Phê duyệt & Kiểm toán",
                desc: isEn
                  ? "Scoped human approvals (BR-024) bind strictly to target entities with append-only audit logs."
                  : "Phê duyệt gắn chặt đối tượng & phạm vi (BR-024), mọi biến động đều lưu nhật ký append-only.",
              },
              {
                icon: Bot,
                title: isEn ? "Protocol v3.0 AI Handoff (/sync)" : "Bàn giao AI có Kiểm duyệt (/sync)",
                desc: isEn
                  ? "Export structured JSON context to ChatGPT, DOT, or Codex and preview conflicts before importing results."
                  : "Xuất JSON ngữ cảnh cho ChatGPT/DOT/Codex và xem trước xung đột trước khi gộp lại vào hệ thống.",
              },
              {
                icon: Database,
                title: isEn ? "Dynamic Project Spaces" : "Không gian Dự án Tùy biến",
                desc: isEn
                  ? "Create unlimited custom projects with color-coded progress, release milestones, linked tasks, and targets."
                  : "Tạo không giới hạn dự án cá nhân hoặc startup với cột mốc phát hành, công việc và mục tiêu riêng.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="h-full">
                  <CardContent className="pt-5 space-y-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#007AFF]/12 text-[#007AFF]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Architecture & Trust */}
        <section id="architecture" className="tahoe-glass rounded-[28px] p-6 sm:p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="space-y-3">
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                {isEn ? "Local-First Architecture" : "Kiến trúc Local-First"}
              </Badge>
              <h2 className="text-2xl font-bold tracking-tight">
                {isEn ? "Your Browser First. Cloud Sync When You Need Multi-Device." : "Ưu tiên cục bộ trước. Cloud Sync khi bạn cần đa thiết bị."}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {isEn
                  ? "Free workspaces run offline-capable inside IndexedDB with zero telemetry or lock-in. Export full portable JSON snapshots anytime — and upgrade cleanly to Supabase PostgreSQL + Row Level Security when Phase 2 Cloud launches."
                  : "Bản miễn phí chạy ngay trên trình duyệt bằng IndexedDB, không giữ chân người dùng. Xuất dữ liệu JSON bất cứ lúc nào và sẵn sàng nâng cấp lên Supabase PostgreSQL + RLS ở Giai đoạn Cloud."}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-900/10 bg-white/70 p-4 dark:border-white/10 dark:bg-slate-900/70 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                <span className="text-slate-500">{isEn ? "Current Storage Engine" : "Lưu trữ hiện tại"}</span>
                <span className="font-semibold">IndexedDB (Dexie v3 • 19 stores)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                <span className="text-slate-500">{isEn ? "Currencies & Locales" : "Tiền tệ & Ngôn ngữ"}</span>
                <span className="font-semibold">USD, VND, EUR, SGD • EN / VI</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                <span className="text-slate-500">{isEn ? "Portability" : "Tính di động"}</span>
                <span className="font-semibold">JSON Schema v4.0.0 + Conflict Diff</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">{isEn ? "Cloud Blueprint Status" : "Hạ tầng Cloud (Giai đoạn 2)"}</span>
                <span className="font-semibold text-[#007AFF]">Supabase SQL + RLS Ready</span>
              </div>
            </div>
          </div>
        </section>

        {/* Freemium Pricing */}
        <section id="pricing" className="space-y-6">
          <div className="text-center space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight">
              {isEn ? "Simple, Honest Freemium Pricing" : "Bảng giá Freemium Minh bạch"}
            </h2>
            <p className="text-sm text-slate-500">
              {isEn
                ? "Start free on one browser with zero infrastructure cost. Cloud Pro is planned for Phase 2 via Polar / LemonSqueezy / Stripe."
                : "Dùng miễn phí trên 1 thiết bị ngay hôm nay. Gói Cloud Pro sẽ mở bán ở Giai đoạn 2 qua Polar / LemonSqueezy / Stripe."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl mx-auto">
            <Card className="border-emerald-500/35">
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold">Free Local-First</h3>
                    <p className="text-xs text-slate-500">
                      {isEn ? "Available right now" : "Đang hoạt động ngay"}
                    </p>
                  </div>
                  <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                    {isEn ? "Active" : "Đang mở"}
                  </Badge>
                </div>
                <p className="text-3xl font-bold tabular-nums">
                  $0 <span className="text-sm font-normal text-slate-500">/ forever</span>
                </p>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  {(isEn
                    ? [
                        "Full Command Center, Eisenhower, Kanban, Daily Focus & Calendar",
                        "Multi-currency Finance Tracker (USD cents & VND integers)",
                        "Custom Project Spaces, Knowledge Base & Weekly Review",
                        "Human Approval Center, Audit Log & full JSON Import/Export",
                      ]
                    : [
                        "Đầy đủ Command Center, Eisenhower, Kanban, Daily Focus & Lịch",
                        "Tài chính đa tiền tệ chuẩn xác (USD/VND/EUR/SGD)",
                        "Tạo không giới hạn Project Spaces, Kho tri thức & Review tuần",
                        "Trung tâm Phê duyệt, Audit Log & Import/Export JSON đầy đủ",
                      ]
                  ).map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <Link href="/dashboard" className="block pt-2">
                  <Button className="w-full">
                    {isEn ? "Open Free Workspace" : "Mở không gian Miễn phí"}
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card className="border-[#007AFF]/35">
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold">Pro Cloud & AI Ops</h3>
                    <p className="text-xs text-slate-500">
                      {isEn ? "Planned Phase 2 SaaS Tier" : "Dự kiến Giai đoạn 2 SaaS"}
                    </p>
                  </div>
                  <Badge className="bg-[#007AFF]/12 text-[#005CC8] dark:bg-[#0A84FF]/20 dark:text-[#66B2FF]">
                    Phase 2 Planned
                  </Badge>
                </div>
                <p className="text-3xl font-bold tabular-nums">
                  $9 <span className="text-sm font-normal text-slate-500">/ mo • $79 LTD</span>
                </p>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  {(isEn
                    ? [
                        "Multi-device encrypted Cloud Sync (Supabase Postgres + RLS)",
                        "Google OAuth login & automated daily cloud snapshots",
                        "AI Copilot Inbox triage & draft Weekly Review (with Approval Gate)",
                        "Telegram / Email Inbox capture & Google Calendar sync",
                      ]
                    : [
                        "Đồng bộ đám mây đa thiết bị bảo mật (Supabase Postgres + RLS)",
                        "Đăng nhập Google OAuth & tự động sao lưu cloud hàng ngày",
                        "AI tóm tắt Inbox & gợi ý Review tuần (vẫn qua cổng Phê duyệt)",
                        "Gửi ghi chú nhanh từ Telegram / Email & đồng bộ Google Calendar",
                      ]
                  ).map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-[#007AFF] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <Link href="/pricing" className="block pt-2">
                  <Button variant="outline" className="w-full">
                    {isEn ? "Inspect Phase 2 Cloud Architecture" : "Xem chi tiết lộ trình Pro Cloud"}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>
    </div>
  );
}
