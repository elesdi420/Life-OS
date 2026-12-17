"use client";

import React, { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AlertTriangle, Link2, Trash2 } from "lucide-react";
import type {
  ImportanceLevel,
  Task,
  TaskModule,
  TaskPriority,
  TaskStatus,
  UrgencyLevel,
} from "@/domain/entities/types";
import {
  dataScopeSchema,
  importanceSchema,
  taskModuleSchema,
  taskPrioritySchema,
  taskStatusSchema,
  urgencySchema,
  verificationStatusSchema,
} from "@/domain/schemas";
import {
  deriveQuadrant,
  MODULE_META,
  PRIORITY_META,
  QUADRANT_META,
  STATUS_META,
} from "@/domain/rules/taskRules";
import { TaskRepository } from "@/lib/repositories";
import {
  useAgents,
  useApprovals,
  useProjectSpaces,
  useTaskDependencies,
  useTasks,
  useUserProfile,
} from "@/hooks/usePersonalOS";
import {
  Badge,
  Button,
  Input,
  Label,
  Modal,
  Select,
  Textarea,
} from "@/components/ui/primitives";

const taskFormSchema = z.object({
  display_id: z.string().trim().max(64).optional(),
  title: z.string().trim().min(2, "Tiêu đề tối thiểu 2 ký tự.").max(200),
  description: z.string().max(4000).optional(),
  module: taskModuleSchema,
  scope: dataScopeSchema,
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  importance: importanceSchema,
  urgency: urgencySchema,
  assigned_agent_id: z.string().optional(),
  due_at: z.string().optional(),
  estimated_minutes: z.string().optional(),
  next_action: z.string().max(500).optional(),
  completion_criteria: z.string().max(1000).optional(),
  evidence: z.string().max(2000).optional(),
  source_reference: z.string().max(500).optional(),
  verification_status: verificationStatusSchema,
  requires_approval: z.boolean(),
  approval_id: z.string().optional(),
  project_id: z.string().optional(),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

export function TaskFormModal(props: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  defaultModule?: TaskModule;
  defaultPriority?: TaskPriority;
  defaultImportance?: ImportanceLevel;
  defaultUrgency?: UrgencyLevel;
  defaultStatus?: TaskStatus;
  defaultProjectId?: string | null;
}) {
  const { open, onClose, task } = props;
  const profile = useUserProfile();
  const effectiveModule =
    props.defaultModule ?? profile?.preferences.default_task_module ?? "COMMAND";
  const effectivePriority =
    props.defaultPriority ?? profile?.preferences.default_task_priority ?? "P2";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? `Chỉnh sửa công việc ${task.display_id}` : "Tạo công việc mới"}
      description="Tuân thủ BR-001–BR-005 & BR-013 (Góc phần tư Eisenhower tự động suy ra từ Quan trọng & Khẩn cấp)."
      maxWidthClass="max-w-2xl"
    >
      {open && (
        <TaskFormInner
          key={`${task?.id ?? "new"}-${task?.revision ?? 0}-${effectiveModule}-${effectivePriority}-${props.defaultImportance ?? ""}-${props.defaultUrgency ?? ""}-${props.defaultStatus ?? ""}-${props.defaultProjectId ?? ""}`}
          {...props}
          defaultModule={effectiveModule}
          defaultPriority={effectivePriority}
        />
      )}
    </Modal>
  );
}

function TaskFormInner({
  onClose,
  task,
  defaultModule = "COMMAND",
  defaultPriority = "P2",
  defaultImportance = "HIGH",
  defaultUrgency = "LOW",
  defaultStatus = "NEW",
  defaultProjectId = null,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  defaultModule?: TaskModule;
  defaultPriority?: TaskPriority;
  defaultImportance?: ImportanceLevel;
  defaultUrgency?: UrgencyLevel;
  defaultStatus?: TaskStatus;
  defaultProjectId?: string | null;
}) {
  const agents = useAgents();
  const approvals = useApprovals();
  const projects = useProjectSpaces();
  const allTasks = useTasks();
  const allDependencies = useTaskDependencies();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [depTargetId, setDepTargetId] = useState("");
  const [depType, setDepType] = useState<"BLOCKS" | "RELATED">("BLOCKS");

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: task
      ? {
          display_id: task.display_id,
          title: task.title,
          description: task.description ?? "",
          module: task.module,
          scope: task.scope,
          status: task.status,
          priority: task.priority,
          importance: task.importance,
          urgency: task.urgency,
          assigned_agent_id: task.assigned_agent_id ?? "",
          due_at: task.due_at ?? "",
          estimated_minutes:
            task.estimated_minutes !== null ? String(task.estimated_minutes) : "",
          next_action: task.next_action ?? "",
          completion_criteria: task.completion_criteria ?? "",
          evidence: task.evidence ?? "",
          source_reference: task.source_reference ?? "",
          verification_status: task.verification_status,
          requires_approval: task.requires_approval,
          approval_id: task.approval_id ?? "",
          project_id: task.project_id ?? "",
        }
      : {
          display_id: "",
          title: "",
          description: "",
          module: defaultModule,
          scope: "PERSONAL",
          status: defaultStatus,
          priority: defaultPriority,
          importance: defaultImportance,
          urgency: defaultUrgency,
          assigned_agent_id: "",
          due_at: "",
          estimated_minutes: "",
          next_action: "",
          completion_criteria: "",
          evidence: "",
          source_reference: "",
          verification_status: "USER_REPORTED",
          requires_approval: false,
          approval_id: "",
          project_id: defaultProjectId ?? "",
        },
  });

  const watchImportance = useWatch({ control, name: "importance" });
  const watchUrgency = useWatch({ control, name: "urgency" });
  const watchScope = useWatch({ control, name: "scope" });
  const derivedQ = deriveQuadrant(
    watchImportance ?? "HIGH",
    watchUrgency ?? "LOW",
  );
  const quadrantMeta = QUADRANT_META[derivedQ];

  const taskDeps = task
    ? allDependencies.filter((d) => d.task_id === task.id)
    : [];

  const onSubmit = async (values: TaskFormValues) => {
    setSubmitError(null);
    let estMinutes: number | null = null;
    if (values.estimated_minutes && values.estimated_minutes.trim() !== "") {
      const parsed = Number(values.estimated_minutes.trim());
      if (!Number.isInteger(parsed) || parsed <= 0) {
        setSubmitError("Thời lượng ước tính phải là số nguyên dương (phút).");
        return;
      }
      estMinutes = parsed;
    }

    try {
      if (task) {
        await TaskRepository.update(task.id, {
          display_id: values.display_id?.trim() || task.display_id,
          title: values.title,
          description: values.description?.trim() || null,
          module: values.module,
          scope: values.scope,
          status: values.status,
          priority: values.priority,
          importance: values.importance,
          urgency: values.urgency,
          assigned_agent_id: values.assigned_agent_id || null,
          due_at: values.due_at?.trim() || null,
          estimated_minutes: estMinutes,
          next_action: values.next_action?.trim() || null,
          completion_criteria: values.completion_criteria?.trim() || null,
          evidence: values.evidence?.trim() || null,
          source_reference: values.source_reference?.trim() || null,
          verification_status: values.verification_status,
          requires_approval: values.requires_approval,
          approval_id: values.approval_id || null,
          project_id: values.project_id || null,
        });
        toast.success(`Đã cập nhật công việc ${task.display_id}.`);
      } else {
        const created = await TaskRepository.create({
          display_id: values.display_id?.trim() || undefined,
          title: values.title,
          description: values.description?.trim() || null,
          module: values.module,
          scope: values.scope,
          status: values.status,
          priority: values.priority,
          importance: values.importance,
          urgency: values.urgency,
          assigned_agent_id: values.assigned_agent_id || null,
          due_at: values.due_at?.trim() || null,
          estimated_minutes: estMinutes,
          next_action: values.next_action?.trim() || null,
          completion_criteria: values.completion_criteria?.trim() || null,
          evidence: values.evidence?.trim() || null,
          source_reference: values.source_reference?.trim() || null,
          verification_status: values.verification_status,
          requires_approval: values.requires_approval,
          approval_id: values.approval_id || null,
          project_id: values.project_id || null,
          is_demo: false,
        });
        toast.success(`Đã tạo công việc ${created.display_id}.`);
      }
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Không thể lưu công việc.";
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  const handleAddDependency = async () => {
    if (!task || !depTargetId) return;
    try {
      await TaskRepository.addDependency(task.id, depTargetId, depType);
      setDepTargetId("");
      toast.success("Đã thêm liên kết phụ thuộc.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể thêm phụ thuộc.");
    }
  };

  return (
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <Label htmlFor="task-title">Tiêu đề công việc *</Label>
            <Input
              id="task-title"
              placeholder="Ví dụ: Rà soát ngân sách tháng 12"
              {...register("title")}
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>
            )}
          </div>
          <div>
            <Label htmlFor="task-display-id">Mã hiển thị (tự sinh nếu trống)</Label>
            <Input
              id="task-display-id"
              placeholder="MODULE-YYYYMMDD-NNN"
              {...register("display_id")}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <Label htmlFor="task-module">Phân hệ</Label>
            <Select id="task-module" {...register("module")}>
              {(Object.keys(MODULE_META) as TaskModule[]).map((mod) => (
                <option key={mod} value={mod}>
                  {MODULE_META[mod].label}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="task-priority">Mức ưu tiên</Label>
            <Select id="task-priority" {...register("priority")}>
              {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="task-status">Trạng thái</Label>
            <Select id="task-status" {...register("status")}>
              {(Object.keys(STATUS_META) as TaskStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_META[st].label}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="task-scope">Phạm vi dữ liệu</Label>
            <Select id="task-scope" {...register("scope")}>
              <option value="PERSONAL">Cá nhân (PERSONAL)</option>
              <option value="PROJECT">Dự án phụ (PROJECT)</option>
              <option value="PROFESSIONAL_ABSTRACT">
                Công việc trừu tượng (Không mật)
              </option>
            </Select>
          </div>
        </div>

        {watchScope === "PROFESSIONAL_ABSTRACT" && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <strong>Quy tắc tách biệt dữ liệu công ty (BR-014):</strong> Chỉ ghi mô tả trừu tượng; không lưu thông tin khách hàng, hợp đồng, giá thương mại hoặc liên kết nội bộ bảo mật của công ty.
          </div>
        )}

        {/* Eisenhower Derivation */}
        <div className="rounded-2xl border border-slate-900/[0.07] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Phân loại Ma trận Eisenhower (suy dẫn tự động — BR-013)
            </span>
            <Badge className={quadrantMeta.badgeClass}>
              {quadrantMeta.code}: {quadrantMeta.actionLabel}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="task-importance">Mức độ quan trọng</Label>
              <Select id="task-importance" {...register("importance")}>
                <option value="HIGH">Cao (Quan trọng)</option>
                <option value="LOW">Thấp (Không quan trọng)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="task-urgency">Mức độ khẩn cấp</Label>
              <Select id="task-urgency" {...register("urgency")}>
                <option value="HIGH">Cao (Khẩn cấp)</option>
                <option value="LOW">Thấp (Không khẩn cấp)</option>
              </Select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <Label htmlFor="task-due">Hạn chót (để trống nếu chưa có)</Label>
            <Input id="task-due" type="date" {...register("due_at")} />
          </div>
          <div>
            <Label htmlFor="task-minutes">Thời lượng ước tính (phút)</Label>
            <Input
              id="task-minutes"
              type="number"
              min={1}
              placeholder="VD: 30"
              {...register("estimated_minutes")}
            />
          </div>
          <div>
            <Label htmlFor="task-agent">Hỗ trợ AI (bàn giao thủ công)</Label>
            <Select id="task-agent" {...register("assigned_agent_id")}>
              <option value="">Không gán tác nhân</option>
              {agents.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.name} ({ag.integration_status})
                </option>
              ))}
            </Select>
          </div>
        </div>

        {projects.length > 0 && (
          <div>
            <Label htmlFor="task-project">Không gian Dự án (Project Space)</Label>
            <Select id="task-project" {...register("project_id")}>
              <option value="">Không gắn dự án cụ thể</option>
              {projects
                .filter((p) => p.status !== "ARCHIVED" || p.id === task?.project_id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.code}] {p.name}
                  </option>
                ))}
            </Select>
          </div>
        )}

        <div>
          <Label htmlFor="task-desc">Mô tả chi tiết</Label>
          <Textarea
            id="task-desc"
            placeholder="Bối cảnh, ghi chú thực hiện..."
            {...register("description")}
          />
        </div>

        <div>
          <Label htmlFor="task-next-action">Bước hành động tiếp theo (Next Action)</Label>
          <Input
            id="task-next-action"
            placeholder="Hành động cụ thể nhỏ nhất cần làm ngay..."
            {...register("next_action")}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="task-criteria">
              Tiêu chí hoàn thành (Bắt buộc để chuyển DONE — BR-003)
            </Label>
            <Textarea
              id="task-criteria"
              placeholder="Điều kiện rõ ràng xác nhận đã xong..."
              {...register("completion_criteria")}
            />
          </div>
          <div>
            <Label htmlFor="task-evidence">
              Bằng chứng hoàn thành (Bắt buộc để chuyển DONE — BR-003)
            </Label>
            <Textarea
              id="task-evidence"
              placeholder="Liên kết, ghi chú đối chiếu, kết quả kiểm tra..."
              {...register("evidence")}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="task-source-ref">Nguồn tham chiếu (Source Reference)</Label>
            <Input
              id="task-source-ref"
              placeholder="VD: Master Control / Finance OS..."
              {...register("source_reference")}
            />
          </div>
          <div>
            <Label htmlFor="task-verif">Trạng thái xác minh</Label>
            <Select id="task-verif" {...register("verification_status")}>
              <option value="USER_REPORTED">Người dùng tự ghi nhận (USER_REPORTED)</option>
              <option value="VERIFIED">Đã xác minh (VERIFIED)</option>
              <option value="UNVERIFIED">Chưa xác minh (UNVERIFIED)</option>
            </Select>
          </div>
        </div>

        {/* Approval linkage (BR-004) */}
        <div className="rounded-2xl border border-slate-900/[0.07] bg-white/45 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03] space-y-2.5">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              {...register("requires_approval")}
            />
            <span>Công việc này yêu cầu phê duyệt hợp lệ trước khi hoàn thành (BR-004)</span>
          </label>
          <div>
            <Label htmlFor="task-approval-id">Liên kết yêu cầu phê duyệt (Approval)</Label>
            <Select id="task-approval-id" {...register("approval_id")}>
              <option value="">Chưa gắn yêu cầu phê duyệt</option>
              {approvals.map((apr) => (
                <option key={apr.id} value={apr.id}>
                  {apr.request_code} [{apr.status}] — {apr.requested_action}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Task Dependencies (when editing existing task) */}
        {task && (
          <div className="rounded-2xl border border-slate-900/[0.07] bg-white/45 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03] space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Link2 className="h-3.5 w-3.5" />
              Phụ thuộc công việc (Dependencies)
            </p>
            {taskDeps.length > 0 && (
              <ul className="space-y-1">
                {taskDeps.map((dep) => {
                  const target = allTasks.find(
                    (t) => t.id === dep.depends_on_task_id,
                  );
                  return (
                    <li
                      key={dep.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/60 px-2.5 py-1.5 text-xs dark:bg-white/[0.05]"
                    >
                      <span>
                        <Badge className="mr-1.5 bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {dep.dependency_type}
                        </Badge>
                        {target
                          ? `${target.display_id} — ${target.title}`
                          : dep.depends_on_task_id}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void TaskRepository.removeDependency(dep.id)}
                        aria-label="Xóa phụ thuộc"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              <Select
                value={depTargetId}
                onChange={(e) => setDepTargetId(e.target.value)}
                className="flex-1 min-w-[200px]"
              >
                <option value="">Chọn công việc phụ thuộc...</option>
                {allTasks
                  .filter((t) => t.id !== task.id && t.archived_at === null)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.display_id} — {t.title}
                    </option>
                  ))}
              </Select>
              <Select
                value={depType}
                onChange={(e) =>
                  setDepType(e.target.value as "BLOCKS" | "RELATED")
                }
                className="w-32"
              >
                <option value="BLOCKS">BLOCKS</option>
                <option value="RELATED">RELATED</option>
              </Select>
              <Button
                variant="outline"
                size="md"
                onClick={handleAddDependency}
                disabled={!depTargetId}
              >
                Thêm
              </Button>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-900/[0.07] pt-4 dark:border-white/[0.08]">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {task ? "Lưu thay đổi" : "Tạo công việc"}
          </Button>
        </div>
      </form>
  );
}
