"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ChevronDown,
  ChevronUp,
  ChevronsUp,
  Clock,
  Copy,
  Edit3,
  Equal,
  History,
  Link2,
  Save,
  ShieldCheck,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EisenhowerQuadrant,
  Task,
  TaskPriority,
  TaskStatus,
} from "@/domain/entities/types";
import {
  deriveQuadrant,
  MODULE_META,
  PRIORITY_META,
  QUADRANT_META,
  STATUS_META,
} from "@/domain/rules/taskRules";
import { DailyFocusRepository, TaskRepository } from "@/lib/repositories";
import {
  useAgents,
  useApprovals,
  useAuditLogs,
  useKnowledgeNotes,
  useTaskDependencies,
  useTasks,
  useUserProfile,
} from "@/hooks/usePersonalOS";
import {
  DEFAULT_TIMEZONE,
  formatDateTimeDisplay,
  getDateKeyInTimezone,
} from "@/lib/dates";
import {
  AlertBanner,
  Badge,
  Button,
  DemoBadge,
  Input,
  Label,
  Select,
  SlideOverDrawer,
  Textarea,
} from "@/components/ui/primitives";

export function PriorityIcon({
  priority,
  className = "h-3.5 w-3.5",
}: {
  priority: TaskPriority;
  className?: string;
}) {
  if (priority === "P0") return <ChevronsUp className={`${className} text-[#FF3B30] dark:text-[#FF453A]`} aria-label="P0 Critical" />;
  if (priority === "P1") return <ChevronUp className={`${className} text-[#FF9500] dark:text-[#FF9F0A]`} aria-label="P1 High" />;
  if (priority === "P2") return <Equal className={`${className} text-[#007AFF] dark:text-[#0A84FF]`} aria-label="P2 Normal" />;
  return <ChevronDown className={`${className} text-slate-400`} aria-label="P3 Low" />;
}

export function IssueKeyBadge({
  displayId,
  onClick,
}: {
  displayId: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={
        onClick ??
        (() => {
          void navigator.clipboard.writeText(displayId);
          toast.success(`Đã sao chép mã ${displayId}`);
        })
      }
      className="inline-flex items-center gap-1 rounded-md bg-slate-900/[0.05] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:bg-[#007AFF]/12 hover:text-[#007AFF] dark:bg-white/[0.08] dark:text-slate-300 dark:hover:text-[#66B2FF] transition-colors cursor-pointer"
      title="Nhấn để mở hoặc sao chép mã công việc"
    >
      {displayId}
    </button>
  );
}

export function JiraIssueDrawer({
  taskId,
  onClose,
  onOpenFullEdit,
}: {
  taskId: string | null;
  onClose: () => void;
  onOpenFullEdit?: (task: Task) => void;
}) {
  const tasks = useTasks();
  const profile = useUserProfile();
  const agents = useAgents();
  const approvals = useApprovals();
  const allDeps = useTaskDependencies();
  const notes = useKnowledgeNotes();
  const allLogs = useAuditLogs(300);

  const task = useMemo(
    () => (taskId ? tasks.find((t) => t.id === taskId) ?? null : null),
    [taskId, tasks],
  );

  const [statusError, setStatusError] = useState<string | null>(null);
  const [depTargetId, setDepTargetId] = useState("");
  const [depType, setDepType] = useState<"BLOCKS" | "RELATED">("BLOCKS");

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);

  const taskDeps = useMemo(
    () => (task ? allDeps.filter((d) => d.task_id === task.id) : []),
    [allDeps, task],
  );
  const linkedNotes = useMemo(
    () => (task ? notes.filter((n) => n.linked_task_id === task.id) : []),
    [notes, task],
  );
  const taskHistory = useMemo(
    () => (task ? allLogs.filter((l) => l.entity_id === task.id).slice(0, 20) : []),
    [allLogs, task],
  );
  const linkedApproval = useMemo(
    () =>
      task
        ? approvals.find(
            (a) =>
              (task.approval_id && a.id === task.approval_id) ||
              (a.target_entity === "TASK" && a.target_id === task.id),
          ) ?? null
        : null,
    [approvals, task],
  );

  if (!task) return null;

  const quadrant = deriveQuadrant(task.importance, task.urgency);

  const handleStatusChange = async (next: TaskStatus) => {
    setStatusError(null);
    try {
      await TaskRepository.updateStatus(task.id, next);
      toast.success(`${task.display_id} → ${STATUS_META[next].label}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Không thể chuyển trạng thái.";
      setStatusError(msg);
      toast.error(msg);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setStatusError(null);
    try {
      await TaskRepository.update(task.id, {
        title: String(fd.get("title") ?? task.title),
        description: String(fd.get("description") ?? "").trim() || null,
        next_action: String(fd.get("next_action") ?? "").trim() || null,
        completion_criteria: String(fd.get("completion_criteria") ?? "").trim() || null,
        evidence: String(fd.get("evidence") ?? "").trim() || null,
      });
      toast.success(`Đã lưu nội dung ${task.display_id}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể lưu.");
    }
  };

  return (
    <SlideOverDrawer
      open={Boolean(task)}
      onClose={() => {
        setStatusError(null);
        onClose();
      }}
      title={`Chi tiết công việc ${task.display_id}`}
      headerLeft={
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={MODULE_META[task.module].colorClass}>
            {MODULE_META[task.module].label}
          </Badge>
          <span className="text-slate-400">/</span>
          <IssueKeyBadge displayId={task.display_id} />
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(task.display_id);
              toast.success(`Đã sao chép ${task.display_id}`);
            }}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Sao chép mã công việc"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          {task.is_demo && <DemoBadge />}
        </div>
      }
      headerRight={
        <>
          {task.archived_at === null && task.status !== "DONE" && task.status !== "CANCELLED" && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await DailyFocusRepository.addFocusTask(todayKey, task.id, true);
                  toast.success(`Đã ghim ${task.display_id} vào Trọng tâm hôm nay.`);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Không thể ghim.");
                }
              }}
            >
              <Target className="h-3.5 w-3.5 text-[#007AFF]" />
              <span className="hidden sm:inline">Trọng tâm</span>
            </Button>
          )}
          {onOpenFullEdit && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpenFullEdit(task)}
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Biểu mẫu đủ</span>
            </Button>
          )}
          {task.archived_at === null && (
            <Button
              size="icon"
              variant="ghost"
              className="h-7.5 w-7.5"
              onClick={async () => {
                await TaskRepository.archive(task.id);
                toast.success(`Đã lưu trữ ${task.display_id}.`);
                onClose();
              }}
              aria-label="Lưu trữ công việc"
              title="Lưu trữ (Xóa mềm)"
            >
              <Archive className="h-3.5 w-3.5 text-slate-500" />
            </Button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 min-h-full">
        {/* LEFT PANE: Jira Issue Body */}
        <div className="lg:col-span-2 p-5 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-900/[0.08] dark:border-white/[0.08]">
          {statusError && (
            <AlertBanner tone="danger" title="Không thể chuyển trạng thái (Rào chắn quy tắc)">
              <span className="inline-flex items-start gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                {statusError}
              </span>
            </AlertBanner>
          )}

          <form key={`${task.id}-${task.revision}`} onSubmit={handleSaveDetails} className="space-y-4">
            <div>
              <Label htmlFor="jira-title">Tiêu đề công việc</Label>
              <Input
                id="jira-title"
                name="title"
                defaultValue={task.title}
                className="text-base font-semibold h-10"
                required
              />
            </div>

            <div>
              <Label htmlFor="jira-desc">Mô tả chi tiết</Label>
              <Textarea
                id="jira-desc"
                name="description"
                defaultValue={task.description ?? ""}
                placeholder="Bối cảnh, yêu cầu, ghi chú triển khai..."
                className="min-h-[90px]"
              />
            </div>

            <div>
              <Label htmlFor="jira-next">Bước hành động tiếp theo (Next Action)</Label>
              <Input
                id="jira-next"
                name="next_action"
                defaultValue={task.next_action ?? ""}
                placeholder="Hành động cụ thể nhỏ nhất cần làm ngay..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-slate-900/[0.07] bg-white/45 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
              <div>
                <Label htmlFor="jira-criteria">Tiêu chí hoàn thành (BR-003)</Label>
                <Textarea
                  id="jira-criteria"
                  name="completion_criteria"
                  defaultValue={task.completion_criteria ?? ""}
                  placeholder="Điều kiện xác nhận DONE..."
                  className="min-h-[70px]"
                />
              </div>
              <div>
                <Label htmlFor="jira-evidence">Bằng chứng hoàn thành (BR-003)</Label>
                <Textarea
                  id="jira-evidence"
                  name="evidence"
                  defaultValue={task.evidence ?? ""}
                  placeholder="Kết quả kiểm tra, đường dẫn, đối chiếu..."
                  className="min-h-[70px]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm">
                <Save className="h-3.5 w-3.5" />
                Lưu nội dung & bằng chứng
              </Button>
            </div>
          </form>

          {/* Linked Issues / Dependencies (Jira Linked Issues) */}
          <div className="space-y-2.5 pt-2 border-t border-slate-900/[0.07] dark:border-white/[0.08]">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Link2 className="h-3.5 w-3.5 text-[#007AFF]" />
              Công việc liên kết / Phụ thuộc ({taskDeps.length})
            </p>
            {taskDeps.length > 0 && (
              <div className="space-y-1.5">
                {taskDeps.map((dep) => {
                  const target = tasks.find((t) => t.id === dep.depends_on_task_id);
                  return (
                    <div
                      key={dep.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-900/[0.07] bg-white/55 px-3 py-2 text-xs dark:border-white/[0.08] dark:bg-white/[0.04]"
                    >
                      <span className="truncate">
                        <Badge className="mr-2 bg-slate-900/[0.07] text-slate-700 dark:bg-white/[0.1] dark:text-slate-200">
                          {dep.dependency_type}
                        </Badge>
                        {target ? `${target.display_id} — ${target.title}` : dep.depends_on_task_id}
                      </span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6.5 w-6.5"
                        onClick={() => void TaskRepository.removeDependency(dep.id)}
                        aria-label="Xóa liên kết"
                      >
                        <Trash2 className="h-3 w-3 text-[#FF3B30]" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Select
                value={depTargetId}
                onChange={(e) => setDepTargetId(e.target.value)}
                className="flex-1 min-w-[180px] h-8 text-xs"
              >
                <option value="">Liên kết công việc khác...</option>
                {tasks
                  .filter((t) => t.id !== task.id && t.archived_at === null)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.display_id} — {t.title}
                    </option>
                  ))}
              </Select>
              <Select
                value={depType}
                onChange={(e) => setDepType(e.target.value as "BLOCKS" | "RELATED")}
                className="w-28 h-8 text-xs"
              >
                <option value="BLOCKS">BLOCKS</option>
                <option value="RELATED">RELATED</option>
              </Select>
              <Button
                size="sm"
                variant="outline"
                disabled={!depTargetId}
                onClick={async () => {
                  try {
                    await TaskRepository.addDependency(task.id, depTargetId, depType);
                    setDepTargetId("");
                    toast.success("Đã liên kết công việc.");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Không thể liên kết.");
                  }
                }}
              >
                Liên kết
              </Button>
            </div>
          </div>

          {linkedNotes.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-900/[0.07] dark:border-white/[0.08]">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ghi chú Kho tri thức liên quan ({linkedNotes.length})
              </p>
              {linkedNotes.map((n) => (
                <div key={n.id} className="rounded-xl bg-white/50 p-2.5 text-xs dark:bg-white/[0.04]">
                  <p className="font-semibold">{n.title}</p>
                  <p className="mt-0.5 text-slate-500 line-clamp-2">{n.content}</p>
                </div>
              ))}
            </div>
          )}

          {/* Jira Issue Activity / Audit History */}
          <div className="space-y-2 pt-2 border-t border-slate-900/[0.07] dark:border-white/[0.08]">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <History className="h-3.5 w-3.5 text-[#007AFF]" />
              Lịch sử thay đổi (Activity & Audit — {taskHistory.length})
            </p>
            {taskHistory.length === 0 ? (
              <p className="text-xs text-slate-400">Chưa có lịch sử bổ sung.</p>
            ) : (
              <ul className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {taskHistory.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-xl border border-slate-900/[0.06] bg-white/45 px-3 py-2 text-xs dark:border-white/[0.07] dark:bg-white/[0.03]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-[#007AFF] dark:text-[#66B2FF]">
                        {log.action}
                      </span>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {formatDateTimeDisplay(log.timestamp, { timezone, dateFormat })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-700 dark:text-slate-300">
                      {log.detail ?? log.result}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* RIGHT PANE: Jira Details Metadata Panel */}
        <div className="p-5 space-y-4 bg-slate-900/[0.02] dark:bg-white/[0.02] text-xs">
          <div>
            <Label htmlFor="jira-status">Trạng thái quy trình (Workflow)</Label>
            <Select
              id="jira-status"
              value={task.status}
              onChange={(e) => void handleStatusChange(e.target.value as TaskStatus)}
              className="font-semibold"
            >
              {(Object.keys(STATUS_META) as TaskStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_META[st].label}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-900/[0.07] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Chi tiết thuộc tính (Details)
            </p>

            <div>
              <Label htmlFor="jira-priority">Ưu tiên</Label>
              <div className="flex items-center gap-2">
                <PriorityIcon priority={task.priority} className="h-4 w-4 shrink-0" />
                <Select
                  id="jira-priority"
                  value={task.priority}
                  onChange={(e) =>
                    void TaskRepository.update(task.id, {
                      priority: e.target.value as TaskPriority,
                    }).then(() => toast.success("Đã cập nhật mức ưu tiên."))
                  }
                  className="h-8 text-xs"
                >
                  {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                    <option key={p} value={p}>{PRIORITY_META[p].label}</option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="jira-quadrant">Ma trận Eisenhower (BR-013)</Label>
              <Select
                id="jira-quadrant"
                value={quadrant}
                onChange={(e) =>
                  void TaskRepository.moveQuadrant(
                    task.id,
                    e.target.value as EisenhowerQuadrant,
                  ).then(() => toast.success(`Đã chuyển sang ${e.target.value}.`))
                }
                className="h-8 text-xs"
              >
                {(["Q1", "Q2", "Q3", "Q4"] as EisenhowerQuadrant[]).map((q) => (
                  <option key={q} value={q}>
                    {q} — {QUADRANT_META[q].actionLabel}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="jira-due">Hạn chót (BR-005)</Label>
              <Input
                id="jira-due"
                type="date"
                value={task.due_at ?? ""}
                onChange={(e) =>
                  void TaskRepository.update(task.id, {
                    due_at: e.target.value || null,
                  }).then(() => toast.success("Đã cập nhật hạn chót."))
                }
                className="h-8 text-xs"
              />
            </div>

            <div>
              <Label htmlFor="jira-est">Thời lượng ước tính (phút)</Label>
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <Input
                  id="jira-est"
                  type="number"
                  min={1}
                  defaultValue={task.estimated_minutes ?? ""}
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    const parsed = val ? Number(val) : null;
                    if (parsed !== task.estimated_minutes && (parsed === null || (Number.isInteger(parsed) && parsed > 0))) {
                      void TaskRepository.update(task.id, { estimated_minutes: parsed });
                    }
                  }}
                  placeholder="Chưa ước tính"
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="jira-agent">Hỗ trợ AI (Manual Handoff)</Label>
              <Select
                id="jira-agent"
                value={task.assigned_agent_id ?? ""}
                onChange={(e) =>
                  void TaskRepository.update(task.id, {
                    assigned_agent_id: e.target.value || null,
                  }).then(() => toast.success("Đã cập nhật tác nhân AI."))
                }
                className="h-8 text-xs"
              >
                <option value="">Chủ sở hữu trực tiếp</option>
                {agents.map((ag) => (
                  <option key={ag.id} value={ag.id}>
                    {ag.name} ({ag.integration_status})
                  </option>
                ))}
              </Select>
            </div>

            {(task.requires_approval || linkedApproval) && (
              <div className="rounded-xl border border-rose-400/30 bg-rose-500/[0.08] p-2.5 space-y-1">
                <p className="font-semibold flex items-center gap-1 text-rose-700 dark:text-rose-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Cổng phê duyệt (BR-004)
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {linkedApproval
                    ? `${linkedApproval.request_code}: ${linkedApproval.status}`
                    : "Chưa có yêu cầu phê duyệt hợp lệ."}
                </p>
                <Link
                  href="/approvals"
                  onClick={onClose}
                  className="inline-block text-[11px] font-medium text-[#007AFF] hover:underline"
                >
                  Mở Trung tâm Phê duyệt →
                </Link>
              </div>
            )}
          </div>

          <div className="space-y-1 text-[11px] text-slate-500 px-1 tabular-nums">
            <p>Phạm vi: <strong>{task.scope}</strong></p>
            <p>Xác minh: <strong>{task.verification_status}</strong></p>
            <p>Phiên bản: rev.{task.revision}</p>
            <p>Tạo lúc: {formatDateTimeDisplay(task.created_at, { timezone, dateFormat })}</p>
            <p>Cập nhật: {formatDateTimeDisplay(task.updated_at, { timezone, dateFormat })}</p>
          </div>
        </div>
      </div>
    </SlideOverDrawer>
  );
}
