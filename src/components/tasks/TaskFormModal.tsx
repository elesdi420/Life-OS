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
  getModuleLabel,
  getPriorityLabel,
  getQuadrantText,
  getStatusLabel,
  MODULE_META,
  PRIORITY_META,
  QUADRANT_META,
  STATUS_META,
} from "@/domain/rules/taskRules";
import { type AppLocale, resolveAppLocale, tr } from "@/lib/i18n";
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
  title: z.string().trim().min(2, "Tiêu đề tối thiểu 2 ký tự / Title must be at least 2 characters.").max(200),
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
  const locale = resolveAppLocale(profile?.locale);
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const effectiveModule =
    props.defaultModule ?? profile?.preferences.default_task_module ?? "COMMAND";
  const effectivePriority =
    props.defaultPriority ?? profile?.preferences.default_task_priority ?? "P2";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        task
          ? t(`Chỉnh sửa công việc ${task.display_id}`, `Edit Task ${task.display_id}`)
          : t("Tạo công việc mới", "Create New Task")
      }
      description={t(
        "Tuân thủ BR-001–BR-005 & BR-013 (Góc phần tư Eisenhower tự động suy ra từ Quan trọng & Khẩn cấp).",
        "Enforces BR-001–BR-005 & BR-013 (Eisenhower quadrant is derived automatically from Importance & Urgency).",
      )}
      maxWidthClass="max-w-2xl"
    >
      {open && (
        <TaskFormInner
          key={`${task?.id ?? "new"}-${task?.revision ?? 0}-${effectiveModule}-${effectivePriority}-${props.defaultImportance ?? ""}-${props.defaultUrgency ?? ""}-${props.defaultStatus ?? ""}-${props.defaultProjectId ?? ""}`}
          {...props}
          locale={locale}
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
  locale,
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
  locale: AppLocale;
  defaultModule?: TaskModule;
  defaultPriority?: TaskPriority;
  defaultImportance?: ImportanceLevel;
  defaultUrgency?: UrgencyLevel;
  defaultStatus?: TaskStatus;
  defaultProjectId?: string | null;
}) {
  const t = (vi: string, en: string) => tr(locale, vi, en);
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
  const quadrantText = getQuadrantText(derivedQ, locale);

  const taskDeps = task
    ? allDependencies.filter((d) => d.task_id === task.id)
    : [];

  const onSubmit = async (values: TaskFormValues) => {
    setSubmitError(null);
    let estMinutes: number | null = null;
    if (values.estimated_minutes && values.estimated_minutes.trim() !== "") {
      const parsed = Number(values.estimated_minutes.trim());
      if (!Number.isInteger(parsed) || parsed <= 0) {
        setSubmitError(
          t(
            "Thời lượng ước tính phải là số nguyên dương (phút).",
            "Estimated duration must be a positive integer (minutes).",
          ),
        );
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
        toast.success(t(`Đã cập nhật công việc ${task.display_id}.`, `Updated task ${task.display_id}.`));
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
        toast.success(t(`Đã tạo công việc ${created.display_id}.`, `Created task ${created.display_id}.`));
      }
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t("Không thể lưu công việc.", "Could not save task.");
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  const handleAddDependency = async () => {
    if (!task || !depTargetId) return;
    try {
      await TaskRepository.addDependency(task.id, depTargetId, depType);
      setDepTargetId("");
      toast.success(t("Đã thêm liên kết phụ thuộc.", "Dependency added."));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể thêm phụ thuộc.", "Could not add dependency."));
    }
  };

  return (
      <form
        onSubmit={handleSubmit(onSubmit)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            void handleSubmit(onSubmit)();
          }
        }}
        className="space-y-4"
      >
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
            <Label htmlFor="task-title">{t("Tiêu đề công việc *", "Task Title *")}</Label>
            <Input
              id="task-title"
              autoFocus
              placeholder={t("Ví dụ: Rà soát ngân sách tháng 12", "e.g. Ship v1.0 pricing page")}
              {...register("title")}
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>
            )}
          </div>
          <div>
            <Label htmlFor="task-display-id">{t("Mã hiển thị (tự sinh nếu trống)", "Display Key (auto if blank)")}</Label>
            <Input
              id="task-display-id"
              placeholder="MODULE-YYYYMMDD-NNN"
              {...register("display_id")}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <Label htmlFor="task-module">{t("Phân hệ", "Module")}</Label>
            <Select id="task-module" {...register("module")}>
              {(Object.keys(MODULE_META) as TaskModule[]).map((mod) => (
                <option key={mod} value={mod}>
                  {getModuleLabel(mod, locale)}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="task-priority">{t("Mức ưu tiên", "Priority")}</Label>
            <Select id="task-priority" {...register("priority")}>
              {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                <option key={p} value={p}>
                  {getPriorityLabel(p, locale)}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="task-status">{t("Trạng thái", "Status")}</Label>
            <Select id="task-status" {...register("status")}>
              {(Object.keys(STATUS_META) as TaskStatus[]).map((st) => (
                <option key={st} value={st}>
                  {getStatusLabel(st, locale)}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="task-scope">{t("Phạm vi dữ liệu", "Data Scope")}</Label>
            <Select id="task-scope" {...register("scope")}>
              <option value="PERSONAL">{t("Cá nhân (PERSONAL)", "Personal (PERSONAL)")}</option>
              <option value="PROJECT">{t("Dự án phụ (PROJECT)", "Project (PROJECT)")}</option>
              <option value="PROFESSIONAL_ABSTRACT">
                {t("Công việc trừu tượng (Không mật)", "Abstract Work (Non-Confidential)")}
              </option>
            </Select>
          </div>
        </div>

        {watchScope === "PROFESSIONAL_ABSTRACT" && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            {locale === "en" ? (
              <>
                <strong>Company Data Isolation (BR-014):</strong> Keep descriptions abstract; never store client data, contracts, commercial pricing, or confidential employer links here.
              </>
            ) : (
              <>
                <strong>Quy tắc tách biệt dữ liệu công ty (BR-014):</strong> Chỉ ghi mô tả trừu tượng; không lưu thông tin khách hàng, hợp đồng, giá thương mại hoặc liên kết nội bộ bảo mật của công ty.
              </>
            )}
          </div>
        )}

        {/* Eisenhower Derivation */}
        <div className="rounded-2xl border border-slate-900/[0.07] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t(
                "Phân loại Ma trận Eisenhower (suy dẫn tự động — BR-013)",
                "Eisenhower Matrix Classification (auto-derived — BR-013)",
              )}
            </span>
            <Badge className={quadrantMeta.badgeClass}>
              {quadrantMeta.code}: {quadrantText.actionLabel}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="task-importance">{t("Mức độ quan trọng", "Importance")}</Label>
              <Select id="task-importance" {...register("importance")}>
                <option value="HIGH">{t("Cao (Quan trọng)", "High (Important)")}</option>
                <option value="LOW">{t("Thấp (Không quan trọng)", "Low (Not Important)")}</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="task-urgency">{t("Mức độ khẩn cấp", "Urgency")}</Label>
              <Select id="task-urgency" {...register("urgency")}>
                <option value="HIGH">{t("Cao (Khẩn cấp)", "High (Urgent)")}</option>
                <option value="LOW">{t("Thấp (Không khẩn cấp)", "Low (Not Urgent)")}</option>
              </Select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <Label htmlFor="task-due">{t("Hạn chót (để trống nếu chưa có)", "Due Date (blank if none)")}</Label>
            <Input id="task-due" type="date" {...register("due_at")} />
          </div>
          <div>
            <Label htmlFor="task-minutes">{t("Thời lượng ước tính (phút)", "Estimated Duration (min)")}</Label>
            <Input
              id="task-minutes"
              type="number"
              min={1}
              placeholder={t("VD: 30", "e.g. 30")}
              {...register("estimated_minutes")}
            />
          </div>
          <div>
            <Label htmlFor="task-agent">{t("Hỗ trợ AI (bàn giao thủ công)", "AI Support (Manual Handoff)")}</Label>
            <Select id="task-agent" {...register("assigned_agent_id")}>
              <option value="">{t("Không gán tác nhân", "No agent assigned")}</option>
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
            <Label htmlFor="task-project">{t("Không gian Dự án (Project Space)", "Project Space")}</Label>
            <Select id="task-project" {...register("project_id")}>
              <option value="">{t("Không gắn dự án cụ thể", "No specific project")}</option>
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
          <Label htmlFor="task-desc">{t("Mô tả chi tiết", "Description")}</Label>
          <Textarea
            id="task-desc"
            placeholder={t("Bối cảnh, ghi chú thực hiện...", "Context, execution notes...")}
            {...register("description")}
          />
        </div>

        <div>
          <Label htmlFor="task-next-action">{t("Bước hành động tiếp theo (Next Action)", "Next Action")}</Label>
          <Input
            id="task-next-action"
            placeholder={t("Hành động cụ thể nhỏ nhất cần làm ngay...", "Smallest concrete next step...")}
            {...register("next_action")}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="task-criteria">
              {t(
                "Tiêu chí hoàn thành (Bắt buộc để chuyển DONE — BR-003)",
                "Completion Criteria (Required for DONE — BR-003)",
              )}
            </Label>
            <Textarea
              id="task-criteria"
              placeholder={t("Điều kiện rõ ràng xác nhận đã xong...", "Clear definition of done...")}
              {...register("completion_criteria")}
            />
          </div>
          <div>
            <Label htmlFor="task-evidence">
              {t(
                "Bằng chứng hoàn thành (Bắt buộc để chuyển DONE — BR-003)",
                "Completion Evidence (Required for DONE — BR-003)",
              )}
            </Label>
            <Textarea
              id="task-evidence"
              placeholder={t("Liên kết, ghi chú đối chiếu, kết quả kiểm tra...", "Links, verification notes, test proof...")}
              {...register("evidence")}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="task-source-ref">{t("Nguồn tham chiếu (Source Reference)", "Source Reference")}</Label>
            <Input
              id="task-source-ref"
              placeholder={t("VD: Master Control / Finance OS...", "e.g. GitHub PR #42, Notion...")}
              {...register("source_reference")}
            />
          </div>
          <div>
            <Label htmlFor="task-verif">{t("Trạng thái xác minh", "Verification Status")}</Label>
            <Select id="task-verif" {...register("verification_status")}>
              <option value="USER_REPORTED">{t("Người dùng tự ghi nhận (USER_REPORTED)", "User Reported (USER_REPORTED)")}</option>
              <option value="VERIFIED">{t("Đã xác minh (VERIFIED)", "Verified (VERIFIED)")}</option>
              <option value="UNVERIFIED">{t("Chưa xác minh (UNVERIFIED)", "Unverified (UNVERIFIED)")}</option>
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
            <span>
              {t(
                "Công việc này yêu cầu phê duyệt hợp lệ trước khi hoàn thành (BR-004)",
                "This task requires valid owner approval before completion (BR-004)",
              )}
            </span>
          </label>
          <div>
            <Label htmlFor="task-approval-id">{t("Liên kết yêu cầu phê duyệt (Approval)", "Linked Approval Request")}</Label>
            <Select id="task-approval-id" {...register("approval_id")}>
              <option value="">{t("Chưa gắn yêu cầu phê duyệt", "No linked approval")}</option>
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
              {t("Phụ thuộc công việc (Dependencies)", "Task Dependencies")}
            </p>
            {taskDeps.length > 0 && (
              <ul className="space-y-1">
                {taskDeps.map((dep) => {
                  const target = allTasks.find(
                    (item) => item.id === dep.depends_on_task_id,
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
                        aria-label={t("Xóa phụ thuộc", "Remove dependency")}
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
                <option value="">{t("Chọn công việc phụ thuộc...", "Select dependent task...")}</option>
                {allTasks
                  .filter((item) => item.id !== task.id && item.archived_at === null)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.display_id} — {item.title}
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
                {t("Thêm", "Add")}
              </Button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-900/[0.07] pt-4 dark:border-white/[0.08]">
          <span className="hidden sm:inline text-[11px] text-slate-400">
            {t("Nhấn ⌘↵ / Ctrl+Enter để lưu ngay", "Press ⌘↵ / Ctrl+Enter to submit")}
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <Button variant="outline" onClick={onClose}>
              {t("Hủy", "Cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {task ? t("Lưu thay đổi", "Save Changes") : t("Tạo công việc", "Create Task")}
            </Button>
          </div>
        </div>
      </form>
  );
}
