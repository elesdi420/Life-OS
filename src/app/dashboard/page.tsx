"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Plus,
  ShieldCheck,
  Target,
  Wallet,
  Activity,
} from "lucide-react";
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
  isTaskOpen,
  MODULE_META,
  QUADRANT_META,
} from "@/domain/rules/taskRules";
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

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const currency = profile?.currency ?? "VND";
  const locale = resolveAppLocale(profile?.locale);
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
      }),
    [accounts, transactions, budgets, categories, debts, monthStart, monthEnd],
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
      { name: "Q1 (Làm ngay)", code: "Q1", count: taskMetrics.quadrants.Q1.count, minutes: taskMetrics.quadrants.Q1.minutes },
      { name: "Q2 (Lên lịch)", code: "Q2", count: taskMetrics.quadrants.Q2.count, minutes: taskMetrics.quadrants.Q2.minutes },
      { name: "Q3 (Ủy quyền)", code: "Q3", count: taskMetrics.quadrants.Q3.count, minutes: taskMetrics.quadrants.Q3.minutes },
      { name: "Q4 (Loại bỏ)", code: "Q4", count: taskMetrics.quadrants.Q4.count, minutes: taskMetrics.quadrants.Q4.minutes },
    ],
    [taskMetrics.quadrants],
  );

  return (
    <div className="space-y-6">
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
            <Button variant="outline">
              <Target className="h-4 w-4" />
              {tr(locale, "Trọng tâm hôm nay", "Daily Focus")}
            </Button>
          </Link>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            {tr(locale, "Tạo công việc", "New Task")}
          </Button>
        </div>
      </div>

      {/* KPI Strip (FR-001) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Công việc đang mở</span>
              <Clock className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {taskMetrics.openCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Tổng đang hoạt động: {taskMetrics.activeCount}
            </p>
          </CardContent>
        </Card>

        <Card className={taskMetrics.overdueCount > 0 ? "border-red-300 dark:border-red-900/70" : ""}>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Quá hạn</span>
              <AlertCircle
                className={`h-4 w-4 ${taskMetrics.overdueCount > 0 ? "text-red-500" : "text-slate-400"}`}
              />
            </div>
            <p
              className={`mt-2 text-2xl font-bold tabular-nums ${
                taskMetrics.overdueCount > 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {taskMetrics.overdueCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Không tính DONE / Hủy / Lưu trữ
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Đến hạn hôm nay</span>
              <CalendarClock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {taskMetrics.dueTodayCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Theo múi giờ {timezone}
            </p>
          </CardContent>
        </Card>

        <Card className={pendingApprovals.length > 0 ? "border-amber-300 dark:border-amber-900/70" : ""}>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Chờ phê duyệt</span>
              <ShieldCheck className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {pendingApprovals.length}
            </p>
            <Link
              href="/approvals"
              className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Mở Trung tâm Phê duyệt →
            </Link>
          </CardContent>
        </Card>

        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Tỷ lệ hoàn thành</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {taskMetrics.completionRate !== null
                ? `${taskMetrics.completionRate}%`
                : "Chưa có dữ liệu"}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Đã xong: {taskMetrics.doneCount} công việc
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Middle Grid: Daily Focus + Finance Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Top 3 Trọng tâm hôm nay</CardTitle>
              <CardDescription>
                Giới hạn tối đa 3 công việc quan trọng nhất trong ngày (BR-006).
              </CardDescription>
            </div>
            <Link href="/focus">
              <Button variant="outline" size="sm">
                Quản lý trọng tâm
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {focusTasks.length === 0 ? (
              <EmptyState
                icon={<Target className="h-5 w-5" />}
                title="Chưa chọn trọng tâm cho hôm nay"
                description="Chọn tối đa 3 công việc cốt lõi để tập trung nguồn lực và giảm quá tải."
                action={
                  <Link href="/focus">
                    <Button size="sm">Chọn trọng tâm hôm nay</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {focusTasks.map(({ entry, task }) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-900/[0.08] bg-white/60 p-3.5 backdrop-blur-md hover:border-[#007AFF]/40 transition-colors dark:border-white/[0.09] dark:bg-white/[0.04]"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#007AFF] text-xs font-bold text-white shadow-[0_2px_6px_rgba(0,122,255,0.28)]">
                        #{entry.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PriorityIcon priority={task.priority} />
                          <IssueKeyBadge displayId={task.display_id} onClick={() => setInspectTaskId(task.id)} />
                          <Badge className={MODULE_META[task.module].colorClass}>
                            {MODULE_META[task.module].label}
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
                            Bước tiếp theo: {task.next_action}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right text-xs text-slate-500 shrink-0">
                      <div>
                        Hạn:{" "}
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {formatDateDisplay(task.due_at, { timezone, dateFormat })}
                        </span>
                      </div>
                      {task.estimated_minutes !== null && (
                        <div className="mt-0.5 tabular-nums">
                          Ước tính: {task.estimated_minutes} phút
                        </div>
                      )}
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
                Tóm tắt Tài chính tháng này
              </CardTitle>
              <CardDescription>
                Số liệu ghi nhận cục bộ (không tính thu dự kiến & chuyển nội bộ).
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {!financeSummary.hasAccounts && !financeSummary.hasConfirmedTransactions ? (
              <EmptyState
                icon={<Wallet className="h-5 w-5" />}
                title="Chưa có dữ liệu tài chính"
                description="Hệ thống không tự bịa số dư. Thêm tài khoản hoặc giao dịch đã xác nhận tại mục Tài chính."
                action={
                  <Link href="/finance">
                    <Button size="sm" variant="outline">
                      Mở Finance Tracker
                    </Button>
                  </Link>
                }
              />
            ) : (
              <>
                <div className="rounded-2xl border border-slate-900/[0.06] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.04] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Số dư khả dụng (đã trừ dự phòng)</span>
                  </div>
                  <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatVnd(financeSummary.totalAvailableFunds, { currency })}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Tổng số dư ghi nhận:</span>
                    <span className="font-medium tabular-nums">
                      {formatVnd(financeSummary.totalRecordedBalance, { currency })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Quỹ dự phòng tách riêng:</span>
                    <span className="font-medium tabular-nums">
                      {formatVnd(financeSummary.totalReservedFunds, { currency })}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                    <span className="text-slate-500">Thu đã xác nhận</span>
                    <p className="mt-1 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatVnd(financeSummary.totalConfirmedIncome, { currency })}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                    <span className="text-slate-500">Chi đã xác nhận</span>
                    <p className="mt-1 font-semibold tabular-nums text-red-600 dark:text-red-400">
                      {formatVnd(financeSummary.totalConfirmedExpenses, { currency })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                  <span className="text-slate-500">Dòng tiền ròng (Confirmed)</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      financeSummary.netCashFlow >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {formatVnd(financeSummary.netCashFlow, { currency, showSign: true })}
                  </span>
                </div>

                {financeSummary.unreconciledAccountsCount > 0 && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Lưu ý: Có {financeSummary.unreconciledAccountsCount} tài khoản chưa đối soát nguồn ngoài.
                  </p>
                )}

                <Link href="/finance" className="block">
                  <Button variant="outline" size="sm" className="w-full">
                    Xem chi tiết Tài chính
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
              <CardTitle>Phân bổ Ma trận Eisenhower</CardTitle>
              <CardDescription>
                Công việc đang mở theo 4 góc phần tư (suy dẫn tự động).
              </CardDescription>
            </div>
            <Link href="/matrix">
              <Button variant="ghost" size="sm">
                Mở ma trận →
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {taskMetrics.openCount === 0 ? (
              <EmptyState
                title="Chưa có công việc đang mở"
                description="Tạo công việc mới để xem biểu đồ phân bổ Q1–Q4."
              />
            ) : (
              <>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                      <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip
                        formatter={(val) => [`${val} công việc`, "Số lượng"]}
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
                        {taskMetrics.quadrants[q].count} việc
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
              <CardTitle>Hạn chót sắp tới</CardTitle>
              <CardDescription>
                Các công việc đang mở có hạn chót rõ ràng (BR-005).
              </CardDescription>
            </div>
            <Link href="/tasks">
              <Button variant="ghost" size="sm">
                Tất cả →
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {upcomingDeadlines.length === 0 ? (
              <EmptyState
                title="Không có hạn chót nào"
                description="Các công việc chưa đặt hạn chót sẽ luôn giữ nguyên trạng thái chưa đặt."
              />
            ) : (
              <ul className="space-y-2">
                {upcomingDeadlines.map((t) => {
                  const overdue = t.due_at !== null && t.due_at < todayKey;
                  return (
                    <li
                      key={t.id}
                      onClick={() => setInspectTaskId(t.id)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-900/[0.07] bg-white/55 px-3 py-2 text-xs hover:border-[#007AFF]/40 transition-colors cursor-pointer dark:border-white/[0.08] dark:bg-white/[0.04]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {t.title}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1">
                          <PriorityIcon priority={t.priority} className="h-3 w-3" />
                          <span className="text-[11px] text-slate-500 font-mono">
                            {t.display_id}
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
                        {formatDateDisplay(t.due_at, { timezone, dateFormat })}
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
                Hoạt động gần đây
              </CardTitle>
              <CardDescription>
                Nhật ký kiểm toán cập nhật tự động (BR-018).
              </CardDescription>
            </div>
            <Link href="/activity">
              <Button variant="ghost" size="sm">
                Xem đầy đủ →
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? (
              <EmptyState
                title="Chưa có hoạt động nào"
                description="Mọi thay đổi công việc, tài chính và phê duyệt sẽ được ghi nhận tại đây."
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
                        {formatDateTimeDisplay(log.timestamp, { timezone, dateFormat })}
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
