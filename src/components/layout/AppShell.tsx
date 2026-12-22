"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Target,
  Inbox,
  CheckSquare,
  Grid2x2,
  Kanban,
  Calendar,
  Wallet,
  Briefcase,
  BookOpen,
  HeartPulse,
  Compass,
  FolderKanban,
  Bot,
  Library,
  ShieldCheck,
  FileBarChart,
  Activity,
  Settings,
  Database,
  Menu,
  X,
  Search,
  Sun,
  Moon,
  Trash2,
  ShieldAlert,
  Sparkles,
  FolderOpen,
  Plus,
  ChevronRight,
  Globe,
  Crown,
  PanelLeftClose,
  PanelLeftOpen,
  Keyboard,
  Download,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import type { PersonaKey, Task } from "@/domain/entities/types";
import { cn } from "@/lib/utils";
import {
  useApprovals,
  useHasDemoRecords,
  useInboxItems,
  useWorkspaceBootstrap,
} from "@/hooks/usePersonalOS";
import { useLocalStorageValue } from "@/hooks/useLocalStorageState";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { useTheme } from "@/components/layout/ThemeProvider";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { ShortcutsModal } from "@/components/layout/ShortcutsModal";
import { QuickInboxModal } from "@/components/layout/QuickInboxModal";
import { PwaInstallModal } from "@/components/layout/PwaInstallModal";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { JiraIssueDrawer } from "@/components/tasks/JiraIssueDrawer";
import { SettingsRepository, WorkspaceRepository } from "@/lib/repositories";
import { DEFAULT_TIMEZONE, formatLiveClock } from "@/lib/dates";
import { NAV_LABELS_EN, resolveAppLocale, tr } from "@/lib/i18n";
import { AlertBanner, Badge, Button, DemoBadge, Input, Label, Modal, Select } from "@/components/ui/primitives";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

interface NavGroup {
  section: string;
  items: NavItem[];
}

const GO_CHORD_ROUTES: Record<string, string> = {
  d: "/dashboard",
  f: "/focus",
  i: "/inbox",
  t: "/tasks",
  m: "/matrix",
  k: "/kanban",
  c: "/calendar",
  w: "/finance",
  p: "/projects",
  a: "/agents",
  v: "/approvals",
  r: "/reviews",
  s: "/settings",
};

const LiveClock = React.memo(function LiveClock({
  timezone,
  timeFormat,
  rawLocale,
  dateFormat,
}: {
  timezone: string;
  timeFormat: "24h" | "12h";
  rawLocale: string;
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD";
}) {
  const [clock, setClock] = useState<{ weekday: string; dateStr: string; timeStr: string } | null>(null);

  useEffect(() => {
    const update = () =>
      setClock(formatLiveClock(new Date(), timezone, timeFormat, rawLocale, dateFormat));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [timezone, timeFormat, rawLocale, dateFormat]);

  if (!clock) return null;

  return (
    <div
      className="hidden sm:flex flex-col items-end leading-tight text-right"
      aria-label="Ngày giờ hiện tại"
    >
      <span className="text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-50">
        {clock.timeStr}
      </span>
      <span className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
        {clock.weekday}, {clock.dateStr}
      </span>
    </div>
  );
});

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, profile } = useWorkspaceBootstrap();
  const hasDemo = useHasDemoRecords();
  const approvals = useApprovals();
  const inboxItems = useInboxItems();
  const { resolvedTheme, setTheme } = useTheme();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsedVal, setSidebarCollapsedVal] = useLocalStorageValue("pos-sidebar-collapsed", "0");
  const sidebarCollapsed = sidebarCollapsedVal === "1";
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [globalCreateOpen, setGlobalCreateOpen] = useState(false);
  const [globalEditTask, setGlobalEditTask] = useState<Task | null>(null);
  const [quickInboxOpen, setQuickInboxOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [spotlightTaskId, setSpotlightTaskId] = useState<string | null>(null);
  const pwa = usePwaInstall();
  const [chordPending, setChordPending] = useState(false);
  const chordTimerRef = useRef<number | null>(null);
  const [busyWorkspace, setBusyWorkspace] = useState(false);

  // Onboarding customization state
  const [onbLocale, setOnbLocale] = useState<"vi-VN" | "en-US">("vi-VN");
  const [onbCurrency, setOnbCurrency] = useState<"VND" | "USD">("VND");
  const [onbName, setOnbName] = useState("");
  const [onbPersona, setOnbPersona] = useState<PersonaKey>("SOLO_FOUNDER");

  const isLandingPage =
    pathname === "/" || pathname === "/privacy" || pathname === "/terms";
  const locale = useMemo(() => resolveAppLocale(profile?.locale), [profile?.locale]);
  const pendingApprovalCount = approvals.filter((a) => a.status === "PENDING").length;
  const unprocessedInboxCount = inboxItems.filter((i) => i.status === "UNPROCESSED").length;
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const timeFormat = profile?.preferences.time_format ?? "24h";
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const rawLocale = profile?.locale ?? "vi-VN";
  const showOnboarding = Boolean(ready && profile && !profile.preferences.onboarding_completed);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsedVal(sidebarCollapsed ? "0" : "1");
  }, [sidebarCollapsed, setSidebarCollapsedVal]);

  const clearChord = useCallback(() => {
    if (chordTimerRef.current !== null) {
      window.clearTimeout(chordTimerRef.current);
      chordTimerRef.current = null;
    }
    setChordPending(false);
  }, []);

  // Productivity keyboard engine: ⌘K / /, C, I, [, ?, and G + key chords
  useEffect(() => {
    if (isLandingPage) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        clearChord();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (showOnboarding || paletteOpen || globalCreateOpen || quickInboxOpen || shortcutsOpen || installModalOpen) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();

      if (chordPending) {
        clearChord();
        const dest = GO_CHORD_ROUTES[key];
        if (dest) {
          e.preventDefault();
          router.push(dest);
          return;
        }
      }

      if (key === "g") {
        e.preventDefault();
        setChordPending(true);
        if (chordTimerRef.current !== null) window.clearTimeout(chordTimerRef.current);
        chordTimerRef.current = window.setTimeout(() => {
          setChordPending(false);
          chordTimerRef.current = null;
        }, 1200);
        return;
      }

      if (key === "c") {
        e.preventDefault();
        setGlobalEditTask(null);
        setGlobalCreateOpen(true);
      } else if (key === "i") {
        e.preventDefault();
        setQuickInboxOpen(true);
      } else if (e.key === "/") {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === "[") {
        e.preventDefault();
        toggleSidebarCollapsed();
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [
    isLandingPage,
    showOnboarding,
    paletteOpen,
    globalCreateOpen,
    quickInboxOpen,
    shortcutsOpen,
    installModalOpen,
    chordPending,
    clearChord,
    toggleSidebarCollapsed,
    router,
  ]);

  const showLifeModules = Boolean(profile?.preferences.enable_life_modules);

  const navGroups: NavGroup[] = [
    {
      section: "COMMAND",
      items: [
        { label: "Tổng quan", href: "/dashboard", icon: LayoutDashboard },
        { label: "Trọng tâm hôm nay", href: "/focus", icon: Target },
        { label: "Hộp thư đến", href: "/inbox", icon: Inbox, badgeCount: unprocessedInboxCount },
        { label: "Công việc", href: "/tasks", icon: CheckSquare },
        { label: "Ma trận Eisenhower", href: "/matrix", icon: Grid2x2 },
        { label: "Bảng Kanban", href: "/kanban", icon: Kanban },
        { label: "Lịch", href: "/calendar", icon: Calendar },
      ],
    },
    {
      section: "FINANCE & PROJECTS",
      items: [
        { label: "Tài chính", href: "/finance", icon: Wallet },
        { label: tr(locale, "Không gian Dự án", "Projects Hub"), href: "/projects", icon: FolderKanban },
      ],
    },
    ...(showLifeModules
      ? [
          {
            section: "LIFE MODULES",
            items: [
              { label: "Sự nghiệp", href: "/career", icon: Briefcase },
              { label: "Học tập", href: "/learning", icon: BookOpen },
              { label: "Sức khỏe", href: "/health", icon: HeartPulse },
              { label: "Cuộc sống", href: "/life", icon: Compass },
            ],
          },
        ]
      : []),
    {
      section: "INTELLIGENCE",
      items: [
        { label: "Vận hành AI", href: "/agents", icon: Bot },
        { label: "Phê duyệt", href: "/approvals", icon: ShieldCheck, badgeCount: pendingApprovalCount },
        { label: "Báo cáo & Review tuần", href: "/reviews", icon: FileBarChart },
        { label: "Kho tri thức", href: "/knowledge", icon: Library },
      ],
    },
    {
      section: "SYSTEM",
      items: [
        { label: "Nhật ký hoạt động", href: "/activity", icon: Activity },
        { label: "Quản lý dữ liệu", href: "/data", icon: Database },
        { label: tr(locale, "Gói Pro & Bảng giá", "Plans & Pro"), href: "/pricing", icon: Crown },
        { label: "Cài đặt", href: "/settings", icon: Settings },
      ],
    },
  ].map((group) => ({
    ...group,
    items: group.items.map((item) => ({
      ...item,
      label: locale === "en" ? NAV_LABELS_EN[item.href] ?? item.label : item.label,
    })),
  }));

  // Jira-style breadcrumb derived from current route
  let currentBreadcrumb = { section: "COMMAND", label: locale === "en" ? "Overview" : "Tổng quan" };
  for (const g of navGroups) {
    const hit = g.items.find(
      (i) => pathname === i.href || (i.href !== "/dashboard" && pathname.startsWith(i.href)),
    );
    if (hit) {
      currentBreadcrumb = { section: g.section, label: hit.label };
      break;
    }
  }

  const mobileDockItems = [
    { href: "/dashboard", icon: LayoutDashboard, label: tr(locale, "Tổng quan", "Home") },
    { href: "/focus", icon: Target, label: tr(locale, "Trọng tâm", "Focus") },
    { href: "/inbox", icon: Inbox, label: "Inbox", badge: unprocessedInboxCount },
    { href: "/tasks", icon: CheckSquare, label: tr(locale, "Công việc", "Tasks") },
    { href: "/finance", icon: Wallet, label: tr(locale, "Tài chính", "Finance") },
  ];

  const handleInitDemo = async () => {
    setBusyWorkspace(true);
    try {
      await WorkspaceRepository.initializeDemoWorkspace(undefined, {
        displayName: onbName,
        locale: onbLocale,
        currency: onbCurrency,
        persona: onbPersona,
        timezone: onbLocale === "en-US" ? "UTC" : DEFAULT_TIMEZONE,
      });
      toast.success(
        onbLocale === "en-US"
          ? "DEMO workspace loaded. Sample records are clearly labeled DEMO."
          : "Đã nạp dữ liệu mẫu DEMO. Tất cả bản ghi mẫu đều có nhãn DEMO rõ ràng.",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not initialize DEMO workspace.");
    } finally {
      setBusyWorkspace(false);
    }
  };

  const handleInitEmpty = async () => {
    setBusyWorkspace(true);
    try {
      await WorkspaceRepository.initializeEmptyWorkspace(undefined, {
        displayName: onbName,
        locale: onbLocale,
        currency: onbCurrency,
        persona: onbPersona,
        timezone: onbLocale === "en-US" ? "UTC" : DEFAULT_TIMEZONE,
      });
      toast.success(
        onbLocale === "en-US"
          ? "Blank workspace initialized."
          : "Đã khởi tạo không gian làm việc trống.",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not initialize empty workspace.");
    } finally {
      setBusyWorkspace(false);
    }
  };

  const handleClearDemo = async () => {
    try {
      const { removedCount } = await WorkspaceRepository.clearDemoDataOnly();
      toast.success(
        tr(
          locale,
          `Đã xóa ${removedCount} bản ghi DEMO. Dữ liệu thật của bạn được giữ nguyên.`,
          `Removed ${removedCount} DEMO record(s). Your real data remains untouched.`,
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tr(locale, "Không thể xóa dữ liệu DEMO.", "Could not remove DEMO data."));
    }
  };

  const handleAcknowledgeNotice = async () => {
    await SettingsRepository.updateProfile({
      preferences: { local_storage_notice_acknowledged: true },
    });
  };

  const renderSidebarContent = (compact = false) => (
    <div className="flex h-full flex-col">
      {/* macOS Tahoe Traffic Lights + App Identity */}
      <div className={cn("border-b border-slate-900/[0.06] dark:border-white/[0.08]", compact ? "px-2 py-3" : "px-4 pt-3.5 pb-3")}>
        {!compact && (
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-3 w-3 rounded-full bg-[#FF5F57] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
              <span className="h-3 w-3 rounded-full bg-[#FEBC2E] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
              <span className="h-3 w-3 rounded-full bg-[#28C840] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="hidden lg:inline-flex h-7 w-7 text-slate-500"
                onClick={toggleSidebarCollapsed}
                aria-label={tr(locale, "Thu gọn thanh điều hướng", "Collapse sidebar")}
                title={tr(locale, "Thu gọn thanh bên ([)", "Collapse sidebar ([)")}
              >
                <PanelLeftClose className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden h-7 w-7"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng thanh điều hướng"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        <div className={cn("flex items-center", compact ? "flex-col gap-2" : "gap-2.5")}>
          <Link
            href="/"
            className="flex items-center gap-2.5 group min-w-0"
            onClick={() => setMobileMenuOpen(false)}
            title="LifeOS Command"
          >
            <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-xs font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_12px_rgba(0,122,255,0.35)]">
              OS
            </div>
            {!compact && (
              <div className="leading-tight min-w-0">
                <p className="text-[14px] font-semibold tracking-[-0.015em] text-slate-900 dark:text-slate-50 truncate">
                  LifeOS Command
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  v4.5 • Global Edition
                </p>
              </div>
            )}
          </Link>
          {compact && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-slate-500"
              onClick={toggleSidebarCollapsed}
              aria-label={tr(locale, "Mở rộng thanh điều hướng", "Expand sidebar")}
              title={tr(locale, "Mở rộng thanh bên ([)", "Expand sidebar ([)")}
            >
              <PanelLeftOpen className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      <nav className={cn("flex-1 overflow-y-auto py-3", compact ? "px-1.5 space-y-2.5" : "px-2.5 space-y-4")} aria-label="Điều hướng chính">
        {navGroups.map((group) => (
          <div key={group.section}>
            {!compact ? (
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500/80 dark:text-slate-400/70">
                {group.section}
              </p>
            ) : (
              <div className="mx-2 my-1 h-px bg-slate-900/[0.06] dark:bg-white/[0.07]" aria-hidden="true" />
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      title={compact ? item.label : undefined}
                      aria-label={item.label}
                      className={cn(
                        "relative flex items-center rounded-xl text-[13px] font-medium transition-all duration-150",
                        compact ? "justify-center p-2" : "justify-between gap-2 px-2.5 py-1.5",
                        isActive
                          ? "bg-[#007AFF] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_3px_10px_rgba(0,122,255,0.3)] dark:bg-[#0A84FF]"
                          : "text-slate-700 hover:bg-slate-900/[0.06] dark:text-slate-200 dark:hover:bg-white/[0.08]",
                      )}
                    >
                      <span className={cn("flex items-center truncate", compact ? "" : "gap-2.5")}>
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isActive ? "text-white" : "text-[#007AFF] dark:text-[#409CFF]",
                          )}
                        />
                        {!compact && <span className="truncate">{item.label}</span>}
                      </span>
                      {item.badgeCount && item.badgeCount > 0 ? (
                        compact ? (
                          <span
                            className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#FF3B30] ring-2 ring-white dark:ring-slate-900"
                            aria-label={`${item.badgeCount}`}
                          />
                        ) : (
                          <span
                            className={cn(
                              "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                              isActive
                                ? "bg-white/25 text-white"
                                : "bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#66B2FF]",
                            )}
                          >
                            {item.badgeCount}
                          </span>
                        )
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Owner & Plan Glass Pill Footer */}
      {!compact && (
        <div className="p-2.5 border-t border-slate-900/[0.06] dark:border-white/[0.08]">
          <div className="rounded-2xl bg-white/55 px-3 py-2 text-xs border border-slate-900/[0.06] dark:bg-white/[0.05] dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-1">
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {profile?.display_name ?? tr(locale, "Chủ không gian", "Workspace Owner")}
              </span>
              <Link href="/pricing" onClick={() => setMobileMenuOpen(false)}>
                <Badge className="bg-[#34C759]/15 text-[#1E8E3E] hover:bg-[#34C759]/25 dark:bg-[#30D158]/20 dark:text-[#6CE88B] text-[10px]">
                  Free Local
                </Badge>
              </Link>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {profile?.currency ?? "VND"} • {locale.toUpperCase()} •{" "}
              <Link href="/pricing" className="text-[#007AFF] hover:underline" onClick={() => setMobileMenuOpen(false)}>
                Pro Cloud →
              </Link>
            </p>
            {!pwa.isStandalone && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setInstallModalOpen(true);
                }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#007AFF]/25 bg-[#007AFF]/[0.08] px-2.5 py-1.5 text-[11px] font-semibold text-[#007AFF] hover:bg-[#007AFF]/15 dark:border-[#0A84FF]/30 dark:bg-[#0A84FF]/15 dark:text-[#66B2FF] transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>{tr(locale, "Cài App Mac / iPhone ($0)", "Install Mac / iOS App")}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (isLandingPage) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen text-slate-900 dark:text-slate-100">
      {/* macOS Tahoe Floating Liquid Glass Sidebar (Collapsible Desktop Rail) */}
      <aside
        className={cn(
          "hidden lg:flex lg:shrink-0 lg:flex-col p-3 pr-0 sticky top-0 h-screen transition-[width] duration-200",
          sidebarCollapsed ? "lg:w-[74px]" : "lg:w-64",
        )}
      >
        <div className="tahoe-sidebar h-full rounded-[24px] overflow-hidden">
          {renderSidebarContent(sidebarCollapsed)}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-slate-950/45 backdrop-blur-md p-2.5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="tahoe-glass-strong w-72 max-w-[85vw] h-full rounded-[24px] overflow-hidden">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Stage */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Floating macOS Tahoe Glass Toolbar + Jira Breadcrumb & Create CTA */}
        <div className="sticky top-0 z-30 px-3 pt-3 lg:px-5">
          <header className="tahoe-toolbar flex h-13 items-center justify-between gap-2.5 rounded-2xl px-3 sm:px-4">
            <div className="flex items-center gap-2 min-w-0">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden h-8 w-8"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Mở menu điều hướng"
              >
                <Menu className="h-4.5 w-4.5" />
              </Button>

              {/* Jira Breadcrumb */}
              <div className="hidden 2xl:flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mr-1 whitespace-nowrap shrink-0">
                <span className="font-medium">{currentBreadcrumb.section}</span>
                <ChevronRight className="h-3.5 w-3.5 opacity-60 shrink-0" />
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {currentBreadcrumb.label}
                </span>
              </div>

              {/* macOS Spotlight Search Pill */}
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="tahoe-input flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs text-slate-500 hover:border-[#007AFF]/50 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 transition-all cursor-pointer shrink-0"
                aria-label="Mở bảng lệnh nhanh"
              >
                <Search className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#409CFF] shrink-0" />
                <span className="hidden sm:inline">
                  {tr(locale, "Spotlight tìm nhanh...", "Spotlight search...")}
                </span>
                <kbd className="hidden md:inline rounded-full bg-slate-900/[0.06] px-1.5 py-0.5 text-[10px] font-mono dark:bg-white/[0.1]">
                  ⌘K
                </kbd>
              </button>

              {/* Jira Signature Global + Create Button */}
              <Button
                size="sm"
                onClick={() => {
                  setGlobalEditTask(null);
                  setGlobalCreateOpen(true);
                }}
                title={tr(locale, "Tạo công việc mới từ bất kỳ đâu (phím tắt C)", "Create task from anywhere (shortcut C)")}
                aria-label="Tạo nhanh công việc toàn cục"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tr(locale, "Tạo", "Create")}</span>
                <kbd className="hidden md:inline rounded-full bg-white/20 px-1.5 text-[10px] font-mono">
                  C
                </kbd>
              </Button>

              {/* Instant Inbox Capture Button */}
              <Button
                variant="outline"
                size="sm"
                className="hidden md:inline-flex"
                onClick={() => setQuickInboxOpen(true)}
                title={tr(locale, "Ghi nhanh vào Universal Inbox (phím tắt I)", "Quick capture to Universal Inbox (shortcut I)")}
                aria-label={tr(locale, "Ghi nhanh vào Inbox", "Quick Capture to Inbox")}
              >
                <Inbox className="h-3.5 w-3.5 text-[#007AFF]" />
                <span className="hidden xl:inline">{tr(locale, "Ghi nhanh", "Capture")}</span>
                <kbd className="rounded-full bg-slate-900/[0.06] px-1.5 text-[10px] font-mono dark:bg-white/[0.1]">
                  I
                </kbd>
              </Button>

              {hasDemo && (
                <div className="hidden lg:flex items-center gap-1.5 ml-1 whitespace-nowrap shrink-0">
                  <DemoBadge />
                  <button
                    type="button"
                    onClick={handleClearDemo}
                    className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-amber-700 hover:underline dark:text-amber-300 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3 shrink-0" />
                    {tr(locale, "Xóa DEMO", "Clear DEMO")}
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {!pwa.isOnline && (
                <Badge
                  className="bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800"
                  title={tr(locale, "Đang chạy ngoại tuyến — dữ liệu lưu an toàn cục bộ", "Offline mode — local data remains fully functional")}
                >
                  <WifiOff className="h-3 w-3" />
                  <span className="hidden sm:inline">Offline</span>
                </Badge>
              )}

              <LiveClock
                timezone={timezone}
                timeFormat={timeFormat}
                rawLocale={rawLocale}
                dateFormat={dateFormat}
              />

              <Button
                variant="outline"
                size="icon"
                className="hidden md:inline-flex h-8.5 w-8.5"
                onClick={() => setShortcutsOpen(true)}
                aria-label={tr(locale, "Mở bảng phím tắt năng suất", "Open keyboard shortcuts")}
                title={tr(locale, "Phím tắt năng suất (?)", "Keyboard shortcuts (?)")}
              >
                <Keyboard className="h-4 w-4 text-slate-600 dark:text-slate-300" />
              </Button>

              <Button
                variant="outline"
                size="sm"
                className="h-8.5 px-2.5 text-xs font-semibold"
                onClick={async () => {
                  const nextLoc = locale === "en" ? "vi-VN" : "en-US";
                  await SettingsRepository.updateProfile({ locale: nextLoc });
                  toast.success(nextLoc === "en-US" ? "Switched UI to English" : "Đã chuyển sang Tiếng Việt");
                }}
                aria-label="Switch Language VI / EN"
                title="Switch Language (VI / EN)"
              >
                <Globe className="h-3.5 w-3.5 text-[#007AFF]" />
                {locale.toUpperCase()}
              </Button>

              <Button
                variant="outline"
                size="icon"
                className="h-8.5 w-8.5"
                onClick={() => void setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                aria-label={
                  resolvedTheme === "dark"
                    ? "Chuyển sang giao diện sáng"
                    : "Chuyển sang giao diện tối"
                }
                title="Chuyển giao diện Sáng / Tối"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-4 w-4 text-[#FF9F0A]" />
                ) : (
                  <Moon className="h-4 w-4 text-[#007AFF]" />
                )}
              </Button>
            </div>
          </header>
        </div>

        <main className="flex-1 px-3 py-4 pb-24 lg:px-5 lg:py-5 lg:pb-6 space-y-4 max-w-[1520px] w-full mx-auto">
          {ready &&
            profile &&
            profile.preferences.onboarding_completed &&
            !profile.preferences.local_storage_notice_acknowledged && (
              <AlertBanner
                tone="warning"
                title={tr(locale, "Lưu ý lưu trữ cục bộ (Local-First)", "Local-First Browser Storage Notice")}
                action={
                  <Button size="sm" variant="outline" onClick={handleAcknowledgeNotice}>
                    {tr(locale, "Đã hiểu", "Got it")}
                  </Button>
                }
              >
                {tr(
                  locale,
                  "Dữ liệu hiện lưu cục bộ trong IndexedDB của trình duyệt này. Hãy sao lưu JSON định kỳ tại Quản lý dữ liệu và không lưu mật khẩu, khóa API hay tài liệu mật công ty.",
                  "Your data is stored locally in this browser's IndexedDB. Export JSON backups regularly under Sync & Data, and never store passwords, API keys, or restricted company records.",
                )}
              </AlertBanner>
            )}

          {!ready ? (
            <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
              {tr(locale, "Đang khởi tạo không gian LifeOS Command...", "Initializing LifeOS Command workspace...")}
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* macOS Tahoe Mobile Bottom Dock (BL-012 — 1-thumb mobile convenience) */}
      <nav
        aria-label={tr(locale, "Thanh điều hướng nhanh di động", "Mobile Quick Dock")}
        className="lg:hidden fixed bottom-2.5 inset-x-2.5 z-40 tahoe-bottom-dock rounded-[22px] px-1.5 pt-1.5"
      >
        <div className="grid grid-cols-5 gap-0.5">
          {mobileDockItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10.5px] font-medium transition-all",
                  isActive
                    ? "bg-[#007AFF] text-white shadow-[0_3px_10px_rgba(0,122,255,0.3)] dark:bg-[#0A84FF]"
                    : "text-slate-600 dark:text-slate-300",
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate max-w-[60px]">{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span
                    className={cn(
                      "absolute top-1 right-2.5 inline-flex min-w-4 h-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums",
                      isActive ? "bg-white text-[#007AFF]" : "bg-[#FF3B30] text-white",
                    )}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Go-To Chord Status Pill */}
      {chordPending && (
        <div
          role="status"
          className="tahoe-glass-strong fixed bottom-5 right-5 z-50 hidden lg:flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
        >
          <kbd className="rounded bg-[#007AFF] px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
            G
          </kbd>
          <span className="text-slate-500 dark:text-slate-400">→</span>
          <span className="font-mono text-[11px]">
            D • F • I • T • M • K • C • W • P • A • R • S
          </span>
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenNewTask={() => {
          setGlobalEditTask(null);
          setGlobalCreateOpen(true);
        }}
        onOpenQuickInbox={() => setQuickInboxOpen(true)}
        onInspectTask={(taskId) => setSpotlightTaskId(taskId)}
        onToggleSidebar={toggleSidebarCollapsed}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenInstallPwa={() => setInstallModalOpen(true)}
      />

      <PwaInstallModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        locale={locale}
        isOnline={pwa.isOnline}
        isStandalone={pwa.isStandalone}
        swReady={pwa.swReady}
        platform={pwa.platform}
        canPromptInstall={pwa.canPromptInstall}
        onPromptInstall={pwa.promptInstall}
      />

      <QuickInboxModal
        open={quickInboxOpen}
        onClose={() => setQuickInboxOpen(false)}
        locale={locale}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        locale={locale}
      />

      <JiraIssueDrawer
        taskId={spotlightTaskId}
        onClose={() => setSpotlightTaskId(null)}
        onOpenFullEdit={(task) => {
          setSpotlightTaskId(null);
          setGlobalEditTask(task);
          setGlobalCreateOpen(true);
        }}
      />

      <TaskFormModal
        open={globalCreateOpen}
        onClose={() => {
          setGlobalCreateOpen(false);
          setGlobalEditTask(null);
        }}
        task={globalEditTask}
      />

      {/* First-run Commercial Persona & Locale Onboarding (Compact Mobile-First Ergonomics) */}
      <Modal
        open={showOnboarding}
        onClose={() => {}}
        title={onbLocale === "en-US" ? "Welcome to LifeOS Command v4.5" : "Chào mừng đến với LifeOS Command v4.5"}
        description={
          onbLocale === "en-US"
            ? "Local-First Personal & Founder Command Center • Pick language, currency & starter mode"
            : "Trung tâm điều hành cá nhân & Solo Founder • Chọn ngôn ngữ, tiền tệ & hồ sơ mẫu"
        }
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3">
          {/* Primary Start Choices First on Mobile / Prominent Everywhere */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex flex-col justify-between rounded-2xl border border-[#007AFF]/25 bg-[#007AFF]/[0.07] p-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#007AFF]" />
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {onbLocale === "en-US" ? "Try Persona DEMO Data" : "Khởi tạo kèm dữ liệu mẫu (DEMO)"}
                  </h4>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  {onbLocale === "en-US"
                    ? "Loads sample tasks, multi-currency accounts & reviews tagged DEMO (removable anytime)."
                    : "Nạp công việc mẫu, dự án, tài chính theo hồ sơ đã chọn. Xóa riêng DEMO bất kỳ lúc nào."}
                </p>
              </div>
              <Button className="mt-3 w-full" onClick={handleInitDemo} disabled={busyWorkspace}>
                {onbLocale === "en-US" ? "Try with DEMO Data" : "Dùng thử với dữ liệu DEMO"}
              </Button>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-900/10 bg-white/60 p-3.5 dark:border-white/10 dark:bg-white/[0.04]">
              <div>
                <div className="flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {onbLocale === "en-US" ? "Start Blank Workspace" : "Bắt đầu không gian trống"}
                  </h4>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  {onbLocale === "en-US"
                    ? "Clean slate with default categories ready for real entries or JSON restore."
                    : "Bắt đầu sạch hoàn toàn với danh mục cơ bản để nhập dữ liệu thật hoặc khôi phục JSON."}
                </p>
              </div>
              <Button variant="outline" className="mt-3 w-full" onClick={handleInitEmpty} disabled={busyWorkspace}>
                {onbLocale === "en-US" ? "Start Blank Workspace" : "Bắt đầu không gian trống"}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-2xl border border-slate-900/[0.08] bg-white/55 p-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
            <div>
              <Label htmlFor="onb-name">{onbLocale === "en-US" ? "Your Name" : "Tên hiển thị"}</Label>
              <Input
                id="onb-name"
                value={onbName}
                onChange={(e) => setOnbName(e.target.value)}
                placeholder={onbLocale === "en-US" ? "e.g. Alex" : "VD: Minh, An..."}
              />
            </div>
            <div>
              <Label htmlFor="onb-lang">{onbLocale === "en-US" ? "Language" : "Ngôn ngữ"}</Label>
              <Select
                id="onb-lang"
                value={onbLocale}
                onChange={(e) => {
                  const v = e.target.value as "vi-VN" | "en-US";
                  setOnbLocale(v);
                  setOnbCurrency(v === "en-US" ? "USD" : "VND");
                }}
              >
                <option value="vi-VN">Tiếng Việt (vi-VN)</option>
                <option value="en-US">English (en-US)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="onb-curr">{onbLocale === "en-US" ? "Currency" : "Tiền tệ"}</Label>
              <Select
                id="onb-curr"
                value={onbCurrency}
                onChange={(e) => setOnbCurrency(e.target.value as "VND" | "USD")}
              >
                <option value="VND">VND (₫)</option>
                <option value="USD">USD ($)</option>
              </Select>
            </div>
          </div>

          <div>
            <Label>{onbLocale === "en-US" ? "Operating Persona" : "Mô hình mẫu"}</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    key: "SOLO_FOUNDER" as const,
                    viTitle: "Solo Founder / Kinh doanh",
                    enTitle: "Solo Founder / Builder",
                    viDesc: "Dự án SaaS, doanh thu/chi phí, phê duyệt.",
                    enDesc: "Launches, MRR targets & approvals.",
                  },
                  {
                    key: "TECH_PRO" as const,
                    viTitle: "Chuyên gia / Dân Tech",
                    enTitle: "Tech & Knowledge Pro",
                    viDesc: "Kỹ năng, dự án phụ, tri thức & tài chính.",
                    enDesc: "Roadmaps, side apps, notes & cash flow.",
                  },
                  {
                    key: "LIFE_RESET" as const,
                    viTitle: "Tài chính & Kỷ luật sống",
                    enTitle: "Life & Finance Reset",
                    viDesc: "Quỹ khẩn cấp, trả góp, gym & giấc ngủ.",
                    enDesc: "Emergency fund, debts & daily habits.",
                  },
                ]
              ).map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setOnbPersona(p.key)}
                  className={cn(
                    "rounded-2xl border p-2.5 text-left transition-all cursor-pointer",
                    onbPersona === p.key
                      ? "border-[#007AFF] bg-[#007AFF]/[0.09] ring-2 ring-[#007AFF]/20"
                      : "border-slate-900/10 bg-white/50 hover:border-[#007AFF]/40 dark:border-white/10 dark:bg-white/[0.03]",
                  )}
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {onbLocale === "en-US" ? p.enTitle : p.viTitle}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {onbLocale === "en-US" ? p.enDesc : p.viDesc}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#FF9500]/30 bg-[#FF9500]/[0.08] px-3 py-2 text-[11.5px] text-amber-950 dark:text-amber-100 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#FF9500]" />
            <p className="leading-snug">
              {onbLocale === "en-US"
                ? "Local-First Privacy: Data starts inside this browser's IndexedDB (zero signup). Export JSON backups regularly; never store passwords or confidential employer secrets."
                : "Bảo mật Local-First: Dữ liệu lưu cục bộ trên trình duyệt này (IndexedDB). Hãy sao lưu JSON định kỳ và không lưu mật khẩu hay dữ liệu mật công ty (BR-014)."}
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
