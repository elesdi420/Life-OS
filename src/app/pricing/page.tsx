"use client";

import React from "react";
import Link from "next/link";
import { Check, Cloud, Crown, Database, Lock, ShieldCheck } from "lucide-react";
import { useUserProfile } from "@/hooks/usePersonalOS";
import { resolveAppLocale, tr } from "@/lib/i18n";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";

export default function PricingPlansPage() {
  const profile = useUserProfile();
  const locale = resolveAppLocale(profile?.locale);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {tr(locale, "Gói cước & Lộ trình Thương mại — Plans & Pro", "Plans & Commercial Roadmap")}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {tr(
              locale,
              "Bạn đang dùng phiên bản Free Local-First (0đ máy chủ, dữ liệu lưu trên trình duyệt này).",
              "You are currently using the Free Local-First tier on this browser.",
            )}
          </p>
        </div>
        <Link href="/data">
          <Button variant="outline">
            <Database className="h-4 w-4" />
            {tr(locale, "Sao lưu JSON ngay", "Export JSON Backup")}
          </Button>
        </Link>
      </div>

      <AlertBanner
        tone="info"
        title={tr(
          locale,
          "Minh bạch trạng thái thanh toán (BR-015 / AC-030)",
          "Honest Billing Status (BR-015 / AC-030)",
        )}
      >
        {tr(
          locale,
          "Cổng thanh toán Pro Cloud (Polar.sh / Paddle) và đồng bộ Supabase sẽ được kích hoạt trong Giai đoạn 2 sau khi kết nối tài khoản thanh toán thật. Hiện tại chưa thu bất kỳ khoản phí nào trong ứng dụng.",
          "Pro Cloud billing (Polar.sh / Paddle) and Supabase synchronization are scheduled for Phase 2 once live merchant credentials are configured. No payment is collected in this local tier.",
        )}
      </AlertBanner>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="border-emerald-500/35">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Free Local-First</CardTitle>
              <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                {tr(locale, "Đang kích hoạt", "Current Plan")}
              </Badge>
            </div>
            <CardDescription>
              {tr(locale, "Miễn phí trọn đời trên 1 trình duyệt", "Free forever on a single browser")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <p className="text-3xl font-bold tabular-nums">$0</p>
            <ul className="space-y-2 text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> IndexedDB Local-First (19 data stores)</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> Multi-Currency (USD cents / VND / EUR / SGD)</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> Dynamic Projects, Tasks, Matrix, Kanban, Finance, Reviews</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> Portable `/sync` JSON Backup & Conflict Resolver</li>
            </ul>
          </CardContent>
        </Card>

        <Card className="border-[#007AFF]/35">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Crown className="h-4 w-4 text-[#007AFF]" />
                Pro Cloud & AI Ops
              </CardTitle>
              <Badge className="bg-[#007AFF]/12 text-[#005CC8] dark:bg-[#0A84FF]/20 dark:text-[#66B2FF]">
                {tr(locale, "Giai đoạn 2 (Sắp mở)", "Phase 2 Planned")}
              </Badge>
            </div>
            <CardDescription>
              {tr(locale, "Dành cho đồng bộ đa thiết bị & tự động hóa AI", "Multi-device sync, cloud backup & controlled AI automation")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <p className="text-3xl font-bold tabular-nums">
              $12 <span className="text-sm font-normal text-slate-500">/ mo • $99/yr • $89 LTD (BYOK)</span>
            </p>
            <ul className="space-y-2 text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2"><Cloud className="h-4 w-4 text-[#007AFF]" /> Supabase PostgreSQL + Row Level Security (19 tables)</li>
              <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#007AFF]" /> Google OAuth + Automated Cloud Backups + BYOK AI & Remote MCP</li>
              <li className="flex items-center gap-2"><Lock className="h-4 w-4 text-[#007AFF]" /> Global MoR Billing (`plans` & `subscriptions` via Polar.sh / Paddle)</li>
            </ul>
            <Button variant="outline" className="w-full" disabled>
              {tr(locale, "Chờ cấu hình Polar.sh / Paddle ở Giai đoạn 2", "Requires Phase 2 Cloud + Polar.sh / Paddle Setup")}
            </Button>
            <div className="flex items-center justify-center gap-4 pt-1 text-[11px] text-slate-500">
              <Link href="/privacy" className="hover:text-[#007AFF] hover:underline">
                {tr(locale, "Chính sách bảo mật", "Privacy Policy")}
              </Link>
              <span>•</span>
              <Link href="/terms" className="hover:text-[#007AFF] hover:underline">
                {tr(locale, "Điều khoản sử dụng", "Terms of Service")}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
