"use client";

import React, { useMemo, useState } from "react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertTriangle,
  CalendarClock,
  Clock,
  GripVertical,
  Layers,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import type {
  Approval,
  Task,
  TaskModule,
  TaskPriority,
  TaskStatus,
} from "@/domain/entities/types";
import {
  getModuleLabel,
  getPriorityLabel,
  getStatusLabel,
  isTaskActive,
  isTaskOverdue,
  MODULE_META,
  PRIORITY_META,
  STATUS_META,
} from "@/domain/rules/taskRules";
import { type AppLocale, resolveAppLocale, tr } from "@/lib/i18n";
import { TaskRepository } from "@/lib/repositories";
import {
  useApprovals,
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
  DemoBadge,
  Input,
  Select,
} from "@/components/ui/primitives";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import {
  IssueKeyBadge,
  JiraIssueDrawer,
  PriorityIcon,
} from "@/components/tasks/JiraIssueDrawer";

const KANBAN_COLUMNS: TaskStatus[] = [
  "NEW",
  "IN_PROGRESS",
  "WAITING",
  "APPROVAL_REQUIRED",
  "DONE",
  "CANCELLED",
];

const WIP_LIMIT_IN_PROGRESS = 3;

type SwimlaneMode = "NONE" | "MODULE" | "PRIORITY";

function KanbanCard({
  task,
  approval,
  todayKey,
  timezone,
  dateFormat,
  locale,
  rawLocale,
  onInspect,
  onMoveStatus,
}: {
  task: Task;
  approval?: Approval;
  todayKey: string;
  timezone: string;
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD";
  locale: AppLocale;
  rawLocale?: string;
  onInspect: (t: Task) => void;
  onMoveStatus: (t: Task, next: TaskStatus) => void;
}) {
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: task.id });
  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const overdue = isTaskOverdue(task, todayKey, timezone);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-2xl border border-slate-900/[0.08] bg-white/82 p-3 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_10px_rgba(15,23,42,0.05)] transition-all hover:shadow-[0_6px_18px_rgba(15,23,42,0.09)] dark:border-white/[0.1] dark:bg-slate-900/75 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] ${
        isDragging ? "z-30 opacity-90 shadow-xl ring-2 ring-[#007AFF] scale-[1.02]" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onInspect(task)}
          className="text-left text-[13.5px] font-semibold text-slate-900 hover:text-[#007AFF] dark:text-slate-50 dark:hover:text-[#66B2FF] leading-snug cursor-pointer flex-1"
        >
          {task.title}
        </button>
        <button
          type="button"
          {...listeners}
          {...attributes}
          className="cursor-grab active:cursor-grabbing rounded-lg p-1 text-slate-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] shrink-0"
          aria-label={t(`Kéo thả thẻ ${task.display_id}`, `Drag card ${task.display_id}`)}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Jira Card Metadata Footer */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Badge className={MODULE_META[task.module].colorClass}>
          {getModuleLabel(task.module, locale)}
        </Badge>
        {task.due_at && (
          <Badge
            className={
              overdue
                ? "bg-[#FF3B30]/15 text-[#D70015] dark:bg-[#FF453A]/20 dark:text-[#FF6961]"
                : "bg-slate-900/[0.06] text-slate-700 dark:bg-white/[0.08] dark:text-slate-300"
            }
          >
            <CalendarClock className="h-3 w-3" />
            {formatDateDisplay(task.due_at, { timezone, dateFormat, locale: rawLocale })}
          </Badge>
        )}
        {task.estimated_minutes !== null && (
          <Badge className="bg-slate-900/[0.05] text-slate-600 dark:bg-white/[0.08] dark:text-slate-300 tabular-nums">
            <Clock className="h-3 w-3" />
            {task.estimated_minutes}{t("p", "m")}
          </Badge>
        )}
        {(task.requires_approval || approval) && (
          <Badge
            className={
              approval?.status === "APPROVED"
                ? "bg-[#34C759]/15 text-[#1E8E3E] dark:bg-[#30D158]/20 dark:text-[#6CE88B]"
                : "bg-[#FF3B30]/15 text-[#D70015] dark:bg-[#FF453A]/20 dark:text-[#FF6961]"
            }
          >
            <ShieldCheck className="h-3 w-3" />
            {approval ? `${approval.status}` : t("Chưa duyệt", "Unapproved")}
          </Badge>
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center gap-1.5">
          <PriorityIcon priority={task.priority} />
          <IssueKeyBadge displayId={task.display_id} onClick={() => onInspect(task)} />
          {task.is_demo && <DemoBadge />}
        </div>

        <Select
          aria-label={t(`Chuyển cột trạng thái cho ${task.display_id}`, `Change status column for ${task.display_id}`)}
          value={task.status}
          onChange={(e) => onMoveStatus(task, e.target.value as TaskStatus)}
          className="h-7 w-28 text-[11px] px-2"
        >
          {KANBAN_COLUMNS.map((st) => (
            <option key={st} value={st}>
              {getStatusLabel(st, locale)}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

function KanbanColumn({
  status,
  droppableId,
  tasks,
  approvals,
  todayKey,
  timezone,
  dateFormat,
  locale,
  rawLocale,
  onQuickCreateModal,
  onInlineCreate,
  onInspect,
  onMoveStatus,
}: {
  status: TaskStatus;
  droppableId: string;
  tasks: Task[];
  approvals: Approval[];
  todayKey: string;
  timezone: string;
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD";
  locale: AppLocale;
  rawLocale?: string;
  onQuickCreateModal: (st: TaskStatus) => void;
  onInlineCreate: (st: TaskStatus, title: string) => Promise<void>;
  onInspect: (t: Task) => void;
  onMoveStatus: (t: Task, next: TaskStatus) => void;
}) {
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const { setNodeRef, isOver } = useDroppable({ id: droppableId });
  const [adding, setAdding] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const meta = STATUS_META[status];
  const label = getStatusLabel(status, locale);
  const overWip = status === "IN_PROGRESS" && tasks.length > WIP_LIMIT_IN_PROGRESS;

  return (
    <section
      ref={setNodeRef}
      aria-label={t(`Cột ${label}`, `Column ${label}`)}
      className={`tahoe-glass flex min-w-[276px] flex-1 flex-col rounded-[22px] transition-all ${
        isOver ? "ring-2 ring-[#007AFF] bg-[#007AFF]/[0.06]" : ""
      } ${overWip ? "ring-1 ring-[#FF9500]/60" : ""}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-900/[0.06] px-3.5 py-3 dark:border-white/[0.08]">
        <div className="flex items-center gap-2">
          <Badge className={meta.colorClass}>{label}</Badge>
          <span className="text-xs font-semibold tabular-nums text-slate-500">
            {tasks.length}
          </span>
          {overWip && (
            <Badge
              className="bg-[#FF9500]/15 text-[#B86300] dark:bg-[#FF9F0A]/20 dark:text-[#FFD166] text-[10px]"
              title={t(
                `Gợi ý giới hạn WIP: tối đa ${WIP_LIMIT_IN_PROGRESS} việc đang làm cùng lúc`,
                `Recommended WIP limit: max ${WIP_LIMIT_IN_PROGRESS} concurrent tasks`,
              )}
            >
              WIP &gt; {WIP_LIMIT_IN_PROGRESS}
            </Badge>
          )}
        </div>
        {status !== "DONE" && (
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() => onQuickCreateModal(status)}
            aria-label={t(`Thêm công việc vào cột ${label}`, `Add task to ${label}`)}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <div className="flex-1 space-y-2.5 p-2.5 min-h-[220px]">
        {tasks.length === 0 ? (
          <div className="flex h-20 items-center justify-center rounded-xl border border-dashed border-slate-900/12 text-xs text-slate-400 dark:border-white/12">
            {t("Kéo thẻ vào đây", "Drop cards here")}
          </div>
        ) : (
          tasks.map((task) => {
            const linkedApproval = approvals.find(
              (a) =>
                (task.approval_id && a.id === task.approval_id) ||
                (a.target_entity === "TASK" && a.target_id === task.id),
            );
            return (
              <KanbanCard
                key={task.id}
                task={task}
                approval={linkedApproval}
                todayKey={todayKey}
                timezone={timezone}
                dateFormat={dateFormat}
                locale={locale}
                rawLocale={rawLocale}
                onInspect={onInspect}
                onMoveStatus={onMoveStatus}
              />
            );
          })
        )}

        {/* Jira Column Inline Quick Create */}
        {status !== "DONE" && (
          adding ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (draftTitle.trim().length < 2) return;
                await onInlineCreate(status, draftTitle.trim());
                setDraftTitle("");
                setAdding(false);
              }}
              className="space-y-1.5 pt-1"
            >
              <Input
                autoFocus
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder={t("Nhập tiêu đề thẻ...", "Enter card title...")}
                className="h-8 text-xs"
              />
              <div className="flex gap-1">
                <Button type="submit" size="sm">{t("Thêm", "Add")}</Button>
                <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>{t("Hủy", "Cancel")}</Button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-900/[0.05] hover:text-slate-800 dark:hover:bg-white/[0.06] dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("Tạo thẻ nhanh", "Quick card")}
            </button>
          )
        )}
      </div>
    </section>
  );
}

export default function KanbanPage() {
  const profile = useUserProfile();
  const tasks = useTasks();
  const approvals = useApprovals();

  const locale = useMemo(() => resolveAppLocale(profile?.locale), [profile?.locale]);
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);
  const focusEntries = useDailyFocus(todayKey);
  const focusTaskIds = useMemo(() => new Set(focusEntries.map((f) => f.task_id)), [focusEntries]);

  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [swimlane, setSwimlane] = useState<SwimlaneMode>("NONE");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [onlyFocus, setOnlyFocus] = useState(false);
  const [blockedError, setBlockedError] = useState<{ task: Task; message: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [inspectTaskId, setInspectTaskId] = useState<string | null>(null);
  const [defaultStatus, setDefaultStatus] = useState<TaskStatus>("NEW");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const filteredTasks = useMemo(
    () =>
      tasks.filter((task) => {
        if (!isTaskActive(task)) return false;
        if (moduleFilter !== "ALL" && task.module !== moduleFilter) return false;
        if (priorityFilter !== "ALL" && task.priority !== priorityFilter) return false;
        if (onlyOverdue && !isTaskOverdue(task, todayKey, timezone)) return false;
        if (onlyFocus && !focusTaskIds.has(task.id)) return false;
        return true;
      }),
    [tasks, moduleFilter, priorityFilter, onlyOverdue, onlyFocus, todayKey, timezone, focusTaskIds],
  );

  const lanes = useMemo(() => {
    if (swimlane === "NONE") {
      return [{ key: "ALL", title: null as string | null, items: filteredTasks }];
    }
    if (swimlane === "PRIORITY") {
      return (["P0", "P1", "P2", "P3"] as TaskPriority[])
        .map((p) => ({
          key: p,
          title: getPriorityLabel(p, locale),
          items: filteredTasks.filter((task) => task.priority === p),
        }))
        .filter((l) => l.items.length > 0);
    }
    return (Object.keys(MODULE_META) as TaskModule[])
      .map((m) => ({
        key: m,
        title: getModuleLabel(m, locale),
        items: filteredTasks.filter((task) => task.module === m),
      }))
      .filter((l) => l.items.length > 0);
  }, [filteredTasks, swimlane, locale]);

  const handleMoveStatus = async (task: Task, nextStatus: TaskStatus) => {
    if (task.status === nextStatus) return;
    setBlockedError(null);
    try {
      await TaskRepository.updateStatus(task.id, nextStatus);
      toast.success(
        t(
          `Đã chuyển ${task.display_id} → ${getStatusLabel(nextStatus, locale)}`,
          `Moved ${task.display_id} → ${getStatusLabel(nextStatus, locale)}`,
        ),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("Không thể chuyển trạng thái.", "Could not change status.");
      setBlockedError({ task, message: msg });
      toast.error(msg);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const rawId = String(over.id);
    const nextStatus = (rawId.includes("::") ? rawId.split("::")[1] : rawId) as TaskStatus;
    if (!KANBAN_COLUMNS.includes(nextStatus)) return;
    const task = tasks.find((item) => item.id === String(active.id));
    if (!task) return;
    void handleMoveStatus(task, nextStatus);
  };

  const handleInlineCreate = async (st: TaskStatus, title: string) => {
    try {
      const created = await TaskRepository.create({
        title,
        status: st,
        module: moduleFilter !== "ALL" ? (moduleFilter as TaskModule) : "COMMAND",
      });
      toast.success(t(`Đã tạo thẻ ${created.display_id}.`, `Created card ${created.display_id}.`));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể tạo thẻ.", "Could not create card."));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-50">
            {t("Bảng Kanban", "Kanban Board")}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {t(
              "Jira Board với Swimlane, giới hạn WIP & rào chắn DONE (BR-003/BR-004) • Nhấn thẻ để mở bảng chi tiết trượt ngang.",
              "Jira-style Board with Swimlanes, WIP limit & DONE gates (BR-003/BR-004) • Click a card to open the slide-over inspector.",
            )}
          </p>
        </div>

        {/* Jira Board Controls + macOS Tahoe Segmented Swimlane Switch */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="tahoe-segmented inline-flex items-center rounded-full p-1 text-xs">
            <Layers className="h-3.5 w-3.5 mx-2 text-slate-500" />
            {(
              [
                { id: "NONE", label: t("Phẳng", "Flat") },
                { id: "MODULE", label: t("Theo Phân hệ", "By Module") },
                { id: "PRIORITY", label: t("Theo Ưu tiên", "By Priority") },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSwimlane(opt.id)}
                className={`rounded-full px-2.5 py-1 font-medium transition-all cursor-pointer ${
                  swimlane === opt.id
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Select aria-label={t("Lọc theo phân hệ", "Filter by module")} value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} className="w-36">
            <option value="ALL">{t("Mọi phân hệ", "All modules")}</option>
            {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
              <option key={m} value={m}>{getModuleLabel(m, locale)}</option>
            ))}
          </Select>

          <Select aria-label={t("Lọc theo mức ưu tiên", "Filter by priority")} value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="w-32">
            <option value="ALL">{t("Mọi ưu tiên", "All priorities")}</option>
            {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </Select>
        </div>
      </div>

      {/* Jira Quick Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
          {t("Bộ lọc nhanh:", "Quick filters:")}
        </span>
        <Button size="sm" variant={onlyOverdue ? "primary" : "outline"} onClick={() => setOnlyOverdue((v) => !v)}>
          {t("Chỉ quá hạn", "Overdue only")}
        </Button>
        <Button size="sm" variant={onlyFocus ? "primary" : "outline"} onClick={() => setOnlyFocus((v) => !v)}>
          {t("Chỉ 3 Trọng tâm hôm nay", "Daily Focus only")}
        </Button>
      </div>

      {blockedError && (
        <AlertBanner
          tone="danger"
          title={t(
            `Bị chặn chuyển sang DONE — ${blockedError.task.display_id}`,
            `Blocked from moving to DONE — ${blockedError.task.display_id}`,
          )}
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => setInspectTaskId(blockedError.task.id)}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {t("Mở Issue bổ sung bằng chứng", "Open Issue to Add Evidence")}
            </Button>
          }
        >
          {blockedError.message}
        </AlertBanner>
      )}

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="space-y-5">
          {lanes.map((lane) => (
            <div key={lane.key} className="space-y-2.5">
              {lane.title && (
                <div className="flex items-center gap-2 px-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {lane.title}
                  </h2>
                  <Badge className="bg-slate-900/[0.06] text-slate-700 dark:bg-white/[0.1] dark:text-slate-200 tabular-nums">
                    {lane.items.length}
                  </Badge>
                </div>
              )}
              <div className="flex gap-3 overflow-x-auto pb-3">
                {KANBAN_COLUMNS.map((status) => (
                  <KanbanColumn
                    key={`${lane.key}::${status}`}
                    droppableId={`${lane.key}::${status}`}
                    status={status}
                    tasks={lane.items.filter((task) => task.status === status)}
                    approvals={approvals}
                    todayKey={todayKey}
                    timezone={timezone}
                    dateFormat={dateFormat}
                    locale={locale}
                    rawLocale={profile?.locale}
                    onQuickCreateModal={(st) => {
                      setEditingTask(null);
                      setDefaultStatus(st);
                      setModalOpen(true);
                    }}
                    onInlineCreate={handleInlineCreate}
                    onInspect={(task) => setInspectTaskId(task.id)}
                    onMoveStatus={(task, next) => void handleMoveStatus(task, next)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </DndContext>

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
        defaultStatus={defaultStatus}
      />
    </div>
  );
}
