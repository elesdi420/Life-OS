"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Inbox,
  Play,
  Plus,
  ShieldCheck,
  Target,
  Wallet,
  Activity,
  CheckSquare,
} from "lucide-react";
import { toast } from "sonner";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  useApprovals,
  useAuditLogs,
  useDailyFocus,
  useFinanceData,
  useTasks,
  useUserProfile,
} from "@/hooks/usePersonalOS";
import {
  calculateTaskMetrics,
  getModuleLabel,
  isTaskOpen,
  MODULE_META,
  QUADRANT_META,
} from "@/domain/rules/taskRules";
import { InboxRepository, TaskRepository } from "@/lib/repositories";
import { calculateFinanceSummary } from "@/domain/rules/financeRules";
import { resolveAppLocale, tr } from "@/lib/i18n";
import {
  DEFAULT_TIMEZONE,
  formatDateDisplay,
  formatDateTimeDisplay,
  getDateKeyInTimezone,
  getMonthRange,
} from "@/lib/dates";
import { formatVnd } from "@/lib/currency";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DemoBadge,
  EmptyState,
  Input,
} from "@/components/ui/primitives";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import {
  IssueKeyBadge,
  JiraIssueDrawer,
  PriorityIcon,
} from "@/components/tasks/JiraIssueDrawer";

const QUADRANT_CHART_COLORS = ["#FF3B30", "#34C759", "#FF9500", "#8E8E93"];

export default function DashboardPage() {
  const profile = useUserProfile();
  const tasks = useTasks();
  const approvals = useApprovals();
  const auditLogs = useAuditLogs(8);
  const { accounts, categories, transactions, budgets, debts } = useFinanceData();

  const [createOpen, setCreateOpen] = useState(false);
  const [inspectTaskId, setInspectTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<ReturnType<typeof useTasks>[number] | null>(null);
  const [quickMode, setQuickMode] = useState<"inbox" | "task">("inbox");
  const [quickText, setQuickText] = useState("");
  const [quickBusy, setQuickBusy] = useState(false);

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const profileCurrency = profile?.currency ?? "VND";
  const locale = useMemo(() => resolveAppLocale(profile?.locale), [profile?.locale]);
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);
  const { monthStart, monthEnd } = useMemo(
    () => getMonthRange(new Date(), timezone),
    [timezone],
  );

  const focusEntries = useDailyFocus(todayKey);

  const taskMetrics = useMemo(
    () => calculateTaskMetrics(tasks, todayKey, timezone),
    [tasks, todayKey, timezone],
  );

  const activeAccountCurrencies = useMemo(
    () =>
      Array.from(
        new Set(
          accounts
            .filter((a) => a.archived_at === null)
            .map((a) => (a.currency || "VND").toUpperCase()),
        ),
      ),
    [accounts],
  );
  const displayCurrency = activeAccountCurrencies.includes(profileCurrency.toUpperCase())
    ? profileCurrency.toUpperCase()
    : (activeAccountCurrencies[0] ?? profileCurrency.toUpperCase());

  const financeSummary = useMemo(
    () =>
      calculateFinanceSummary({
        accounts,
        transactions,
        budgets,
        categories,
        debts,
        periodStart: monthStart,
        periodEnd: monthEnd,
        currency: displayCurrency,
      }),
    [accounts, transactions, budgets, categories, debts, monthStart, monthEnd, displayCurrency],
  );

  const pendingApprovals = useMemo(
    () => approvals.filter((a) => a.status === "PENDING"),
    [approvals],
  );

  const focusTasks = useMemo(
    () =>
      focusEntries
        .map((entry) => ({
          entry,
          task: tasks.find((t) => t.id === entry.task_id && t.archived_at === null),
        }))
        .filter((x): x is { entry: (typeof focusEntries)[number]; task: NonNullable<typeof x.task> } => Boolean(x.task)),
    [focusEntries, tasks],
  );

  const upcomingDeadlines = useMemo(
    () =>
      tasks
        .filter((t) => isTaskOpen(t) && t.due_at !== null)
        .sort((a, b) => (a.due_at ?? "").localeCompare(b.due_at ?? ""))
        .slice(0, 6),
    [tasks],
  );

  const chartData = useMemo(
    () => [
      { name: locale === "en" ? "Q1 (Do)" : "Q1 (Làm ngay)", code: "Q1", count: taskMetrics.quadrants.Q1.count, minutes: taskMetrics.quadrants.Q1.minutes },
      { name: locale === "en" ? "Q2 (Schedule)" : "Q2 (Lên lịch)", code: "Q2", count: taskMetrics.quadrants.Q2.count, minutes: taskMetrics.quadrants.Q2.minutes },
      { name: locale === "en" ? "Q3 (Delegate)" : "Q3 (Ủy quyền)", code: "Q3", count: taskMetrics.quadrants.Q3.count, minutes: taskMetrics.quadrants.Q3.minutes },
      { name: locale === "en" ? "Q4 (Eliminate)" : "Q4 (Loại bỏ)", code: "Q4", count: taskMetrics.quadrants.Q4.count, minutes: taskMetrics.quadrants.Q4.minutes },
    ],
    [taskMetrics.quadrants, locale],
  );

  const handleQuickCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickText.trim();
    if (clean.length < 2 || quickBusy) return;
    setQuickBusy(true);
    try {
      if (quickMode === "inbox") {
        await InboxRepository.create({
          title: clean,
          source_type: "MANUAL",
          source_reference: "Command Center",
          is_demo: false,
        });
        toast.success(t(`Đã ghi vào Inbox: "${clean}"`, `Captured to Inbox: "${clean}"`));
      } else {
        const created = await TaskRepository.create({
          title: clean,
          module: profile?.preferences.default_task_module ?? "COMMAND",
          priority: profile?.preferences.default_task_priority ?? "P2",
        });
        toast.success(t(`Đã tạo nhanh ${created.display_id}: ${created.title}`, `Quick-created ${created.display_id}: ${created.title}`));
      }
      setQuickText("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể ghi nhanh.", "Quick capture failed."));
    } finally {
      setQuickBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {tr(locale, "Trung tâm Điều hành — Command Center", "Command Center")}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {tr(locale, "Xin chào", "Welcome")} {profile?.display_name ?? tr(locale, "Chủ không gian", "Workspace Owner")} • {formatDateDisplay(todayKey, { timezone, dateFormat, locale: profile?.locale })} • {tr(locale, "Mọi chỉ số được tính trực tiếp từ bản ghi thật cục bộ.", "All metrics derive strictly from live local records.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/focus">
            <Button variant="outline" size="sm">
              <Target className="h-4 w-4" />
              {tr(locale, "Trọng tâm hôm nay", "Daily Focus")}
            </Button>
          </Link>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            {tr(locale, "Tạo công việc", "New Task")}
          </Button>
        </div>
      </div>

      {/* Zero-Friction Inline Quick Capture Bar */}
      <form
        onSubmit={handleQuickCapture}
        className="tahoe-glass flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-2xl p-2"
      >
        <div className="tahoe-segmented inline-flex items-center rounded-full p-0.5 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setQuickMode("inbox")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition-all cursor-pointer ${
              quickMode === "inbox"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <Inbox className="h-3.5 w-3.5 text-[#007AFF]" />
            Inbox
          </button>
          <button
            type="button"
            onClick={() => setQuickMode("task")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition-all cursor-pointer ${
              quickMode === "task"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5 text-[#34C759]" />
            {t("Công việc", "Task")}
          </button>
        </div>

        <Input
          value={quickText}
          onChange={(e) => setQuickText(e.target.value)}
          placeholder={
            quickMode === "inbox"
              ? t(
                  "Ghi nhanh ý tưởng, việc cần nhớ vào Inbox rồi nhấn Enter...",
                  "Capture a thought, note, or follow-up to Inbox and press Enter...",
                )
              : t(
                  "Nhập tiêu đề công việc mới rồi nhấn Enter để thêm thẳng vào Sổ việc...",
                  "Type a new task title and press Enter to add straight to Task Registry...",
                )
          }
          aria-label={t("Thanh ghi nhanh Command Center", "Command Center quick capture")}
          className="h-8.5 flex-1 min-w-[200px] border-0 bg-transparent shadow-none focus:ring-0"
        />

        <Button type="submit" size="sm" disabled={quickText.trim().length < 2 || quickBusy}>
          <Plus className="h-3.5 w-3.5" />
          {quickMode === "inbox" ? t("Ghi Inbox", "Capture") : t("Thêm việc", "Add Task")}
        </Button>
      </form>

      {/* Clickable Deep-Link KPI Strip (FR-001) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
        <Link href="/tasks" className="block group">
          <Card className="h-full hover:border-[#007AFF]/45 transition-colors">
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{t("Công việc đang mở", "Open Tasks")}</span>
                <Clock className="h-4 w-4 text-indigo-500" />
              </div>
              <p className="mt-1.5 sm:mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 group-hover:text-[#007AFF] transition-colors">
                {taskMetrics.openCount}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {t("Tổng đang hoạt động:", "Total active:")} {taskMetrics.activeCount}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/tasks?quick=OVERDUE" className="block group">
          <Card
            className={`h-full hover:border-[#FF3B30]/55 transition-colors ${
              taskMetrics.overdueCount > 0 ? "border-red-300 dark:border-red-900/70" : ""
            }`}
          >
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{t("Quá hạn", "Overdue")}</span>
                <AlertCircle
                  className={`h-4 w-4 ${taskMetrics.overdueCount > 0 ? "text-red-500" : "text-slate-400"}`}
                />
              </div>
              <p
                className={`mt-1.5 sm:mt-2 text-2xl font-bold tabular-nums ${
                  taskMetrics.overdueCount > 0
                    ? "text-red-600 dark:text-red-400"
                    : "text-slate-900 dark:text-slate-100"
                }`}
              >
                {taskMetrics.overdueCount}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {t("Nhấn để lọc việc quá hạn →", "Click to filter overdue →")}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/tasks?quick=DUE_TODAY" className="block group">
          <Card className="h-full hover:border-amber-400/60 transition-colors">
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{t("Đến hạn hôm nay", "Due Today")}</span>
                <CalendarClock className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-1.5 sm:mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                {taskMetrics.dueTodayCount}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {t("Theo múi giờ", "Timezone:")} {timezone}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/approvals" className="block group">
          <Card
            className={`h-full hover:border-amber-400/60 transition-colors ${
              pendingApprovals.length > 0 ? "border-amber-300 dark:border-amber-900/70" : ""
            }`}
          >
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{t("Chờ phê duyệt", "Pending Approvals")}</span>
                <ShieldCheck className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-1.5 sm:mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {pendingApprovals.length}
              </p>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#007AFF] group-hover:underline dark:text-[#66B2FF]">
                {t("Mở Trung tâm Phê duyệt →", "Open Approval Center →")}
              </span>
            </CardContent>
          </Card>
        </Link>

        <Link href="/tasks?status=DONE" className="block group col-span-2 lg:col-span-1">
          <Card className="h-full hover:border-emerald-400/60 transition-colors">
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{t("Tỷ lệ hoàn thành", "Completion Rate")}</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="mt-1.5 sm:mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {taskMetrics.completionRate !== null
                  ? `${taskMetrics.completionRate}%`
                  : t("Chưa có dữ liệu", "No data")}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {t("Đã xong:", "Completed:")} {taskMetrics.doneCount} {t("công việc", "tasks")}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Middle Grid: Daily Focus + Finance Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>{t("Top 3 Trọng tâm hôm nay", "Top 3 Daily Focus")}</CardTitle>
              <CardDescription>
                {t(
                  "Giới hạn tối đa 3 công việc quan trọng nhất trong ngày (BR-006).",
                  "Hard cap of 3 primary priorities per day (BR-006).",
                )}
              </CardDescription>
            </div>
            <Link href="/focus">
              <Button variant="outline" size="sm">
                {t("Quản lý trọng tâm", "Manage Focus")}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {focusTasks.length === 0 ? (
              <EmptyState
                icon={<Target className="h-5 w-5" />}
                title={t("Chưa chọn trọng tâm cho hôm nay", "No Daily Focus selected yet")}
                description={t(
                  "Chọn tối đa 3 công việc cốt lõi để tập trung nguồn lực và giảm quá tải.",
                  "Pick up to 3 core tasks to lock your focus and avoid context switching.",
                )}
                action={
                  <Link href="/focus">
                    <Button size="sm">{t("Chọn trọng tâm hôm nay", "Pick Today's Focus")}</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {focusTasks.map(({ entry, task }) => (
                  <div
                    key={entry.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-900/[0.08] bg-white/60 p-3.5 backdrop-blur-md hover:border-[#007AFF]/40 transition-colors dark:border-white/[0.09] dark:bg-white/[0.04]"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#007AFF] text-xs font-bold text-white shadow-[0_2px_6px_rgba(0,122,255,0.28)]">
                        #{entry.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PriorityIcon priority={task.priority} />
                          <IssueKeyBadge displayId={task.display_id} onClick={() => setInspectTaskId(task.id)} />
                          <Badge className={MODULE_META[task.module].colorClass}>
                            {getModuleLabel(task.module, locale)}
                          </Badge>
                          {task.is_demo && <DemoBadge />}
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectTaskId(task.id)}
                          className="mt-1 text-left text-sm font-semibold text-slate-900 hover:text-[#007AFF] dark:text-slate-50 dark:hover:text-[#66B2FF] cursor-pointer"
                        >
                          {task.title}
                        </button>
                        {task.next_action && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {t("Bước tiếp theo:", "Next action:")} {task.next_action}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {task.status === "NEW" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await TaskRepository.updateStatus(task.id, "IN_PROGRESS");
                              toast.success(t(`Đã bắt đầu ${task.display_id}.`, `Started ${task.display_id}.`));
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : t("Không thể cập nhật.", "Could not update."));
                            }
                          }}
                        >
                          <Play className="h-3 w-3 text-[#007AFF]" />
                          {t("Bắt đầu", "Start")}
                        </Button>
                      )}
                      <div className="text-right text-xs text-slate-500">
                        <div className="whitespace-nowrap">
                          {t("Hạn:", "Due:")}{" "}
                          <span className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                            {formatDateDisplay(task.due_at, { timezone, dateFormat, locale: profile?.locale })}
                          </span>
                        </div>
                        {task.estimated_minutes !== null && (
                          <div className="mt-0.5 tabular-nums whitespace-nowrap">
                            {t("Ước tính:", "Est:")} {task.estimated_minutes} {t("phút", "min")}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Financial Summary Card (FR-001 & BR-007/BR-009/BR-016) */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                <Wallet className="h-4 w-4 text-emerald-600" />
                {t("Tóm tắt Tài chính tháng này", "Monthly Cash Flow")} ({displayCurrency})
              </CardTitle>
              <CardDescription>
                {t(
                  "Số liệu ghi nhận cục bộ (không tính thu dự kiến & chuyển nội bộ).",
                  "Confirmed local records only (excludes expected inflows & internal transfers).",
                )}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {!financeSummary.hasAccounts && !financeSummary.hasConfirmedTransactions ? (
              <EmptyState
                icon={<Wallet className="h-5 w-5" />}
                title={t("Chưa có dữ liệu tài chính", "No financial records yet")}
                description={t(
                  "Hệ thống không tự bịa số dư. Thêm tài khoản hoặc giao dịch đã xác nhận tại mục Tài chính.",
                  "Balances are never fabricated. Add an account or confirmed transaction in Finance Tracker.",
                )}
                action={
                  <Link href="/finance">
                    <Button size="sm" variant="outline">
                      {t("Mở Finance Tracker", "Open Finance Tracker")}
                    </Button>
                  </Link>
                }
              />
            ) : (
              <>
                {financeSummary.hasMixedCurrencies && (
                  <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    {t(
                      `Đang hiển thị riêng đơn vị ${displayCurrency} (có ${financeSummary.currenciesPresent.join(", ")}).`,
                      `Scoped strictly to ${displayCurrency} (${financeSummary.currenciesPresent.join(", ")} isolated).`,
                    )}
                  </p>
                )}
                <div className="rounded-2xl border border-slate-900/[0.06] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.04] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      {t("Số dư khả dụng (đã trừ dự phòng)", "Available Funds (excl. reserves)")}
                    </span>
                  </div>
                  <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatVnd(financeSummary.totalAvailableFunds, { currency: displayCurrency, locale: profile?.locale })}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{t("Tổng số dư ghi nhận:", "Recorded Balance:")}</span>
                    <span className="font-medium tabular-nums">
                      {formatVnd(financeSummary.totalRecordedBalance, { currency: displayCurrency, locale: profile?.locale })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{t("Quỹ dự phòng tách riêng:", "Reserved Funds:")}</span>
                    <span className="font-medium tabular-nums">
                      {formatVnd(financeSummary.totalReservedFunds, { currency: displayCurrency, locale: profile?.locale })}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                    <span className="text-slate-500">{t("Thu đã xác nhận", "Confirmed Income")}</span>
                    <p className="mt-1 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatVnd(financeSummary.totalConfirmedIncome, { currency: displayCurrency, locale: profile?.locale })}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                    <span className="text-slate-500">{t("Chi đã xác nhận", "Confirmed Expenses")}</span>
                    <p className="mt-1 font-semibold tabular-nums text-red-600 dark:text-red-400">
                      {formatVnd(financeSummary.totalConfirmedExpenses, { currency: displayCurrency, locale: profile?.locale })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                  <span className="text-slate-500">{t("Dòng tiền ròng (Confirmed)", "Net Cash Flow")}</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      financeSummary.netCashFlow >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {formatVnd(financeSummary.netCashFlow, { currency: displayCurrency, locale: profile?.locale, showSign: true })}
                  </span>
                </div>

                {financeSummary.unreconciledAccountsCount > 0 && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    {t(
                      `Lưu ý: Có ${financeSummary.unreconciledAccountsCount} tài khoản chưa đối soát nguồn ngoài.`,
                      `Note: ${financeSummary.unreconciledAccountsCount} account(s) not yet manually reconciled.`,
                    )}
                  </p>
                )}

                <Link href="/finance" className="block">
                  <Button variant="outline" size="sm" className="w-full">
                    {t("Xem chi tiết Tài chính", "Open Finance Details")}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid: Eisenhower Chart + Deadlines + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>{t("Phân bổ Ma trận Eisenhower", "Eisenhower Distribution")}</CardTitle>
              <CardDescription>
                {t(
                  "Công việc đang mở theo 4 góc phần tư (suy dẫn tự động).",
                  "Open tasks derived automatically into Q1–Q4.",
                )}
              </CardDescription>
            </div>
            <Link href="/matrix">
              <Button variant="ghost" size="sm">
                {t("Mở ma trận →", "Open Matrix →")}
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {taskMetrics.openCount === 0 ? (
              <EmptyState
                title={t("Chưa có công việc đang mở", "No open tasks")}
                description={t("Tạo công việc mới để xem biểu đồ phân bổ Q1–Q4.", "Create a task to view Q1–Q4 distribution.")}
              />
            ) : (
              <>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                      <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip
                        formatter={(val) => [
                          `${val} ${t("công việc", "tasks")}`,
                          t("Số lượng", "Count"),
                        ]}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {chartData.map((entry, index) => (
                          <Cell
                            key={entry.code}
                            fill={QUADRANT_CHART_COLORS[index % QUADRANT_CHART_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  {(["Q1", "Q2", "Q3", "Q4"] as const).map((q) => (
                    <div
                      key={q}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-slate-800"
                    >
                      <Badge className={QUADRANT_META[q].badgeClass}>{q}</Badge>
                      <span className="tabular-nums font-semibold">
                        {taskMetrics.quadrants[q].count} {t("việc", "tasks")}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>{t("Hạn chót sắp tới", "Upcoming Deadlines")}</CardTitle>
              <CardDescription>
                {t(
                  "Các công việc đang mở có hạn chót rõ ràng (BR-005).",
                  "Open tasks with explicit due dates (BR-005).",
                )}
              </CardDescription>
            </div>
            <Link href="/tasks">
              <Button variant="ghost" size="sm">
                {t("Tất cả →", "All Tasks →")}
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {upcomingDeadlines.length === 0 ? (
              <EmptyState
                title={t("Không có hạn chót nào", "No upcoming deadlines")}
                description={t(
                  "Các công việc chưa đặt hạn chót sẽ luôn giữ nguyên trạng thái chưa đặt.",
                  "Tasks without due dates remain explicitly unset.",
                )}
              />
            ) : (
              <ul className="space-y-2">
                {upcomingDeadlines.map((task) => {
                  const overdue = task.due_at !== null && task.due_at < todayKey;
                  return (
                    <li
                      key={task.id}
                      onClick={() => setInspectTaskId(task.id)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-900/[0.07] bg-white/55 px-3 py-2 text-xs hover:border-[#007AFF]/40 transition-colors cursor-pointer dark:border-white/[0.08] dark:bg-white/[0.04]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {task.title}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1">
                          <PriorityIcon priority={task.priority} className="h-3 w-3" />
                          <span className="text-[11px] text-slate-500 font-mono">
                            {task.display_id}
                          </span>
                        </div>
                      </div>
                      <Badge
                        className={
                          overdue
                            ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200 shrink-0"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 shrink-0"
                        }
                      >
                        {formatDateDisplay(task.due_at, { timezone, dateFormat, locale: profile?.locale })}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                <Activity className="h-4 w-4 text-indigo-500" />
                {t("Hoạt động gần đây", "Recent Activity")}
              </CardTitle>
              <CardDescription>
                {t("Nhật ký kiểm toán cập nhật tự động (BR-018).", "Append-only audit trail (BR-018).")}
              </CardDescription>
            </div>
            <Link href="/activity">
              <Button variant="ghost" size="sm">
                {t("Xem đầy đủ →", "View All →")}
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? (
              <EmptyState
                title={t("Chưa có hoạt động nào", "No recent activity")}
                description={t(
                  "Mọi thay đổi công việc, tài chính và phê duyệt sẽ được ghi nhận tại đây.",
                  "All task, finance, and approval updates are recorded here automatically.",
                )}
              />
            ) : (
              <ul className="space-y-2">
                {auditLogs.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                        {log.action}
                      </span>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {formatDateTimeDisplay(log.timestamp, { timezone, dateFormat, locale: profile?.locale })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-700 dark:text-slate-300 line-clamp-2">
                      {log.detail ?? `${log.entity_type} (${log.entity_id})`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <JiraIssueDrawer
        taskId={inspectTaskId}
        onClose={() => setInspectTaskId(null)}
        onOpenFullEdit={(task) => {
          setInspectTaskId(null);
          setEditingTask(task);
          setCreateOpen(true);
        }}
      />

      <TaskFormModal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setEditingTask(null);
        }}
        task={editingTask}
      />
    </div>
  );
}
