"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
} from "lucide-react";
import { toast } from "sonner";
import type { PersonaKey } from "@/domain/entities/types";
import { cn } from "@/lib/utils";
import {
  useApprovals,
  useHasDemoRecords,
  useInboxItems,
  useWorkspaceBootstrap,
} from "@/hooks/usePersonalOS";
import { useTheme } from "@/components/layout/ThemeProvider";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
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

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { ready, profile } = useWorkspaceBootstrap();
  const hasDemo = useHasDemoRecords();
  const approvals = useApprovals();
  const inboxItems = useInboxItems();
  const { resolvedTheme, setTheme } = useTheme();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [globalCreateOpen, setGlobalCreateOpen] = useState(false);
  const [clock, setClock] = useState<{ weekday: string; dateStr: string; timeStr: string } | null>(null);
  const [busyWorkspace, setBusyWorkspace] = useState(false);

  // Onboarding customization state
  const [onbLocale, setOnbLocale] = useState<"vi-VN" | "en-US">("vi-VN");
  const [onbCurrency, setOnbCurrency] = useState<"VND" | "USD">("VND");
  const [onbName, setOnbName] = useState("");
  const [onbPersona, setOnbPersona] = useState<PersonaKey>("SOLO_FOUNDER");

  const isLandingPage =
    pathname === "/" || pathname === "/privacy" || pathname === "/terms";
  const locale = resolveAppLocale(profile?.locale);
  const pendingApprovalCount = approvals.filter((a) => a.status === "PENDING").length;
  const unprocessedInboxCount = inboxItems.filter((i) => i.status === "UNPROCESSED").length;
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const timeFormat = profile?.preferences.time_format ?? "24h";
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const rawLocale = profile?.locale ?? "vi-VN";

  useEffect(() => {
    if (isLandingPage) return;
    const update = () =>
      setClock(formatLiveClock(new Date(), timezone, timeFormat, rawLocale, dateFormat));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [isLandingPage, timezone, timeFormat, rawLocale, dateFormat]);

  // macOS Spotlight (⌘K) + Jira shortcuts ("c" to Create Issue, "/" to Search)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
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

      if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        setGlobalCreateOpen(true);
      } else if (e.key === "/") {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
  let currentBreadcrumb = { section: "COMMAND", label: "Tổng quan" };
  for (const g of navGroups) {
    const hit = g.items.find(
      (i) => pathname === i.href || (i.href !== "/dashboard" && pathname.startsWith(i.href)),
    );
    if (hit) {
      currentBreadcrumb = { section: g.section, label: hit.label };
      break;
    }
  }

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
      toast.success(`Đã xóa ${removedCount} bản ghi DEMO. Dữ liệu thật của bạn được giữ nguyên.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể xóa dữ liệu DEMO.");
    }
  };

  const handleAcknowledgeNotice = async () => {
    await SettingsRepository.updateProfile({
      preferences: { local_storage_notice_acknowledged: true },
    });
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* macOS Tahoe Traffic Lights + App Identity */}
      <div className="px-4 pt-3.5 pb-3 border-b border-slate-900/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-3 w-3 rounded-full bg-[#FF5F57] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
            <span className="h-3 w-3 rounded-full bg-[#FEBC2E] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
            <span className="h-3 w-3 rounded-full bg-[#28C840] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
          </div>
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

        <Link
          href="/"
          className="flex items-center gap-2.5 group"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="flex h-8.5 w-8.5 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-xs font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_12px_rgba(0,122,255,0.35)]">
            OS
          </div>
          <div className="leading-tight">
            <p className="text-[14px] font-semibold tracking-[-0.015em] text-slate-900 dark:text-slate-50">
              LifeOS Command
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              v4.3 • Global Edition
            </p>
          </div>
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4" aria-label="Điều hướng chính">
        {navGroups.map((group) => (
          <div key={group.section}>
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500/80 dark:text-slate-400/70">
              {group.section}
            </p>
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
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[13px] font-medium transition-all duration-150",
                        isActive
                          ? "bg-[#007AFF] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_3px_10px_rgba(0,122,255,0.3)] dark:bg-[#0A84FF]"
                          : "text-slate-700 hover:bg-slate-900/[0.06] dark:text-slate-200 dark:hover:bg-white/[0.08]",
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isActive ? "text-white" : "text-[#007AFF] dark:text-[#409CFF]",
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badgeCount && item.badgeCount > 0 ? (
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
        </div>
      </div>
    </div>
  );

  if (isLandingPage) {
    return <>{children}</>;
  }

  const showOnboarding = ready && profile && !profile.preferences.onboarding_completed;

  return (
    <div className="flex min-h-screen text-slate-900 dark:text-slate-100">
      {/* macOS Tahoe Floating Liquid Glass Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col p-3 pr-0 sticky top-0 h-screen">
        <div className="tahoe-sidebar h-full rounded-[24px] overflow-hidden">
          {renderSidebarContent()}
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
            {renderSidebarContent()}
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
              <div className="hidden xl:flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mr-1">
                <span className="font-medium">{currentBreadcrumb.section}</span>
                <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {currentBreadcrumb.label}
                </span>
              </div>

              {/* macOS Spotlight Search Pill */}
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="tahoe-input flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-slate-500 hover:border-[#007AFF]/50 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 transition-all cursor-pointer"
                aria-label="Mở bảng lệnh nhanh"
              >
                <Search className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#409CFF]" />
                <span className="hidden sm:inline">
                  {tr(locale, "Spotlight tìm nhanh, ghi Inbox...", "Spotlight search, capture Inbox...")}
                </span>
                <kbd className="hidden md:inline rounded-full bg-slate-900/[0.06] px-1.5 py-0.5 text-[10px] font-mono dark:bg-white/[0.1]">
                  ⌘K
                </kbd>
              </button>

              {/* Jira Signature Global + Create Button */}
              <Button
                size="sm"
                onClick={() => setGlobalCreateOpen(true)}
                title={tr(locale, "Tạo công việc mới từ bất kỳ đâu (phím tắt C)", "Create task from anywhere (shortcut C)")}
                aria-label="Tạo nhanh công việc toàn cục"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tr(locale, "Tạo", "Create")}</span>
                <kbd className="hidden md:inline rounded-full bg-white/20 px-1.5 text-[10px] font-mono">
                  C
                </kbd>
              </Button>

              {hasDemo && (
                <div className="hidden md:flex items-center gap-1.5 ml-1">
                  <DemoBadge />
                  <button
                    type="button"
                    onClick={handleClearDemo}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 hover:underline dark:text-amber-300 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    {tr(locale, "Xóa DEMO", "Clear DEMO")}
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {clock && (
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
              )}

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

        <main className="flex-1 px-3 py-4 lg:px-5 lg:py-5 space-y-4 max-w-[1480px] w-full mx-auto">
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

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <TaskFormModal open={globalCreateOpen} onClose={() => setGlobalCreateOpen(false)} />

      {/* First-run Commercial Persona & Locale Onboarding */}
      <Modal
        open={Boolean(showOnboarding)}
        onClose={() => {}}
        title={onbLocale === "en-US" ? "Welcome to LifeOS Command v4.3" : "Chào mừng đến với LifeOS Command v4.3"}
        description={
          onbLocale === "en-US"
            ? "Local-First Personal & Founder Command Center • Choose your language, currency & starter profile"
            : "Trung tâm điều hành cá nhân & Solo Founder • Chọn ngôn ngữ, tiền tệ & hồ sơ mẫu"
        }
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-slate-900/[0.08] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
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
            <Label>{onbLocale === "en-US" ? "Choose Your Operating Persona" : "Chọn mô hình mẫu phù hợp với bạn"}</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    key: "SOLO_FOUNDER" as const,
                    viTitle: "Solo Founder / Kinh doanh",
                    enTitle: "Solo Founder / Builder",
                    viDesc: "Dự án SaaS, doanh thu/chi phí, phê duyệt phát hành.",
                    enDesc: "Product launches, MRR targets, and release approvals.",
                  },
                  {
                    key: "TECH_PRO" as const,
                    viTitle: "Chuyên gia / Dân Tech",
                    enTitle: "Tech & Knowledge Pro",
                    viDesc: "Lộ trình kỹ năng, dự án phụ, kho tri thức & tài chính.",
                    enDesc: "Skill roadmaps, side apps, notes & cash flow.",
                  },
                  {
                    key: "LIFE_RESET" as const,
                    viTitle: "Tài chính & Kỷ luật sống",
                    enTitle: "Life & Finance Reset",
                    viDesc: "Quỹ khẩn cấp 6 tháng, trả góp, gym & giấc ngủ.",
                    enDesc: "Emergency fund, debt payoff, budgets & daily habits.",
                  },
                ]
              ).map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setOnbPersona(p.key)}
                  className={cn(
                    "rounded-2xl border p-3 text-left transition-all cursor-pointer",
                    onbPersona === p.key
                      ? "border-[#007AFF] bg-[#007AFF]/[0.09] ring-2 ring-[#007AFF]/20"
                      : "border-slate-900/10 bg-white/50 hover:border-[#007AFF]/40 dark:border-white/10 dark:bg-white/[0.03]",
                  )}
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {onbLocale === "en-US" ? p.enTitle : p.viTitle}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {onbLocale === "en-US" ? p.enDesc : p.viDesc}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#FF9500]/30 bg-[#FF9500]/[0.09] p-3 text-xs text-amber-950 dark:text-amber-100 space-y-1">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#FF9500]" />
              <span>
                {onbLocale === "en-US"
                  ? "Local-First Privacy Notice"
                  : "Thông báo bảo mật & lưu trữ trình duyệt (Local-First)"}
              </span>
            </div>
            <p className="leading-relaxed">
              {onbLocale === "en-US"
                ? "Your workspace starts 100% locally inside this browser (IndexedDB) with zero signup required. Export JSON backups regularly and never store passwords or employer secrets."
                : "Dữ liệu lưu cục bộ trên trình duyệt này (IndexedDB) — dùng thử miễn phí không cần đăng ký. Hãy sao lưu JSON định kỳ và không lưu mật khẩu hay dữ liệu mật công ty (BR-014)."}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col justify-between rounded-2xl border border-[#007AFF]/25 bg-[#007AFF]/[0.07] p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#007AFF]" />
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {onbLocale === "en-US" ? "Try Persona DEMO Data" : "Khởi tạo kèm dữ liệu mẫu (DEMO)"}
                  </h4>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {onbLocale === "en-US"
                    ? "Loads sample tasks, multi-currency accounts, projects, and reviews tagged DEMO (removable anytime)."
                    : "Nạp công việc mẫu, dự án, tài chính và kho tri thức theo hồ sơ bạn chọn. Mọi bản ghi mẫu gắn nhãn DEMO."}
                </p>
              </div>
              <Button className="mt-4 w-full" onClick={handleInitDemo} disabled={busyWorkspace}>
                {onbLocale === "en-US" ? "Try with DEMO Data" : "Dùng thử với dữ liệu DEMO"}
              </Button>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-900/10 bg-white/60 p-4 dark:border-white/10 dark:bg-white/[0.04]">
              <div>
                <div className="flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {onbLocale === "en-US" ? "Start Blank Workspace" : "Bắt đầu không gian trống"}
                  </h4>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {onbLocale === "en-US"
                    ? "Clean slate with default categories & AI handoff registry ready for real data or JSON restore."
                    : "Bắt đầu sạch hoàn toàn với danh mục cơ bản để nhập dữ liệu thật hoặc khôi phục từ JSON."}
                </p>
              </div>
              <Button variant="outline" className="mt-4 w-full" onClick={handleInitEmpty} disabled={busyWorkspace}>
                {onbLocale === "en-US" ? "Start Blank Workspace" : "Bắt đầu không gian trống"}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
