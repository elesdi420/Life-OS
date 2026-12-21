"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Task } from "@/domain/entities/types";
import { getModuleLabel, isTaskActive, MODULE_META } from "@/domain/rules/taskRules";
import {
  useFinanceData,
  useModuleEntries,
  useTasks,
  useUserProfile,
} from "@/hooks/usePersonalOS";
import {
  buildCalendarMonthGrid,
  DEFAULT_TIMEZONE,
  formatDateDisplay,
  getCalendarWeekdayHeaders,
  getDateKeyInTimezone,
} from "@/lib/dates";
import { formatVnd } from "@/lib/currency";
import { resolveAppLocale, tr } from "@/lib/i18n";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DemoBadge,
} from "@/components/ui/primitives";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import {
  IssueKeyBadge,
  JiraIssueDrawer,
  PriorityIcon,
} from "@/components/tasks/JiraIssueDrawer";

export default function CalendarPage() {
  const profile = useUserProfile();
  const tasks = useTasks();
  const { debts, goals } = useFinanceData();
  const moduleEntries = useModuleEntries();

  const locale = useMemo(() => resolveAppLocale(profile?.locale), [profile?.locale]);
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const currency = profile?.currency ?? "VND";
  const weekStartsOn = profile?.preferences.week_starts_on ?? 1;
  const workDays = profile?.working_schedule.days ?? [1, 2, 3, 4, 5, 6];
  const workHours = `${profile?.working_schedule.start_time ?? "08:30"}–${profile?.working_schedule.end_time ?? "17:30"}`;

  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);
  const [todayYear, todayMonth] = todayKey.split("-").map(Number);

  const [viewYear, setViewYear] = useState(todayYear ?? 2026);
  const [viewMonth, setViewMonth] = useState((todayMonth ?? 12) - 1);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [inspectTaskId, setInspectTaskId] = useState<string | null>(null);

  const weekdayHeaders = useMemo(
    () => getCalendarWeekdayHeaders(locale, weekStartsOn),
    [locale, weekStartsOn],
  );

  const cells = useMemo(
    () => buildCalendarMonthGrid(viewYear, viewMonth, weekStartsOn),
    [viewYear, viewMonth, weekStartsOn],
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<
      string,
      {
        tasks: Task[];
        debts: typeof debts;
        goals: typeof goals;
        entries: typeof moduleEntries;
      }
    >();
    const ensure = (key: string) => {
      let bucket = map.get(key);
      if (!bucket) {
        bucket = { tasks: [], debts: [], goals: [], entries: [] };
        map.set(key, bucket);
      }
      return bucket;
    };

    for (const task of tasks) {
      if (isTaskActive(task) && task.due_at) ensure(task.due_at.slice(0, 10)).tasks.push(task);
    }
    for (const d of debts) {
      if (d.status !== "PAID" && d.due_date) ensure(d.due_date).debts.push(d);
    }
    for (const g of goals) {
      if (g.status === "ACTIVE" && g.target_date) ensure(g.target_date).goals.push(g);
    }
    for (const e of moduleEntries) {
      ensure(e.entry_date).entries.push(e);
    }
    return map;
  }, [tasks, debts, goals, moduleEntries]);

  const selectedBucket = eventsByDate.get(selectedDate) ?? {
    tasks: [],
    debts: [],
    goals: [],
    entries: [],
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  };

  const monthTitle =
    locale === "en"
      ? new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(
          new Date(Date.UTC(viewYear, viewMonth, 1)),
        )
      : `Tháng ${viewMonth + 1}/${viewYear}`;

  const selectedCell = cells.find((c) => c.dateKey === selectedDate);
  const isWorkDay = selectedCell ? workDays.includes(selectedCell.weekday) : true;
  const weekStartLabel =
    weekStartsOn === 0 ? t("Chủ nhật", "Sunday") : t("Thứ 2", "Monday");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("Lịch điều hành — Calendar", "Operations Calendar")}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {t(
              `Tổng hợp hạn chót công việc, lịch trả góp, mục tiêu & nhật ký theo múi giờ ${timezone} (tuần bắt đầu từ ${weekStartLabel}).`,
              `Unified task deadlines, debt due dates, milestones & logs in ${timezone} (week starts on ${weekStartLabel}).`,
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => shiftMonth(-1)}
            aria-label={t("Tháng trước", "Previous month")}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-32 text-center text-sm font-semibold">{monthTitle}</span>
          <Button
            variant="outline"
            size="icon"
            onClick={() => shiftMonth(1)}
            aria-label={t("Tháng sau", "Next month")}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setViewYear(todayYear ?? 2026);
              setViewMonth((todayMonth ?? 12) - 1);
              setSelectedDate(todayKey);
            }}
          >
            {t("Hôm nay", "Today")}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingTask(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {t("Thêm việc", "New Task")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Month Grid */}
        <Card className="lg:col-span-2">
          <CardContent className="p-3 sm:p-4">
            <div className="grid grid-cols-7 gap-1 mb-1">
              {weekdayHeaders.map((h) => (
                <div key={h} className="py-1 text-center text-xs font-semibold text-slate-500">
                  {h}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((cell) => {
                const bucket = eventsByDate.get(cell.dateKey);
                const count =
                  (bucket?.tasks.length ?? 0) +
                  (bucket?.debts.length ?? 0) +
                  (bucket?.goals.length ?? 0) +
                  (bucket?.entries.length ?? 0);
                const isToday = cell.dateKey === todayKey;
                const isSelected = cell.dateKey === selectedDate;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateKey)}
                    className={`min-h-[72px] rounded-2xl border p-1.5 text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? "border-[#007AFF] bg-[#007AFF]/[0.1] shadow-[0_0_0_2px_rgba(0,122,255,0.16)]"
                        : "border-slate-900/[0.07] bg-white/55 hover:bg-white/85 dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:bg-white/[0.07]"
                    } ${!cell.inMonth ? "opacity-40" : ""}`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                          isToday
                            ? "bg-[#007AFF] text-white shadow-[0_2px_6px_rgba(0,122,255,0.35)]"
                            : "text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      {count > 0 && (
                        <span className="rounded bg-slate-200/80 px-1 text-[10px] font-semibold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {count}
                        </span>
                      )}
                    </div>
                    <div className="space-y-0.5 overflow-hidden">
                      {bucket?.tasks.slice(0, 2).map((task) => (
                        <p
                          key={task.id}
                          className="truncate rounded bg-indigo-100/80 px-1 text-[10px] text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200"
                        >
                          {task.title}
                        </p>
                      ))}
                      {(bucket?.debts.length ?? 0) > 0 && (
                        <p className="truncate rounded bg-amber-100/90 px-1 text-[10px] text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                          {t("Hạn nợ", "Debt due")} ({bucket?.debts.length})
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Day Agenda */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("Ngày", "Date")}{" "}
              {formatDateDisplay(selectedDate, {
                timezone,
                dateFormat,
                locale: profile?.locale,
              })}
            </CardTitle>
            <CardDescription>
              {isWorkDay
                ? t(`Ngày làm việc mặc định: ${workHours}`, `Working hours: ${workHours}`)
                : t("Ngày nghỉ theo lịch mặc định", "Non-working day per schedule")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div>
              <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t("Công việc đến hạn", "Tasks due")} ({selectedBucket.tasks.length})
              </p>
              {selectedBucket.tasks.length === 0 ? (
                <p className="text-slate-400">
                  {t("Không có công việc đến hạn ngày này.", "No tasks due on this day.")}
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedBucket.tasks.map((task) => (
                    <div
                      key={task.id}
                      onClick={() => setInspectTaskId(task.id)}
                      className="w-full rounded-2xl border border-slate-900/[0.07] bg-white/60 p-2.5 text-left hover:border-[#007AFF]/50 transition-colors dark:border-white/[0.08] dark:bg-white/[0.04] cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PriorityIcon priority={task.priority} />
                        <IssueKeyBadge displayId={task.display_id} onClick={() => setInspectTaskId(task.id)} />
                        <Badge className={MODULE_META[task.module].colorClass}>
                          {getModuleLabel(task.module, locale)}
                        </Badge>
                        {task.is_demo && <DemoBadge />}
                      </div>
                      <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100">{task.title}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedBucket.debts.length > 0 && (
              <div>
                <p className="font-semibold text-amber-700 dark:text-amber-300 mb-1.5">
                  {t("Hạn thanh toán nợ", "Debt installments due")} ({selectedBucket.debts.length})
                </p>
                {selectedBucket.debts.map((d) => (
                  <div key={d.id} className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5 dark:border-amber-900 dark:bg-amber-950/30">
                    <p className="font-semibold">{d.creditor}</p>
                    <p className="tabular-nums text-slate-600 dark:text-slate-400">
                      {t("Dư nợ", "Balance")}: {formatVnd(d.outstanding_amount, { currency, locale: profile?.locale })}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {selectedBucket.entries.length > 0 && (
              <div>
                <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t("Nhật ký phân hệ", "Module entries")} ({selectedBucket.entries.length})
                </p>
                <div className="space-y-1.5">
                  {selectedBucket.entries.map((e) => (
                    <div key={e.id} className="rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                      <Badge className={MODULE_META[e.module].colorClass}>{e.entry_type}</Badge>
                      <p className="mt-1 font-medium">{e.title}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedBucket.goals.length > 0 && (
              <div>
                <p className="font-semibold text-emerald-700 dark:text-emerald-300 mb-1.5">
                  {t("Ngày đích mục tiêu", "Goal target dates")} ({selectedBucket.goals.length})
                </p>
                {selectedBucket.goals.map((g) => (
                  <div key={g.id} className="rounded-lg border border-emerald-200 p-2 dark:border-emerald-900">
                    <p className="font-medium">{g.title}</p>
                  </div>
                ))}
              </div>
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
          setModalOpen(true);
        }}
      />

      <TaskFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(null);
        }}
        task={editingTask}
      />
    </div>
  );
}
