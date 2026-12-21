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
  getModuleLabel,
  getPriorityLabel,
  getQuadrantText,
  getStatusLabel,
  MODULE_META,
  PRIORITY_META,
  STATUS_META,
} from "@/domain/rules/taskRules";
import { resolveAppLocale, tr } from "@/lib/i18n";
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
          toast.success(`Copied ${displayId}`);
        })
      }
      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md bg-slate-900/[0.05] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:bg-[#007AFF]/12 hover:text-[#007AFF] dark:bg-white/[0.08] dark:text-slate-300 dark:hover:text-[#66B2FF] transition-colors cursor-pointer"
      title={displayId}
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

  const locale = resolveAppLocale(profile?.locale);
  const t = (vi: string, en: string) => tr(locale, vi, en);

  const task = useMemo(
    () => (taskId ? tasks.find((item) => item.id === taskId) ?? null : null),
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
      toast.success(`${task.display_id} → ${getStatusLabel(next, locale)}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("Không thể chuyển trạng thái.", "Could not change status.");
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
      toast.success(t(`Đã lưu nội dung ${task.display_id}.`, `Saved ${task.display_id}.`));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể lưu.", "Could not save."));
    }
  };

  return (
    <SlideOverDrawer
      open={Boolean(task)}
      onClose={() => {
        setStatusError(null);
        onClose();
      }}
      title={t(`Chi tiết công việc ${task.display_id}`, `Task Details ${task.display_id}`)}
      headerLeft={
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={MODULE_META[task.module].colorClass}>
            {getModuleLabel(task.module, locale)}
          </Badge>
          <span className="text-slate-400">/</span>
          <IssueKeyBadge displayId={task.display_id} />
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(task.display_id);
              toast.success(t(`Đã sao chép ${task.display_id}`, `Copied ${task.display_id}`));
            }}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            aria-label={t("Sao chép mã công việc", "Copy issue key")}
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
                  toast.success(
                    t(
                      `Đã ghim ${task.display_id} vào Trọng tâm hôm nay.`,
                      `Pinned ${task.display_id} to Daily Focus.`,
                    ),
                  );
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : t("Không thể ghim.", "Could not pin."));
                }
              }}
            >
              <Target className="h-3.5 w-3.5 text-[#007AFF]" />
              <span className="hidden sm:inline">{t("Trọng tâm", "Focus")}</span>
            </Button>
          )}
          {onOpenFullEdit && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpenFullEdit(task)}
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("Biểu mẫu đủ", "Full Form")}</span>
            </Button>
          )}
          {task.archived_at === null && (
            <Button
              size="icon"
              variant="ghost"
              className="h-7.5 w-7.5"
              onClick={async () => {
                const archivedId = task.id;
                const archivedCode = task.display_id;
                await TaskRepository.archive(archivedId);
                onClose();
                toast.success(t(`Đã lưu trữ ${archivedCode}.`, `Archived ${archivedCode}.`), {
                  action: {
                    label: t("Hoàn tác", "Undo"),
                    onClick: () => {
                      void TaskRepository.restore(archivedId).then(() =>
                        toast.success(t(`Đã khôi phục ${archivedCode}.`, `Restored ${archivedCode}.`)),
                      );
                    },
                  },
                });
              }}
              aria-label={t("Lưu trữ công việc", "Archive task")}
              title={t("Lưu trữ (Xóa mềm)", "Archive (Soft Delete)")}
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
            <AlertBanner
              tone="danger"
              title={t("Không thể chuyển trạng thái (Rào chắn quy tắc)", "Transition Blocked (Governance Gate)")}
            >
              <span className="inline-flex items-start gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                {statusError}
              </span>
            </AlertBanner>
          )}

          <form
            key={`${task.id}-${task.revision}`}
            onSubmit={handleSaveDetails}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.requestSubmit();
              }
            }}
            className="space-y-4"
          >
            <div>
              <Label htmlFor="jira-title">{t("Tiêu đề công việc", "Task Title")}</Label>
              <Input
                id="jira-title"
                name="title"
                defaultValue={task.title}
                className="text-base font-semibold h-10"
                required
              />
            </div>

            <div>
              <Label htmlFor="jira-desc">{t("Mô tả chi tiết", "Description")}</Label>
              <Textarea
                id="jira-desc"
                name="description"
                defaultValue={task.description ?? ""}
                placeholder={t("Bối cảnh, yêu cầu, ghi chú triển khai...", "Context, requirements, implementation notes...")}
                className="min-h-[90px]"
              />
            </div>

            <div>
              <Label htmlFor="jira-next">{t("Bước hành động tiếp theo (Next Action)", "Next Action")}</Label>
              <Input
                id="jira-next"
                name="next_action"
                defaultValue={task.next_action ?? ""}
                placeholder={t("Hành động cụ thể nhỏ nhất cần làm ngay...", "Smallest concrete next step...")}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-slate-900/[0.07] bg-white/45 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
              <div>
                <Label htmlFor="jira-criteria">{t("Tiêu chí hoàn thành (BR-003)", "Completion Criteria (BR-003)")}</Label>
                <Textarea
                  id="jira-criteria"
                  name="completion_criteria"
                  defaultValue={task.completion_criteria ?? ""}
                  placeholder={t("Điều kiện xác nhận DONE...", "Clear definition of DONE...")}
                  className="min-h-[70px]"
                />
              </div>
              <div>
                <Label htmlFor="jira-evidence">{t("Bằng chứng hoàn thành (BR-003)", "Completion Evidence (BR-003)")}</Label>
                <Textarea
                  id="jira-evidence"
                  name="evidence"
                  defaultValue={task.evidence ?? ""}
                  placeholder={t("Kết quả kiểm tra, đường dẫn, đối chiếu...", "Test output, links, verification proof...")}
                  className="min-h-[70px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="hidden sm:inline text-[11px] text-slate-400">
                {t("Mẹo: Nhấn ⌘↵ hoặc Ctrl+Enter để lưu nhanh", "Tip: Press ⌘↵ or Ctrl+Enter to save")}
              </span>
              <Button type="submit" size="sm">
                <Save className="h-3.5 w-3.5" />
                {t("Lưu nội dung & bằng chứng", "Save Details & Evidence")}
              </Button>
            </div>
          </form>

          {/* Linked Issues / Dependencies (Jira Linked Issues) */}
          <div className="space-y-2.5 pt-2 border-t border-slate-900/[0.07] dark:border-white/[0.08]">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Link2 className="h-3.5 w-3.5 text-[#007AFF]" />
              {t(`Công việc liên kết / Phụ thuộc (${taskDeps.length})`, `Linked Issues / Dependencies (${taskDeps.length})`)}
            </p>
            {taskDeps.length > 0 && (
              <div className="space-y-1.5">
                {taskDeps.map((dep) => {
                  const target = tasks.find((item) => item.id === dep.depends_on_task_id);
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
                        aria-label={t("Xóa liên kết", "Remove link")}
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
                <option value="">{t("Liên kết công việc khác...", "Link another task...")}</option>
                {tasks
                  .filter((item) => item.id !== task.id && item.archived_at === null)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.display_id} — {item.title}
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
                    toast.success(t("Đã liên kết công việc.", "Task linked."));
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : t("Không thể liên kết.", "Could not link."));
                  }
                }}
              >
                {t("Liên kết", "Link")}
              </Button>
            </div>
          </div>

          {linkedNotes.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-900/[0.07] dark:border-white/[0.08]">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t(`Ghi chú Kho tri thức liên quan (${linkedNotes.length})`, `Linked Knowledge Notes (${linkedNotes.length})`)}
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
              {t(`Lịch sử thay đổi (Activity & Audit — ${taskHistory.length})`, `Activity & Audit History (${taskHistory.length})`)}
            </p>
            {taskHistory.length === 0 ? (
              <p className="text-xs text-slate-400">{t("Chưa có lịch sử bổ sung.", "No recorded history yet.")}</p>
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
                        {formatDateTimeDisplay(log.timestamp, { timezone, dateFormat, locale: profile?.locale })}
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
            <Label htmlFor="jira-status">{t("Trạng thái quy trình (Workflow)", "Workflow Status")}</Label>
            <Select
              id="jira-status"
              value={task.status}
              onChange={(e) => void handleStatusChange(e.target.value as TaskStatus)}
              className="font-semibold"
            >
              {(Object.keys(STATUS_META) as TaskStatus[]).map((st) => (
                <option key={st} value={st}>
                  {getStatusLabel(st, locale)}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-900/[0.07] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {t("Chi tiết thuộc tính (Details)", "Details")}
            </p>

            <div>
              <Label htmlFor="jira-priority">{t("Ưu tiên", "Priority")}</Label>
              <div className="flex items-center gap-2">
                <PriorityIcon priority={task.priority} className="h-4 w-4 shrink-0" />
                <Select
                  id="jira-priority"
                  value={task.priority}
                  onChange={(e) =>
                    void TaskRepository.update(task.id, {
                      priority: e.target.value as TaskPriority,
                    }).then(() => toast.success(t("Đã cập nhật mức ưu tiên.", "Priority updated.")))
                  }
                  className="h-8 text-xs"
                >
                  {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                    <option key={p} value={p}>{getPriorityLabel(p, locale)}</option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="jira-quadrant">{t("Ma trận Eisenhower (BR-013)", "Eisenhower Matrix (BR-013)")}</Label>
              <Select
                id="jira-quadrant"
                value={quadrant}
                onChange={(e) =>
                  void TaskRepository.moveQuadrant(
                    task.id,
                    e.target.value as EisenhowerQuadrant,
                  ).then(() => toast.success(t(`Đã chuyển sang ${e.target.value}.`, `Moved to ${e.target.value}.`)))
                }
                className="h-8 text-xs"
              >
                {(["Q1", "Q2", "Q3", "Q4"] as EisenhowerQuadrant[]).map((q) => (
                  <option key={q} value={q}>
                    {q} — {getQuadrantText(q, locale).actionLabel}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="jira-due">{t("Hạn chót (BR-005)", "Due Date (BR-005)")}</Label>
              <Input
                id="jira-due"
                type="date"
                value={task.due_at ?? ""}
                onChange={(e) =>
                  void TaskRepository.update(task.id, {
                    due_at: e.target.value || null,
                  }).then(() => toast.success(t("Đã cập nhật hạn chót.", "Due date updated.")))
                }
                className="h-8 text-xs"
              />
            </div>

            <div>
              <Label htmlFor="jira-est">{t("Thời lượng ước tính (phút)", "Estimated Duration (min)")}</Label>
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
                  placeholder={t("Chưa ước tính", "Unestimated")}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="jira-agent">{t("Hỗ trợ AI (Manual Handoff)", "AI Support (Manual Handoff)")}</Label>
              <Select
                id="jira-agent"
                value={task.assigned_agent_id ?? ""}
                onChange={(e) =>
                  void TaskRepository.update(task.id, {
                    assigned_agent_id: e.target.value || null,
                  }).then(() => toast.success(t("Đã cập nhật tác nhân AI.", "AI agent updated.")))
                }
                className="h-8 text-xs"
              >
                <option value="">{t("Chủ sở hữu trực tiếp", "Direct Owner")}</option>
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
                  {t("Cổng phê duyệt (BR-004)", "Approval Gate (BR-004)")}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {linkedApproval
                    ? `${linkedApproval.request_code}: ${linkedApproval.status}`
                    : t("Chưa có yêu cầu phê duyệt hợp lệ.", "No valid approval request linked.")}
                </p>
                <Link
                  href="/approvals"
                  onClick={onClose}
                  className="inline-block text-[11px] font-medium text-[#007AFF] hover:underline"
                >
                  {t("Mở Trung tâm Phê duyệt →", "Open Approval Center →")}
                </Link>
              </div>
            )}
          </div>

          <div className="space-y-1 text-[11px] text-slate-500 px-1 tabular-nums">
            <p>{t("Phạm vi:", "Scope:")} <strong>{task.scope}</strong></p>
            <p>{t("Xác minh:", "Verification:")} <strong>{task.verification_status}</strong></p>
            <p>{t("Phiên bản:", "Revision:")} rev.{task.revision}</p>
            <p>{t("Tạo lúc:", "Created:")} {formatDateTimeDisplay(task.created_at, { timezone, dateFormat, locale: profile?.locale })}</p>
            <p>{t("Cập nhật:", "Updated:")} {formatDateTimeDisplay(task.updated_at, { timezone, dateFormat, locale: profile?.locale })}</p>
          </div>
        </div>
      </div>
    </SlideOverDrawer>
  );
}
