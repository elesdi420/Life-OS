"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Edit3,
  Plus,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Task } from "@/domain/entities/types";
import {
  deriveQuadrant,
  isTaskOpen,
  MODULE_META,
  PRIORITY_META,
  QUADRANT_META,
  STATUS_META,
  suggestDailyFocusTasks,
} from "@/domain/rules/taskRules";
import { DailyFocusRepository } from "@/lib/repositories";
import {
  useDailyFocus,
  useTasks,
  useUserProfile,
} from "@/hooks/usePersonalOS";
import {
  DEFAULT_TIMEZONE,
  formatDateDisplay,
  getDateKeyInTimezone,
} from "@/lib/dates";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DemoBadge,
  EmptyState,
  Select,
} from "@/components/ui/primitives";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import {
  IssueKeyBadge,
  JiraIssueDrawer,
  PriorityIcon,
} from "@/components/tasks/JiraIssueDrawer";

export default function DailyFocusPage() {
  const profile = useUserProfile();
  const tasks = useTasks();

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);

  const focusEntries = useDailyFocus(todayKey);
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [inspectTaskId, setInspectTaskId] = useState<string | null>(null);

  const selectedIds = useMemo(
    () => new Set(focusEntries.map((f) => f.task_id)),
    [focusEntries],
  );

  const focusList = useMemo(
    () =>
      focusEntries
        .map((entry) => ({
          entry,
          task: tasks.find((t) => t.id === entry.task_id && t.archived_at === null),
        }))
        .filter(
          (x): x is { entry: (typeof focusEntries)[number]; task: Task } =>
            Boolean(x.task),
        ),
    [focusEntries, tasks],
  );

  const suggestions = useMemo(
    () => suggestDailyFocusTasks(tasks, todayKey, timezone, selectedIds, 3),
    [tasks, todayKey, timezone, selectedIds],
  );

  const availableManualTasks = useMemo(
    () => tasks.filter((t) => isTaskOpen(t) && !selectedIds.has(t.id)),
    [tasks, selectedIds],
  );

  const totalFocusMinutes = focusList.reduce(
    (sum, item) => sum + (item.task.estimated_minutes ?? 0),
    0,
  );
  const completedFocusCount = focusList.filter(
    (item) => item.task.status === "DONE",
  ).length;
  const isFull = focusList.length >= 3;

  const handleAdd = async (taskId: string, isOverride: boolean) => {
    try {
      await DailyFocusRepository.addFocusTask(todayKey, taskId, isOverride);
      setSelectedTaskId("");
      toast.success("Đã thêm vào Trọng tâm hôm nay.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể thêm trọng tâm.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Trọng tâm hôm nay — Daily Focus
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Ngày {formatDateDisplay(todayKey, { timezone, dateFormat })} • Chọn tối đa <strong>3 công việc chính</strong> để tập trung hoàn thành (BR-006).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 text-sm px-3 py-1 tabular-nums">
            {focusList.length} / 3 trọng tâm
          </Badge>
          <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 text-xs px-2.5 py-1 tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            Tổng ước tính: {totalFocusMinutes} phút
          </Badge>
        </div>
      </div>

      {/* Progress Bar */}
      {focusList.length > 0 && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Tiến độ Trọng tâm hôm nay
              </span>
              <span className="font-semibold tabular-nums">
                {completedFocusCount} / {focusList.length} hoàn thành
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{
                  width: `${Math.round((completedFocusCount / focusList.length) * 100)}%`,
                }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Selected Top 3 */}
      <Card>
        <CardHeader>
          <CardTitle>3 Ưu tiên chính hôm nay</CardTitle>
          <CardDescription>
            Bạn toàn quyền sắp xếp lại thứ tự hoặc ghi đè gợi ý theo ngữ cảnh thực tế.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {focusList.length === 0 ? (
            <EmptyState
              icon={<Target className="h-5 w-5" />}
              title="Chưa có trọng tâm nào cho hôm nay"
              description="Chọn từ danh sách gợi ý theo quy tắc ưu tiên bên dưới hoặc chọn thủ công bất kỳ công việc đang mở nào."
            />
          ) : (
            focusList.map(({ entry, task }, idx) => {
              const q = deriveQuadrant(task.importance, task.urgency);
              return (
                <div
                  key={entry.id}
                  className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 rounded-2xl border border-slate-900/[0.08] bg-white/65 p-4 backdrop-blur-md dark:border-white/[0.09] dark:bg-white/[0.04]"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#007AFF] text-sm font-bold text-white shadow-[0_2px_8px_rgba(0,122,255,0.3)]">
                      {entry.rank}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PriorityIcon priority={task.priority} />
                        <IssueKeyBadge displayId={task.display_id} onClick={() => setInspectTaskId(task.id)} />
                        <Badge className={QUADRANT_META[q].badgeClass}>{q}</Badge>
                        <Badge className={STATUS_META[task.status].colorClass}>
                          {STATUS_META[task.status].label}
                        </Badge>
                        <Badge className={MODULE_META[task.module].colorClass}>
                          {MODULE_META[task.module].label}
                        </Badge>
                        {task.is_demo && <DemoBadge />}
                      </div>

                      <button
                        type="button"
                        onClick={() => setInspectTaskId(task.id)}
                        className="text-left text-base font-semibold text-slate-900 hover:text-[#007AFF] dark:text-slate-50 dark:hover:text-[#66B2FF] cursor-pointer"
                      >
                        {task.title}
                      </button>

                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        <strong>Hành động tiếp theo:</strong>{" "}
                        {task.next_action ?? "Chưa xác định bước tiếp theo"}
                      </p>

                      <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                        <span>
                          Hạn chót:{" "}
                          {formatDateDisplay(task.due_at, { timezone, dateFormat })}
                        </span>
                        <span>
                          Ước tính:{" "}
                          {task.estimated_minutes !== null
                            ? `${task.estimated_minutes} phút`
                            : "Chưa ước tính"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={idx === 0}
                      onClick={() =>
                        void DailyFocusRepository.moveFocusRank(entry.id, "UP")
                      }
                      aria-label="Đưa lên ưu tiên cao hơn"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={idx === focusList.length - 1}
                      onClick={() =>
                        void DailyFocusRepository.moveFocusRank(entry.id, "DOWN")
                      }
                      aria-label="Đưa xuống ưu tiên thấp hơn"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setEditingTask(task)}
                      aria-label="Chỉnh sửa công việc"
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await DailyFocusRepository.removeFocusTask(entry.id);
                        toast.success("Đã gỡ khỏi Trọng tâm hôm nay.");
                      }}
                      aria-label="Gỡ khỏi trọng tâm"
                    >
                      <X className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}

          {/* Manual override selector */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            {isFull ? (
              <AlertBanner tone="warning">
                Đã đạt giới hạn tối đa <strong>3/3 trọng tâm</strong> trong ngày (BR-006). Gỡ một mục ở trên nếu bạn muốn thay thế bằng công việc khác.
              </AlertBanner>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <Select
                  aria-label="Chọn thủ công công việc cho Trọng tâm hôm nay"
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  className="flex-1"
                >
                  <option value="">
                    Chọn thủ công từ Sổ Công việc ({availableManualTasks.length} việc khả dụng)...
                  </option>
                  {availableManualTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.display_id} [{t.priority}] — {t.title}
                    </option>
                  ))}
                </Select>
                <Button
                  disabled={!selectedTaskId || isFull}
                  onClick={() => void handleAdd(selectedTaskId, true)}
                >
                  <Plus className="h-4 w-4" />
                  Thêm vào Trọng tâm
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Transparent Rule-Based Suggestions (FR-005 & BR-020) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" />
            Gợi ý theo quy tắc ưu tiên minh bạch (Rule-Based)
          </CardTitle>
          <CardDescription>
            Tính toán hoàn toàn bằng quy tắc xác định: Quá hạn (+100) → Đến hạn hôm nay (+80) → Q1 (+50) / Q2 (+30) → P0–P3 → Đang làm (+15). Đây là <strong>gợi ý theo quy tắc</strong>, không phải quyết định tự động của AI (BR-020).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {suggestions.length === 0 ? (
            <p className="text-xs text-slate-500">
              Không còn công việc đang mở nào ngoài danh sách trọng tâm hiện tại.
            </p>
          ) : (
            <div className="space-y-2.5">
              {suggestions.map(({ task, score, reasons }) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs text-slate-500">
                        {task.display_id}
                      </span>
                      <Badge className={PRIORITY_META[task.priority].colorClass}>
                        {task.priority}
                      </Badge>
                      <Badge className="bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
                        Điểm quy tắc: {score}
                      </Badge>
                      {task.is_demo && <DemoBadge />}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Lý do gợi ý: {reasons.join(" • ")}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isFull}
                    onClick={() => void handleAdd(task.id, false)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Chọn gợi ý này
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <JiraIssueDrawer
        taskId={inspectTaskId}
        onClose={() => setInspectTaskId(null)}
        onOpenFullEdit={(t) => {
          setInspectTaskId(null);
          setEditingTask(t);
        }}
      />

      <TaskFormModal
        open={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        task={editingTask}
      />
    </div>
  );
}
