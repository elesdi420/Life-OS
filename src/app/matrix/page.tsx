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
import { Clock, Edit3, GripVertical, Plus } from "lucide-react";
import { toast } from "sonner";
import type {
  EisenhowerQuadrant,
  Task,
  TaskModule,
  TaskStatus,
} from "@/domain/entities/types";
import {
  deriveQuadrant,
  isTaskActive,
  MODULE_META,
  QUADRANT_META,
  STATUS_META,
} from "@/domain/rules/taskRules";
import { TaskRepository } from "@/lib/repositories";
import { useTasks, useUserProfile } from "@/hooks/usePersonalOS";
import { DEFAULT_TIMEZONE, formatDateDisplay } from "@/lib/dates";
import {
  AlertBanner,
  Badge,
  Button,
  DemoBadge,
  Select,
} from "@/components/ui/primitives";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import {
  IssueKeyBadge,
  JiraIssueDrawer,
  PriorityIcon,
} from "@/components/tasks/JiraIssueDrawer";

const QUADRANTS: EisenhowerQuadrant[] = ["Q1", "Q2", "Q3", "Q4"];

function DraggableMatrixCard({
  task,
  quadrant,
  timezone,
  dateFormat,
  onEdit,
  onMoveQuadrant,
}: {
  task: Task;
  quadrant: EisenhowerQuadrant;
  timezone: string;
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD";
  onEdit: (t: Task) => void;
  onMoveQuadrant: (t: Task, target: EisenhowerQuadrant) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: task.id,
      data: { quadrant },
    });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-2xl border border-slate-900/[0.08] bg-white/82 p-3 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_10px_rgba(15,23,42,0.05)] transition-all hover:shadow-[0_6px_18px_rgba(15,23,42,0.09)] dark:border-white/[0.1] dark:bg-slate-900/75 ${
        isDragging ? "z-30 opacity-90 shadow-xl ring-2 ring-[#007AFF] scale-[1.02]" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <button
            type="button"
            {...listeners}
            {...attributes}
            className="mt-0.5 cursor-grab active:cursor-grabbing rounded-lg p-0.5 text-slate-400 hover:bg-slate-900/[0.06] hover:text-slate-600 dark:hover:bg-white/[0.08]"
            aria-label={`Kéo thả công việc ${task.display_id}`}
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <PriorityIcon priority={task.priority} />
              <IssueKeyBadge displayId={task.display_id} onClick={() => onEdit(task)} />
              <Badge className={MODULE_META[task.module].colorClass}>
                {MODULE_META[task.module].label}
              </Badge>
              {task.is_demo && <DemoBadge />}
            </div>
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="mt-1 text-left text-sm font-semibold text-slate-900 hover:text-[#007AFF] dark:text-slate-100 dark:hover:text-[#66B2FF] cursor-pointer"
            >
              {task.title}
            </button>
          </div>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7"
          onClick={() => onEdit(task)}
          aria-label={`Chỉnh sửa ${task.display_id}`}
        >
          <Edit3 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.06] pt-2 dark:border-white/[0.08]">
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span>Hạn: {formatDateDisplay(task.due_at, { timezone, dateFormat })}</span>
          {task.estimated_minutes !== null && (
            <span className="inline-flex items-center gap-0.5 tabular-nums">
              <Clock className="h-3 w-3" />
              {task.estimated_minutes}p
            </span>
          )}
        </div>

        {/* Keyboard-accessible non-drag quadrant mover (FR-003 & WCAG 2.2 AA) */}
        <Select
          aria-label={`Chuyển góc phần tư cho ${task.display_id}`}
          value={quadrant}
          onChange={(e) =>
            onMoveQuadrant(task, e.target.value as EisenhowerQuadrant)
          }
          className="h-7 w-28 text-xs"
        >
          {QUADRANTS.map((q) => (
            <option key={q} value={q}>
              → {q}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

function DroppableQuadrant({
  quadrant,
  tasks,
  totalMinutes,
  timezone,
  dateFormat,
  onQuickCreate,
  onEdit,
  onMoveQuadrant,
}: {
  quadrant: EisenhowerQuadrant;
  tasks: Task[];
  totalMinutes: number;
  timezone: string;
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD";
  onQuickCreate: (q: EisenhowerQuadrant) => void;
  onEdit: (t: Task) => void;
  onMoveQuadrant: (t: Task, target: EisenhowerQuadrant) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: quadrant });
  const meta = QUADRANT_META[quadrant];

  return (
    <section
      ref={setNodeRef}
      aria-label={`${meta.code} — ${meta.title}`}
      data-quadrant={quadrant}
      className={`tahoe-glass flex min-h-[300px] flex-col rounded-[24px] overflow-hidden transition-all ${
        meta.borderClass
      } ${isOver ? "ring-2 ring-[#007AFF] bg-[#007AFF]/[0.07]" : ""}`}
    >
      <div
        className={`flex items-start justify-between gap-2 border-b border-slate-900/[0.06] px-4 py-3.5 backdrop-blur-md dark:border-white/[0.08] ${meta.headerClass}`}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold">{meta.code}</span>
            <span className="text-xs font-semibold">{meta.actionLabel}</span>
          </div>
          <p className="mt-0.5 text-xs opacity-85">{meta.title}</p>
          <p className="mt-0.5 text-[11px] opacity-75">{meta.subtitle}</p>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <div className="flex items-center gap-1.5">
            <Badge className="bg-white/80 text-slate-800 dark:bg-slate-900/80 dark:text-slate-200 tabular-nums">
              {tasks.length} việc
            </Badge>
            <Button
              size="icon"
              variant="outline"
              className="h-7 w-7 bg-white/80 dark:bg-slate-900/80"
              onClick={() => onQuickCreate(quadrant)}
              aria-label={`Tạo nhanh công việc trong ${quadrant}`}
              title={`Tạo nhanh trong ${quadrant}`}
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
          <span className="text-[11px] tabular-nums opacity-80">
            Tổng: {totalMinutes} phút
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 p-3">
        {tasks.length === 0 ? (
          <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-300/80 text-center text-xs text-slate-400 dark:border-slate-700">
            Kéo thả công việc vào {quadrant} hoặc nhấn nút + để thêm mới
          </div>
        ) : (
          tasks.map((task) => (
            <DraggableMatrixCard
              key={task.id}
              task={task}
              quadrant={quadrant}
              timezone={timezone}
              dateFormat={dateFormat}
              onEdit={onEdit}
              onMoveQuadrant={onMoveQuadrant}
            />
          ))
        )}
      </div>
    </section>
  );
}

export default function MatrixPage() {
  const profile = useUserProfile();
  const tasks = useTasks();

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";

  const [moduleFilter, setModuleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("OPEN");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [inspectTaskId, setInspectTaskId] = useState<string | null>(null);
  const [quickQuadrant, setQuickQuadrant] = useState<EisenhowerQuadrant>("Q1");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (!isTaskActive(t)) return false;
      if (moduleFilter !== "ALL" && t.module !== moduleFilter) return false;
      if (statusFilter === "OPEN") {
        if (t.status === "DONE" || t.status === "CANCELLED") return false;
      } else if (statusFilter !== "ALL" && t.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [tasks, moduleFilter, statusFilter]);

  const grouped = useMemo(() => {
    const map: Record<EisenhowerQuadrant, { items: Task[]; minutes: number }> = {
      Q1: { items: [], minutes: 0 },
      Q2: { items: [], minutes: 0 },
      Q3: { items: [], minutes: 0 },
      Q4: { items: [], minutes: 0 },
    };
    for (const t of filteredTasks) {
      const q = deriveQuadrant(t.importance, t.urgency);
      map[q].items.push(t);
      map[q].minutes += t.estimated_minutes ?? 0;
    }
    return map;
  }, [filteredTasks]);

  const handleMoveQuadrant = async (
    task: Task,
    target: EisenhowerQuadrant,
  ) => {
    const current = deriveQuadrant(task.importance, task.urgency);
    if (current === target) return;
    try {
      await TaskRepository.moveQuadrant(task.id, target);
      const hint =
        target === "Q3"
          ? " (Lưu ý: Không tự động ủy quyền khi chuyển sang Q3)."
          : target === "Q4"
            ? " (Lưu ý: Không tự động xóa khi chuyển sang Q4)."
            : "";
      toast.success(
        `Đã chuyển ${task.display_id} sang ${target} (cập nhật Quan trọng/Khẩn cấp).${hint}`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể chuyển góc phần tư.");
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const targetQuadrant = over.id as EisenhowerQuadrant;
    if (!QUADRANTS.includes(targetQuadrant)) return;
    const task = tasks.find((t) => t.id === String(active.id));
    if (!task) return;
    void handleMoveQuadrant(task, targetQuadrant);
  };

  const quickMeta = QUADRANT_META[quickQuadrant];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Ma trận Eisenhower
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Góc phần tư luôn được suy ra trực tiếp từ 2 thuộc tính Quan trọng & Khẩn cấp (BR-013) • Hỗ trợ kéo thả và chuyển bằng bàn phím.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Lọc theo phân hệ"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="w-40"
          >
            <option value="ALL">Tất cả phân hệ</option>
            {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
              <option key={m} value={m}>
                {MODULE_META[m].label}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-44"
          >
            <option value="OPEN">Đang mở (Mặc định)</option>
            <option value="ALL">Tất cả trạng thái</option>
            {(Object.keys(STATUS_META) as TaskStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <AlertBanner tone="info">
        Đang hiển thị <strong>{filteredTasks.length}</strong> công việc khớp trực tiếp với Sổ Công việc. Chuyển sang <strong>Q3</strong> không tự động giao việc cho AI; chuyển sang <strong>Q4</strong> không tự động xóa bản ghi.
      </AlertBanner>

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {QUADRANTS.map((q) => (
            <DroppableQuadrant
              key={q}
              quadrant={q}
              tasks={grouped[q].items}
              totalMinutes={grouped[q].minutes}
              timezone={timezone}
              dateFormat={dateFormat}
              onQuickCreate={(targetQ) => {
                setEditingTask(null);
                setQuickQuadrant(targetQ);
                setModalOpen(true);
              }}
              onEdit={(t) => setInspectTaskId(t.id)}
              onMoveQuadrant={(t, targetQ) => void handleMoveQuadrant(t, targetQ)}
            />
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
        defaultImportance={quickMeta.importance}
        defaultUrgency={quickMeta.urgency}
      />
    </div>
  );
}
