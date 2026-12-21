"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Check,
  FolderKanban,
  Globe,
  Grid2x2,
  Kanban,
  Lock,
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
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-xs font-bold text-white shadow-[0_4px_12px_rgba(0,122,255,0.35)]">
              OS
            </div>
            <span className="text-sm font-bold tracking-tight">LifeOS Command</span>
            <Badge className="hidden sm:inline-flex bg-[#007AFF]/12 text-[#005CC8] dark:bg-[#0A84FF]/20 dark:text-[#66B2FF]">
              Founder Edition
            </Badge>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-300">
            <a href="#wedge" className="hover:text-[#007AFF] transition-colors">
              {isEn ? "Why LifeOS" : "Điểm khác biệt"}
            </a>
            <a href="#architecture" className="hover:text-[#007AFF] transition-colors">
              {isEn ? "Privacy & Local-First" : "Bảo mật & Local-First"}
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
              ? "Privacy-First Founder Command Center • Zero Bank Logins • Free Local-First Core"
              : "Trung tâm Điều hành cho Solo Founder • Không cần nối Ngân hàng • Local-First Miễn phí"}
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.12] text-slate-900 dark:text-slate-50">
            {isEn
              ? "Ship Projects, Track Multi-Currency Cash Flow, and Gate Every AI Action"
              : "Điều phối Dự án, Dòng tiền Đa tiền tệ & Kiểm duyệt mọi Hành động AI"}
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            {isEn
              ? "Built for solo founders, indie hackers, and technical operators earning across borders: combine Jira-grade Project Execution, exact integer multi-currency cash flow (USD/EUR/SGD/VND — zero bank credentials), and a strict Human-in-the-Loop AI Approval Center."
              : "Thiết kế cho Solo Founder, Indie Hacker & chuyên gia làm việc toàn cầu: hợp nhất thực thi Dự án chuẩn Jira, dòng tiền đa tiền tệ số học nguyên (USD/EUR/SGD/VND — không đòi mật khẩu ngân hàng) và Trung tâm Phê duyệt AI có kiểm toán."}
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
              ? "No credit card, no signup required • Instant IndexedDB workspace • Switch EN/VI & USD/VND in 1 click"
              : "Không cần thẻ, không cần đăng ký • Chạy ngay trên IndexedDB • Đổi EN/VI & USD/VND trong 1 click"}
          </p>
        </section>

        {/* Founder Command Center Pillars */}
        <section id="wedge" className="space-y-6">
          <div className="text-center space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight">
              {isEn
                ? "Built Where Generic Note Apps & Bank Trackers Fall Short"
                : "Giải quyết đúng khoảng trống giữa Notion, Akiflow và YNAB"}
            </h2>
            <p className="text-sm text-slate-500">
              {isEn
                ? "Zero bloated templates. Deterministic rules enforce real execution, real runway, and human authority."
                : "Không template nặng nề. Quy tắc nghiệp vụ cứng đảm bảo tiến độ thật, dòng tiền thật và quyền kiểm soát của chủ sở hữu."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: FolderKanban,
                title: isEn ? "Dynamic Project Spaces" : "Không gian Dự án Tùy biến",
                desc: isEn
                  ? "Isolate each SaaS, client app, or growth channel with release milestones, linked tasks, and progress bars."
                  : "Tách bạch từng sản phẩm SaaS, dự án khách hàng hay kênh tăng trưởng với cột mốc phát hành và tiến độ riêng.",
              },
              {
                icon: Wallet,
                title: isEn ? "Exact Multi-Currency Cash Flow & Burn" : "Dòng tiền Đa tiền tệ & Chi phí Định kỳ",
                desc: isEn
                  ? "USD/EUR/SGD stored in integer cents, VND in integers — never mixed into corrupted totals. Track Confirmed vs Expected revenue, Reserves, and SaaS Subscriptions."
                  : "Lưu USD/EUR/SGD theo cent nguyên, VND số nguyên — tuyệt đối không cộng trộn đơn vị. Tách Thu thực nhận vs Dự kiến, Quỹ dự phòng & Đăng ký định kỳ.",
              },
              {
                icon: ShieldCheck,
                title: isEn ? "Human-in-the-Loop AI Approval Gate" : "Cổng Phê duyệt AI & Nhật ký Kiểm toán",
                desc: isEn
                  ? "Bind high-impact deployments, external sends, and plan edits to scoped human approvals (BR-024) backed by append-only audit logs."
                  : "Mọi quyết định phát hành, đổi ngân sách hay đề xuất từ AI đều gắn chặt phạm vi phê duyệt (BR-024) và lưu audit log nối tiếp.",
              },
              {
                icon: Kanban,
                title: isEn ? "Kanban Swimlanes & Jira Issue Drawer" : "Kanban Swimlanes & Jira Drawer",
                desc: isEn
                  ? "Drag tasks across columns, enforce completion criteria & evidence before DONE, and inspect dependencies in one slide-over drawer."
                  : "Kéo thả theo Swimlane, chặn chuyển DONE khi thiếu bằng chứng/phê duyệt và xem đầy đủ lịch sử trong Slide-Over Drawer.",
              },
              {
                icon: Grid2x2,
                title: isEn ? "Eisenhower Matrix + 3-Task Daily Cap" : "Ma trận Eisenhower + Giới hạn 3 Trọng tâm",
                desc: isEn
                  ? "Derived Q1–Q4 quadrants paired with a strict maximum of 3 Daily Focus priorities so founders stop drowning in busywork."
                  : "Tự động suy dẫn Q1–Q4 kết hợp giới hạn cứng tối đa 3 việc trọng tâm mỗi ngày để tránh quá tải.",
              },
              {
                icon: Bot,
                title: isEn ? "Structured AI Handoff (/sync)" : "Bàn giao AI Có Kiểm Soát (/sync)",
                desc: isEn
                  ? "Export portable JSON context for ChatGPT, Claude, or Codex and preview every diff/conflict before merging updates."
                  : "Xuất ngữ cảnh JSON chuẩn cho ChatGPT, Claude hoặc Codex và xem trước mọi xung đột trước khi gộp vào dữ liệu chính.",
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

        {/* Architecture & Privacy Trust */}
        <section id="architecture" className="tahoe-glass rounded-[28px] p-6 sm:p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="space-y-3">
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Lock className="h-3 w-3 mr-1" />
                {isEn ? "Zero Bank Logins • Local-First Privacy" : "Không đòi mật khẩu Ngân hàng • Local-First"}
              </Badge>
              <h2 className="text-2xl font-bold tracking-tight">
                {isEn
                  ? "Own Your Data on Day One. Sync Across Devices When You Scale."
                  : "Toàn quyền dữ liệu từ ngày đầu. Đồng bộ Cloud khi cần đa thiết bị."}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {isEn
                  ? "Your Free workspace lives 100% inside your browser's IndexedDB — no telemetry, no third-party bank aggregators, full JSON portability anytime. Upgrade to Phase 2 Pro Cloud when you want multi-device Supabase sync with strict Row Level Security."
                  : "Bản miễn phí chạy 100% trên IndexedDB trình duyệt — không gửi dữ liệu lén, không nối tài khoản ngân hàng, xuất JSON bất kỳ lúc nào. Nâng cấp Pro Cloud ở Giai đoạn 2 khi cần đồng bộ đa thiết bị với Supabase Row Level Security."}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-900/10 bg-white/70 p-4 dark:border-white/10 dark:bg-slate-900/70 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                <span className="text-slate-500">{isEn ? "Local Storage Engine" : "Lưu trữ cục bộ"}</span>
                <span className="font-semibold">IndexedDB (Dexie v3 • 19 stores)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                <span className="text-slate-500">{isEn ? "Multi-Currency Integrity" : "Toàn vẹn Đa tiền tệ"}</span>
                <span className="font-semibold">Per-currency isolated minor units</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                <span className="text-slate-500">{isEn ? "Portability" : "Di động dữ liệu"}</span>
                <span className="font-semibold">JSON Schema v4.0.0 + Conflict Preview</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">{isEn ? "Phase 2 Merchant of Record" : "Cổng thanh toán Giai đoạn 2"}</span>
                <span className="font-semibold text-[#007AFF]">Polar.sh / Paddle (Global Tax Handled)</span>
              </div>
            </div>
          </div>
        </section>

        {/* Transparent Freemium Pricing */}
        <section id="pricing" className="space-y-6">
          <div className="text-center space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight">
              {isEn ? "Simple, Sustainable Freemium Pricing" : "Bảng giá Freemium Minh bạch & Bền vững"}
            </h2>
            <p className="text-sm text-slate-500">
              {isEn
                ? "Start free on one browser with zero server lock-in. Cloud Pro & Founding BYOK Lifetime launch in Phase 2 via Polar.sh / Paddle."
                : "Dùng miễn phí trên 1 thiết bị ngay hôm nay. Gói Pro Cloud & Founding LTD (BYOK) sẽ mở bán ở Giai đoạn 2 qua Polar.sh / Paddle."}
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
                        "Exact Multi-Currency Finance Tracker + Recurring Subscriptions",
                        "Dynamic Project Spaces, Knowledge Base & Weekly Review",
                        "Human Approval Center, Audit Log & Portable JSON Import/Export",
                      ]
                    : [
                        "Đầy đủ Command Center, Eisenhower, Kanban, Daily Focus & Lịch",
                        "Tài chính đa tiền tệ chuẩn xác + Quản lý Đăng ký định kỳ",
                        "Không gian Dự án tùy biến, Kho tri thức & Review tuần",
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
                  $12 <span className="text-sm font-normal text-slate-500">/ mo • $99/yr • $89 Founding LTD (BYOK)</span>
                </p>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  {(isEn
                    ? [
                        "Multi-device Cloud Sync (Supabase PostgreSQL + Row Level Security)",
                        "Google OAuth login & automated daily encrypted backups",
                        "BYOK AI Engine (OpenRouter/OpenAI/Claude/Gemini) + Remote MCP Server",
                        "Telegram Quick-Capture Bot & CSV Statement Importer",
                      ]
                    : [
                        "Đồng bộ đám mây đa thiết bị (Supabase PostgreSQL + RLS)",
                        "Đăng nhập Google OAuth & tự động sao lưu đám mây hàng ngày",
                        "Chạy AI trực tiếp bằng BYOK (OpenRouter/Claude/GPT/Gemini) + Remote MCP",
                        "Bot Telegram ghi nhanh Inbox & Nhập sao kê CSV hàng loạt",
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
                    {isEn ? "Inspect Phase 2 Cloud Plans" : "Xem chi tiết lộ trình Pro Cloud"}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      {/* Public Commercial Footer with Required Legal Links */}
      <footer className="border-t border-slate-900/[0.08] dark:border-white/[0.08] py-8 px-4 mt-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-800 dark:text-slate-200">LifeOS Command</span>
            <span>•</span>
            <span>{isEn ? "Privacy-First Founder Operating System" : "Hệ điều hành điều phối dành cho Founder"}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/dashboard" className="hover:text-[#007AFF] transition-colors">
              {isEn ? "Launch App" : "Mở ứng dụng"}
            </Link>
            <Link href="/pricing" className="hover:text-[#007AFF] transition-colors">
              {isEn ? "Pricing" : "Bảng giá"}
            </Link>
            <Link href="/privacy" className="hover:text-[#007AFF] transition-colors">
              {isEn ? "Privacy Policy" : "Chính sách bảo mật"}
            </Link>
            <Link href="/terms" className="hover:text-[#007AFF] transition-colors">
              {isEn ? "Terms of Service" : "Điều khoản sử dụng"}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
