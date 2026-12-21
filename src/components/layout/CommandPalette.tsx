"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  LayoutDashboard,
  Target,
  Inbox,
  CheckSquare,
  Grid2x2,
  Kanban,
  Calendar,
  Briefcase,
  BookOpen,
  HeartPulse,
  Compass,
  FolderKanban,
  Library,
  Wallet,
  CalendarCheck,
  ShieldCheck,
  Bot,
  Activity,
  Database,
  Settings,
  Sun,
  Moon,
  Plus,
  Sparkles,
} from "lucide-react";
import { useTasks, useUserProfile } from "@/hooks/usePersonalOS";
import { useTheme } from "@/components/layout/ThemeProvider";
import { InboxRepository } from "@/lib/repositories";
import { NAV_LABELS_EN, resolveAppLocale, tr } from "@/lib/i18n";
import { toast } from "sonner";

const NAV_COMMANDS = [
  { label: "Tổng quan Command Center", href: "/dashboard", icon: LayoutDashboard, keywords: "dashboard tong quan overview" },
  { label: "Trọng tâm hôm nay (Daily Focus)", href: "/focus", icon: Target, keywords: "focus trong tam hom nay daily" },
  { label: "Hộp thư đến (Universal Inbox)", href: "/inbox", icon: Inbox, keywords: "inbox hop thu den ghi chu capture" },
  { label: "Sổ công việc (Master Task Registry)", href: "/tasks", icon: CheckSquare, keywords: "tasks cong viec registry" },
  { label: "Ma trận Eisenhower", href: "/matrix", icon: Grid2x2, keywords: "eisenhower matrix q1 q2 q3 q4" },
  { label: "Bảng Kanban", href: "/kanban", icon: Kanban, keywords: "kanban bang tien do board" },
  { label: "Lịch điều hành (Calendar)", href: "/calendar", icon: Calendar, keywords: "calendar lich han chot schedule" },
  { label: "Theo dõi Tài chính (Finance Tracker)", href: "/finance", icon: Wallet, keywords: "finance tai chinh thu chi vnd usd subscriptions dang ky" },
  { label: "Sự nghiệp (Career OS)", href: "/career", icon: Briefcase, keywords: "career su nghiep", optionalLife: true },
  { label: "Học tập (Learning OS)", href: "/learning", icon: BookOpen, keywords: "learning hoc tap study", optionalLife: true },
  { label: "Sức khỏe (Health OS)", href: "/health", icon: HeartPulse, keywords: "health suc khoe gym sleep", optionalLife: true },
  { label: "Cuộc sống (Life OS)", href: "/life", icon: Compass, keywords: "life cuoc song", optionalLife: true },
  { label: "Không gian Dự án (Projects Hub)", href: "/projects", icon: FolderKanban, keywords: "projects du an flagship" },
  { label: "Kho tri thức (Knowledge Base)", href: "/knowledge", icon: Library, keywords: "knowledge kho tri thuc ghi chu notes" },
  { label: "Đánh giá tuần (Weekly Review)", href: "/reviews", icon: CalendarCheck, keywords: "weekly review bao cao tuan" },
  { label: "Trung tâm Phê duyệt (Approval Center)", href: "/approvals", icon: ShieldCheck, keywords: "approvals phe duyet gate" },
  { label: "Vận hành AI (AI Operations)", href: "/agents", icon: Bot, keywords: "ai agents chatgpt dot codex" },
  { label: "Nhật ký hoạt động (Activity Log)", href: "/activity", icon: Activity, keywords: "activity audit log nhat ky" },
  { label: "Đồng bộ & Dữ liệu (/sync Import/Export)", href: "/data", icon: Database, keywords: "sync import export backup du lieu" },
  { label: "Gói Pro & Bảng giá (Pricing)", href: "/pricing", icon: Sparkles, keywords: "pricing upgrade pro cloud plans polar paddle" },
  { label: "Cài đặt & Tích hợp (Settings)", href: "/settings", icon: Settings, keywords: "settings cai dat preferences integrations tich hop supabase polar" },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const profile = useUserProfile();
  const locale = resolveAppLocale(profile?.locale);
  const tasks = useTasks();
  const { resolvedTheme, setTheme } = useTheme();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const showLifeModules = Boolean(profile?.preferences.enable_life_modules);

  const filteredNav = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = NAV_COMMANDS.filter(
      (item) => !("optionalLife" in item && item.optionalLife) || showLifeModules,
    );
    if (!q) return visible;
    return visible.filter((item) => {
      const enLabel = (NAV_LABELS_EN[item.href] ?? "").toLowerCase();
      return (
        item.label.toLowerCase().includes(q) ||
        enLabel.includes(q) ||
        item.keywords.includes(q)
      );
    });
  }, [query, showLifeModules]);

  const matchingTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return tasks
      .filter(
        (t) =>
          t.archived_at === null &&
          (t.title.toLowerCase().includes(q) ||
            t.display_id.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [query, tasks]);

  if (!open) return null;

  const navigate = (href: string) => {
    setQuery("");
    onClose();
    router.push(href);
  };

  const quickCaptureInbox = async () => {
    const title = query.trim();
    if (title.length < 2) return;
    try {
      await InboxRepository.create({
        title,
        source_type: "MANUAL",
      });
      toast.success(tr(locale, "Đã lưu nhanh vào Universal Inbox.", "Captured into Universal Inbox."));
      setQuery("");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tr(locale, "Không thể lưu vào Inbox.", "Failed to save to Inbox."));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 p-4 pt-[11vh] backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Bảng lệnh nhanh"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setQuery("");
          onClose();
        }
      }}
    >
      <div className="tahoe-glass-strong w-full max-w-xl overflow-hidden rounded-[26px]">
        <div className="flex items-center gap-2.5 border-b border-slate-900/[0.08] px-4 py-3.5 dark:border-white/[0.09]">
          <Search className="h-4.5 w-4.5 text-[#007AFF] dark:text-[#409CFF]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr(
              locale,
              "Spotlight: tìm phân hệ, mã việc (FIN-...), hoặc nhập để ghi nhanh vào Inbox...",
              "Spotlight: search pages, task key (FIN-...), or type to capture into Inbox...",
            )}
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-50"
          />
          <kbd className="rounded-full bg-slate-900/[0.07] px-2 py-0.5 text-[10px] font-mono text-slate-500 dark:bg-white/[0.1] dark:text-slate-300">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {query.trim().length >= 2 && (
            <div>
              <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {tr(locale, "Hành động nhanh", "Quick Actions")}
              </p>
              <button
                type="button"
                onClick={quickCaptureInbox}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {tr(locale, "Ghi nhanh vào Hộp thư đến:", "Quick capture to Inbox:")}{" "}
                  <strong>&ldquo;{query.trim()}&rdquo;</strong>
                </span>
              </button>
            </div>
          )}

          {matchingTasks.length > 0 && (
            <div>
              <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {tr(locale, "Công việc phù hợp", "Matching Tasks")}
              </p>
              <div className="space-y-0.5">
                {matchingTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => navigate(`/tasks?q=${encodeURIComponent(t.display_id)}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                      {t.title}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-slate-500">
                      {t.display_id}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {tr(locale, "Điều hướng nhanh", "Quick Navigation")}
            </p>
            <div className="space-y-0.5">
              {filteredNav.map((item) => {
                const Icon = item.icon;
                const label = locale === "en" ? NAV_LABELS_EN[item.href] ?? item.label : item.label;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => navigate(item.href)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Icon className="h-4 w-4 text-slate-400" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-2 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                void setTheme(resolvedTheme === "dark" ? "light" : "dark");
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-500" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-500" />
              )}
              <span>
                {tr(locale, "Chuyển sang giao diện", "Switch to")} {resolvedTheme === "dark" ? tr(locale, "Sáng (Light)", "Light mode") : tr(locale, "Tối (Dark)", "Dark mode")}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
