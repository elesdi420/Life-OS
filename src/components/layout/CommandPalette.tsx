"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  CheckSquare,
  Inbox,
  LayoutDashboard,
  Grid2x2,
  Kanban,
  Target,
  Wallet,
  FileBarChart,
  ShieldCheck,
  Bot,
  Settings,
  Activity,
  Database,
  Plus,
  Calendar,
  FolderKanban,
  Library,
  FileSpreadsheet,
  Sparkles,
  PanelLeft,
  Sun,
  Moon,
  Globe,
  Keyboard,
  CornerDownLeft,
  ArrowUp,
  ArrowDown,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { useTasks, useUserProfile } from "@/hooks/usePersonalOS";
import { InboxRepository, SettingsRepository, TaskRepository } from "@/lib/repositories";
import { resolveAppLocale, tr } from "@/lib/i18n";
import { useTheme } from "@/components/layout/ThemeProvider";

interface PaletteEntry {
  id: string;
  section: "capture" | "actions" | "tasks" | "pages";
  label: string;
  subtitle?: string;
  badge?: string;
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void | Promise<void>;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenNewTask?: () => void;
  onOpenQuickInbox?: () => void;
  onInspectTask?: (taskId: string) => void;
  onToggleSidebar?: () => void;
  onOpenShortcuts?: () => void;
  onOpenInstallPwa?: () => void;
}

export function CommandPalette(props: CommandPaletteProps) {
  const tasks = useTasks();
  if (!props.open) return null;
  return <CommandPaletteDialog {...props} tasks={tasks} />;
}

function CommandPaletteDialog({
  onClose,
  onOpenNewTask,
  onOpenQuickInbox,
  onInspectTask,
  onToggleSidebar,
  onOpenShortcuts,
  onOpenInstallPwa,
  tasks,
}: CommandPaletteProps & { tasks: ReturnType<typeof useTasks> }) {
  const router = useRouter();
  const profile = useUserProfile();
  const { resolvedTheme, setTheme } = useTheme();
  const locale = useMemo(() => resolveAppLocale(profile?.locale), [profile?.locale]);
  const t = (vi: string, en: string) => tr(locale, vi, en);

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, []);

  const trimmed = query.trim();
  const q = trimmed.toLowerCase();

  const entries = useMemo<PaletteEntry[]>(() => {
    const list: PaletteEntry[] = [];

    // 1. Instant Capture when user types freeform text
    if (trimmed.length >= 2) {
      list.push({
        id: "capture-inbox",
        section: "capture",
        label: tr(locale, `Ghi nhanh vào Inbox: "${trimmed}"`, `Capture to Inbox: "${trimmed}"`),
        subtitle: tr(locale, "Lưu ngay vào Universal Inbox không rời trang", "Save to Universal Inbox without leaving this page"),
        shortcut: "↵",
        icon: Inbox,
        onSelect: async () => {
          await InboxRepository.create({
            title: trimmed,
            source_type: "MANUAL",
            source_reference: "Spotlight",
          });
          toast.success(tr(locale, `Đã ghi nhanh vào Inbox: "${trimmed}"`, `Captured to Inbox: "${trimmed}"`));
          onClose();
        },
      });
      list.push({
        id: "capture-task",
        section: "capture",
        label: tr(locale, `Tạo nhanh công việc: "${trimmed}"`, `Quick-create Task: "${trimmed}"`),
        subtitle: tr(locale, "Tạo thẳng vào Sổ Công việc với phân hệ mặc định", "Create directly in Master Task Registry"),
        icon: Plus,
        onSelect: async () => {
          const created = await TaskRepository.create({
            title: trimmed,
            module: profile?.preferences.default_task_module ?? "COMMAND",
            priority: profile?.preferences.default_task_priority ?? "P2",
          });
          toast.success(
            tr(locale, `Đã tạo nhanh ${created.display_id}: ${created.title}`, `Created ${created.display_id}: ${created.title}`),
          );
          onClose();
        },
      });
    }

    // 2. Quick Actions (Productivity first)
    const quickActions: Array<PaletteEntry & { keywords: string }> = [
      {
        id: "action-new-task",
        section: "actions",
        label: tr(locale, "Tạo công việc mới", "Create New Task"),
        subtitle: tr(locale, "Mở biểu mẫu tạo việc đầy đủ", "Open full task creation form"),
        shortcut: "C",
        icon: Plus,
        keywords: "new task create tao cong viec viec moi issue",
        onSelect: () => {
          onClose();
          if (onOpenNewTask) onOpenNewTask();
          else router.push("/tasks");
        },
      },
      {
        id: "action-quick-inbox",
        section: "actions",
        label: tr(locale, "Ghi nhanh vào Universal Inbox", "Quick Capture to Inbox"),
        subtitle: tr(locale, "Chụp ý tưởng, ghi chú ngay tức thì", "Capture a thought or note immediately"),
        shortcut: "I",
        icon: Inbox,
        keywords: "quick capture inbox note ghi nhanh y tuong hop thu",
        onSelect: () => {
          onClose();
          if (onOpenQuickInbox) onOpenQuickInbox();
          else router.push("/inbox");
        },
      },
      {
        id: "action-record-tx",
        section: "actions",
        label: tr(locale, "Ghi giao dịch Thu / Chi / Chuyển khoản", "Record Income / Expense / Transfer"),
        subtitle: tr(locale, "Mở ngay form giao dịch Tài chính", "Jump straight to Finance transaction modal"),
        icon: Wallet,
        keywords: "finance expense income transaction thu chi giao dich tien",
        onSelect: () => {
          onClose();
          router.push("/finance?action=tx");
        },
      },
      {
        id: "action-csv-import",
        section: "actions",
        label: tr(locale, "Nhập sao kê ngân hàng CSV", "Import Bank CSV Statement"),
        subtitle: tr(locale, "Wise, Stripe, Polar, Vietcombank, Techcombank...", "Wise, Stripe, Polar, local bank CSV"),
        icon: FileSpreadsheet,
        keywords: "csv statement bank import sao ke ngan hang",
        onSelect: () => {
          onClose();
          router.push("/finance?action=csv");
        },
      },
      {
        id: "action-ai-bridge",
        section: "actions",
        label: tr(locale, "Cầu nối AI — Briefing Prompt & Dán Output", "Smart AI Bridge — Briefing & Output Importer"),
        subtitle: tr(locale, "Dùng ngay với ChatGPT / Claude / Gemini / Codex", "Copy context prompt or paste AI output"),
        icon: Sparkles,
        keywords: "ai prompt chatgpt claude gemini codex bridge output",
        onSelect: () => {
          onClose();
          router.push("/agents");
        },
      },
      {
        id: "action-toggle-sidebar",
        section: "actions",
        label: tr(locale, "Thu gọn / Mở rộng thanh bên", "Toggle Sidebar Rail"),
        subtitle: tr(locale, "Mở rộng không gian cho Bảng Kanban, Ma trận & Sổ việc", "Expand horizontal space for Kanban, Matrix & Tables"),
        shortcut: "[",
        icon: PanelLeft,
        keywords: "sidebar collapse expand rail width thanh ben thu gon",
        onSelect: () => {
          onToggleSidebar?.();
          onClose();
        },
      },
      {
        id: "action-toggle-theme",
        section: "actions",
        label: tr(
          locale,
          resolvedTheme === "dark" ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối",
          resolvedTheme === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme",
        ),
        icon: resolvedTheme === "dark" ? Sun : Moon,
        keywords: "theme dark light sang toi giao dien",
        onSelect: () => {
          void setTheme(resolvedTheme === "dark" ? "light" : "dark");
          onClose();
        },
      },
      {
        id: "action-toggle-lang",
        section: "actions",
        label: tr(locale, "Chuyển ngôn ngữ sang English (EN)", "Switch language to Tiếng Việt (VI)"),
        icon: Globe,
        keywords: "language locale english vietnamese ngon ngu en vi",
        onSelect: async () => {
          const nextLoc = locale === "en" ? "vi-VN" : "en-US";
          await SettingsRepository.updateProfile({ locale: nextLoc });
          toast.success(nextLoc === "en-US" ? "Switched UI to English" : "Đã chuyển sang Tiếng Việt");
          onClose();
        },
      },
      {
        id: "action-shortcuts",
        section: "actions",
        label: tr(locale, "Xem bảng phím tắt năng suất", "View Productivity Keyboard Shortcuts"),
        shortcut: "?",
        icon: Keyboard,
        keywords: "keyboard shortcuts hotkeys help phim tat huong dan",
        onSelect: () => {
          onClose();
          onOpenShortcuts?.();
        },
      },
      {
        id: "action-install-pwa",
        section: "actions",
        label: tr(locale, "Cài đặt App cho macOS & iPhone (PWA — $0)", "Install App on macOS & iPhone (PWA — Free)"),
        subtitle: tr(locale, "Chạy độc lập trên Dock / Màn hình chính & hỗ trợ Offline", "Standalone Dock / Home Screen app with offline shell"),
        icon: Download,
        keywords: "install pwa app mac macos ios iphone dock offline cai dat",
        onSelect: () => {
          onClose();
          onOpenInstallPwa?.();
        },
      },
    ];

    for (const action of quickActions) {
      if (!q || action.label.toLowerCase().includes(q) || action.keywords.includes(q)) {
        list.push(action);
      }
    }

    // 3. Matching Active Tasks (open directly in JiraIssueDrawer when available!)
    if (q) {
      const matchedTasks = tasks
        .filter(
          (task) =>
            task.archived_at === null &&
            (`${task.display_id} ${task.title} ${task.next_action ?? ""}`
              .toLowerCase()
              .includes(q)),
        )
        .slice(0, 6);
      for (const task of matchedTasks) {
        list.push({
          id: `task-${task.id}`,
          section: "tasks",
          label: task.title,
          subtitle: task.next_action ?? undefined,
          badge: task.display_id,
          shortcut: task.priority,
          icon: CheckSquare,
          onSelect: () => {
            onClose();
            if (onInspectTask) onInspectTask(task.id);
            else router.push(`/tasks?q=${encodeURIComponent(task.display_id)}`);
          },
        });
      }
    }

    // 4. Navigation Pages (with G + key chords)
    const navItems: Array<{
      label: string;
      href: string;
      icon: React.ComponentType<{ className?: string }>;
      shortcut?: string;
      keywords: string;
    }> = [
      { label: tr(locale, "Command Center — Tổng quan", "Command Center — Overview"), href: "/dashboard", icon: LayoutDashboard, shortcut: "G D", keywords: "dashboard overview tong quan home" },
      { label: tr(locale, "Trọng tâm hôm nay (Top 3)", "Daily Focus (Top 3)"), href: "/focus", icon: Target, shortcut: "G F", keywords: "focus daily trong tam top 3" },
      { label: tr(locale, "Universal Inbox — Hộp thư đến", "Universal Inbox"), href: "/inbox", icon: Inbox, shortcut: "G I", keywords: "inbox hop thu den capture" },
      { label: tr(locale, "Sổ Công việc — Master Task Registry", "Master Task Registry"), href: "/tasks", icon: CheckSquare, shortcut: "G T", keywords: "tasks backlog issues cong viec" },
      { label: tr(locale, "Ma trận Eisenhower (Q1–Q4)", "Eisenhower Matrix (Q1–Q4)"), href: "/matrix", icon: Grid2x2, shortcut: "G M", keywords: "matrix eisenhower q1 q2 q3 q4" },
      { label: tr(locale, "Bảng Kanban", "Kanban Board"), href: "/kanban", icon: Kanban, shortcut: "G K", keywords: "kanban board swimlane wip" },
      { label: tr(locale, "Lịch Điều hành", "Operations Calendar"), href: "/calendar", icon: Calendar, shortcut: "G C", keywords: "calendar lich schedule deadline" },
      { label: tr(locale, "Tài chính — Finance Tracker", "Finance Tracker"), href: "/finance", icon: Wallet, shortcut: "G W", keywords: "finance money budget debt tai chinh tien" },
      { label: tr(locale, "Không gian Dự án", "Projects Hub"), href: "/projects", icon: FolderKanban, shortcut: "G P", keywords: "projects hub du an goldcar" },
      { label: tr(locale, "Vận hành AI & Cầu nối Prompt", "AI Operations & Smart Bridge"), href: "/agents", icon: Bot, shortcut: "G A", keywords: "ai agents chatgpt codex dot" },
      { label: tr(locale, "Trung tâm Phê duyệt", "Approval Center"), href: "/approvals", icon: ShieldCheck, shortcut: "G V", keywords: "approvals phe duyet gate" },
      { label: tr(locale, "Báo cáo & Weekly Review", "Weekly Review & Reports"), href: "/reviews", icon: FileBarChart, shortcut: "G R", keywords: "review weekly report bao cao tuan" },
      { label: tr(locale, "Kho Tri thức", "Knowledge Base"), href: "/knowledge", icon: Library, keywords: "knowledge wiki notes tri thuc" },
      { label: tr(locale, "Nhật ký Hoạt động", "Activity Log"), href: "/activity", icon: Activity, keywords: "activity audit log nhat ky" },
      { label: tr(locale, "Quản lý Dữ liệu & Đồng bộ /sync", "Data Management & /sync"), href: "/data", icon: Database, keywords: "data backup export import sync json" },
      { label: tr(locale, "Cài đặt hệ thống", "System Settings"), href: "/settings", icon: Settings, shortcut: "G S", keywords: "settings preferences cai dat" },
    ];

    for (const item of navItems) {
      if (!q || item.label.toLowerCase().includes(q) || item.keywords.includes(q)) {
        list.push({
          id: `page-${item.href}`,
          section: "pages",
          label: item.label,
          shortcut: item.shortcut,
          icon: item.icon,
          onSelect: () => {
            onClose();
            router.push(item.href);
          },
        });
      }
    }

    return list;
  }, [
    trimmed,
    q,
    locale,
    tasks,
    profile?.preferences.default_task_module,
    profile?.preferences.default_task_priority,
    resolvedTheme,
    setTheme,
    onClose,
    onOpenNewTask,
    onOpenQuickInbox,
    onInspectTask,
    onToggleSidebar,
    onOpenShortcuts,
    onOpenInstallPwa,
    router,
  ]);

  const safeActiveIndex = entries.length === 0 ? 0 : Math.min(activeIndex, entries.length - 1);

  useEffect(() => {
    const node = itemRefs.current[safeActiveIndex];
    if (node) {
      node.scrollIntoView({ block: "nearest" });
    }
  }, [safeActiveIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (entries.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % entries.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + entries.length) % entries.length);
      } else if (e.key === "Home") {
        e.preventDefault();
        setActiveIndex(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setActiveIndex(entries.length - 1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const selected = entries[safeActiveIndex];
        if (selected) {
          void selected.onSelect();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [entries, safeActiveIndex, onClose]);

  const sections: Array<{ key: PaletteEntry["section"]; title: string }> = [
    { key: "capture", title: t("Thu thập & Tạo nhanh", "Instant Capture") },
    { key: "actions", title: t("Hành động nhanh", "Quick Actions") },
    { key: "tasks", title: t("Công việc khớp (mở chi tiết ngay)", "Matching Tasks (Open Inspector)") },
    { key: "pages", title: t("Điều hướng nhanh", "Jump to View") },
  ];

  let runningIdx = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/35 backdrop-blur-md p-4 pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label={t("Bảng lệnh nhanh Spotlight", "Spotlight Command Palette")}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="tahoe-glass-strong w-full max-w-xl overflow-hidden rounded-[24px]">
        <div className="flex items-center gap-2.5 border-b border-slate-900/[0.08] px-4 py-3.5 dark:border-white/[0.1]">
          <Search className="h-4.5 w-4.5 text-[#007AFF] dark:text-[#409CFF] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder={t(
              "Gõ để chạy lệnh, tìm công việc hoặc ghi nhanh vào Inbox...",
              "Type to run an action, jump to a task, or capture to Inbox...",
            )}
            className="w-full bg-transparent text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-50"
            role="combobox"
            aria-expanded={true}
            aria-controls="spotlight-results"
            aria-activedescendant={entries[safeActiveIndex]?.id}
          />
          <kbd className="rounded-full bg-slate-900/[0.06] px-2 py-0.5 text-[10px] font-mono text-slate-500 dark:bg-white/[0.1] dark:text-slate-300 shrink-0">
            ESC
          </kbd>
        </div>

        <div id="spotlight-results" role="listbox" className="max-h-[58vh] overflow-y-auto p-2 space-y-2.5">
          {entries.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              {t("Không tìm thấy kết quả phù hợp.", "No matching commands or tasks.")}
            </div>
          ) : (
            sections.map((sec) => {
              const group = entries.filter((e) => e.section === sec.key);
              if (group.length === 0) return null;
              return (
                <div key={sec.key}>
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {sec.title}
                  </p>
                  <div className="space-y-0.5">
                    {group.map((entry) => {
                      const currentIdx = runningIdx++;
                      const isActive = currentIdx === safeActiveIndex;
                      const Icon = entry.icon;
                      return (
                        <button
                          key={entry.id}
                          id={entry.id}
                          ref={(el) => {
                            itemRefs.current[currentIdx] = el;
                          }}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActiveIndex(currentIdx)}
                          onClick={() => void entry.onSelect()}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                            isActive
                              ? "bg-[#007AFF] text-white shadow-[0_2px_10px_rgba(0,122,255,0.28)]"
                              : "text-slate-800 hover:bg-slate-900/[0.05] dark:text-slate-100 dark:hover:bg-white/[0.08]"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                isActive ? "text-white" : "text-[#007AFF] dark:text-[#409CFF]"
                              }`}
                            />
                            <span className="min-w-0">
                              <span className="flex items-center gap-2">
                                {entry.badge && (
                                  <span
                                    className={`font-mono text-[10.5px] font-semibold px-1.5 py-0.2 rounded ${
                                      isActive
                                        ? "bg-white/20 text-white"
                                        : "bg-slate-900/[0.06] text-slate-600 dark:bg-white/[0.1] dark:text-slate-300"
                                    }`}
                                  >
                                    {entry.badge}
                                  </span>
                                )}
                                <span className="truncate font-medium">{entry.label}</span>
                              </span>
                              {entry.subtitle && (
                                <span
                                  className={`block truncate text-[11px] ${
                                    isActive ? "text-white/80" : "text-slate-500 dark:text-slate-400"
                                  }`}
                                >
                                  {entry.subtitle}
                                </span>
                              )}
                            </span>
                          </span>
                          {entry.shortcut && (
                            <kbd
                              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-mono ${
                                isActive
                                  ? "bg-white/20 text-white"
                                  : "bg-slate-900/[0.06] text-slate-500 dark:bg-white/[0.1] dark:text-slate-300"
                              }`}
                            >
                              {entry.shortcut}
                            </kbd>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Keyboard navigation footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.07] bg-slate-900/[0.025] px-4 py-2 text-[11px] text-slate-500 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="inline-flex items-center rounded bg-slate-900/[0.07] px-1 py-0.5 dark:bg-white/[0.1]">
                <ArrowUp className="h-2.5 w-2.5" />
              </kbd>
              <kbd className="inline-flex items-center rounded bg-slate-900/[0.07] px-1 py-0.5 dark:bg-white/[0.1]">
                <ArrowDown className="h-2.5 w-2.5" />
              </kbd>
              <span>{t("Di chuyển", "Move")}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="inline-flex items-center rounded bg-slate-900/[0.07] px-1 py-0.5 dark:bg-white/[0.1]">
                <CornerDownLeft className="h-2.5 w-2.5" />
              </kbd>
              <span>{t("Thực hiện", "Execute")}</span>
            </span>
          </div>
          <span>{t("Nhấn ? để xem toàn bộ phím tắt", "Press ? for all shortcuts")}</span>
        </div>
      </div>
    </div>
  );
}
