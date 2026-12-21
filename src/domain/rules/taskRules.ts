import type {
  Approval,
  EisenhowerQuadrant,
  ImportanceLevel,
  Task,
  TaskModule,
  TaskPriority,
  TaskStatus,
  UrgencyLevel,
} from "@/domain/entities/types";
import { DEFAULT_TIMEZONE, normalizeToDateKey } from "@/lib/dates";
import {
  type AppLocale,
  MODULE_LABELS_EN,
  PRIORITY_LABELS_EN,
  QUADRANT_LABELS_EN,
  STATUS_LABELS_EN,
} from "@/lib/i18n";

export const MODULE_META: Record<
  TaskModule,
  { label: string; prefix: string; colorClass: string }
> = {
  COMMAND: { label: "Điều hành", prefix: "CMD", colorClass: "bg-[#007AFF]/12 text-[#005CC8] dark:bg-[#0A84FF]/20 dark:text-[#66B2FF]" },
  FINANCE: { label: "Tài chính", prefix: "FIN", colorClass: "bg-[#34C759]/14 text-[#1E8E3E] dark:bg-[#30D158]/20 dark:text-[#6CE88B]" },
  CAREER: { label: "Sự nghiệp", prefix: "CAR", colorClass: "bg-[#5856D6]/14 text-[#4240B8] dark:bg-[#5E5CE6]/22 dark:text-[#A5A4FF]" },
  LEARNING: { label: "Học tập", prefix: "LRN", colorClass: "bg-[#AF52DE]/14 text-[#8935B8] dark:bg-[#BF5AF2]/22 dark:text-[#E2A8FF]" },
  HEALTH: { label: "Sức khỏe", prefix: "HLT", colorClass: "bg-[#30B0C7]/15 text-[#147A8E] dark:bg-[#40C8E0]/20 dark:text-[#7EE2F4]" },
  LIFE: { label: "Cuộc sống", prefix: "LIF", colorClass: "bg-[#FF9500]/15 text-[#B86300] dark:bg-[#FF9F0A]/20 dark:text-[#FFD166]" },
  GOLDCAR12: { label: "Dự án trọng điểm", prefix: "FLG", colorClass: "bg-[#FF6B22]/15 text-[#C2450A] dark:bg-[#FF7A33]/22 dark:text-[#FFB085]" },
  PROJECTS: { label: "Dự án khác", prefix: "PRJ", colorClass: "bg-[#32ADE6]/15 text-[#0E74A6] dark:bg-[#64D2FF]/20 dark:text-[#9BE3FF]" },
  AI_OPS: { label: "Vận hành AI", prefix: "AI", colorClass: "bg-[#FF2D55]/13 text-[#C81B3E] dark:bg-[#FF375F]/20 dark:text-[#FF8AA2]" },
  SYSTEM: { label: "Hệ thống", prefix: "SYS", colorClass: "bg-slate-900/[0.08] text-slate-700 dark:bg-white/[0.12] dark:text-slate-200" },
};

export const STATUS_META: Record<
  TaskStatus,
  { label: string; colorClass: string; order: number }
> = {
  NEW: { label: "Mới tạo", colorClass: "bg-slate-900/[0.07] text-slate-700 dark:bg-white/[0.1] dark:text-slate-200", order: 0 },
  IN_PROGRESS: { label: "Đang thực hiện", colorClass: "bg-[#007AFF]/14 text-[#005CC8] dark:bg-[#0A84FF]/22 dark:text-[#66B2FF]", order: 1 },
  WAITING: { label: "Đang chờ", colorClass: "bg-[#FF9500]/15 text-[#B86300] dark:bg-[#FF9F0A]/22 dark:text-[#FFD166]", order: 2 },
  APPROVAL_REQUIRED: { label: "Cần phê duyệt", colorClass: "bg-[#FF3B30]/14 text-[#D70015] dark:bg-[#FF453A]/22 dark:text-[#FF8A80]", order: 3 },
  DONE: { label: "Hoàn thành", colorClass: "bg-[#34C759]/15 text-[#1E8E3E] dark:bg-[#30D158]/22 dark:text-[#6CE88B]", order: 4 },
  CANCELLED: { label: "Đã hủy", colorClass: "bg-slate-900/[0.08] text-slate-500 dark:bg-white/[0.09] dark:text-slate-400", order: 5 },
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; short: string; colorClass: string; weight: number }
> = {
  P0: { label: "P0 — Khẩn cấp / Rủi ro cao", short: "P0", colorClass: "bg-[#FF3B30]/14 text-[#D70015] dark:bg-[#FF453A]/22 dark:text-[#FF8A80]", weight: 40 },
  P1: { label: "P1 — Cao", short: "P1", colorClass: "bg-[#FF9500]/15 text-[#B86300] dark:bg-[#FF9F0A]/22 dark:text-[#FFD166]", weight: 30 },
  P2: { label: "P2 — Bình thường", short: "P2", colorClass: "bg-[#007AFF]/14 text-[#005CC8] dark:bg-[#0A84FF]/22 dark:text-[#66B2FF]", weight: 20 },
  P3: { label: "P3 — Thấp", short: "P3", colorClass: "bg-slate-900/[0.07] text-slate-600 dark:bg-white/[0.1] dark:text-slate-300", weight: 10 },
};

export const QUADRANT_META: Record<
  EisenhowerQuadrant,
  {
    code: EisenhowerQuadrant;
    actionLabel: string;
    title: string;
    subtitle: string;
    importance: ImportanceLevel;
    urgency: UrgencyLevel;
    borderClass: string;
    headerClass: string;
    badgeClass: string;
  }
> = {
  Q1: {
    code: "Q1",
    actionLabel: "LÀM NGAY (DO)",
    title: "Quan trọng & Khẩn cấp",
    subtitle: "Xử lý ưu tiên ngay để tránh rủi ro hoặc trễ hạn.",
    importance: "HIGH",
    urgency: "HIGH",
    borderClass: "border-[#FF3B30]/30 dark:border-[#FF453A]/35",
    headerClass: "bg-[#FF3B30]/[0.09] dark:bg-[#FF453A]/[0.14] text-[#B81D13] dark:text-[#FF9E96]",
    badgeClass: "bg-[#FF3B30]/15 text-[#D70015] dark:bg-[#FF453A]/22 dark:text-[#FF8A80]",
  },
  Q2: {
    code: "Q2",
    actionLabel: "LÊN LỊCH (SCHEDULE)",
    title: "Quan trọng & Không khẩn cấp",
    subtitle: "Đầu tư chiến lược dài hạn — lên kế hoạch thực hiện chủ động.",
    importance: "HIGH",
    urgency: "LOW",
    borderClass: "border-[#34C759]/30 dark:border-[#30D158]/35",
    headerClass: "bg-[#34C759]/[0.09] dark:bg-[#30D158]/[0.14] text-[#177230] dark:text-[#7CEB98]",
    badgeClass: "bg-[#34C759]/15 text-[#1E8E3E] dark:bg-[#30D158]/22 dark:text-[#6CE88B]",
  },
  Q3: {
    code: "Q3",
    actionLabel: "ỦY QUYỀN / PHỐI HỢP (DELEGATE)",
    title: "Không quan trọng & Khẩn cấp",
    subtitle: "Đề xuất ủy quyền hoặc chuẩn bị bàn giao (không tự động giao).",
    importance: "LOW",
    urgency: "HIGH",
    borderClass: "border-[#FF9500]/30 dark:border-[#FF9F0A]/35",
    headerClass: "bg-[#FF9500]/[0.09] dark:bg-[#FF9F0A]/[0.14] text-[#9E5400] dark:text-[#FFD166]",
    badgeClass: "bg-[#FF9500]/15 text-[#B86300] dark:bg-[#FF9F0A]/22 dark:text-[#FFD166]",
  },
  Q4: {
    code: "Q4",
    actionLabel: "CÂN NHẮC LOẠI BỎ (ELIMINATE)",
    title: "Không quan trọng & Không khẩn cấp",
    subtitle: "Rà soát cắt giảm hoặc lưu trữ (không tự động xóa).",
    importance: "LOW",
    urgency: "LOW",
    borderClass: "border-slate-900/12 dark:border-white/15",
    headerClass: "bg-slate-900/[0.04] dark:bg-white/[0.05] text-slate-800 dark:text-slate-200",
    badgeClass: "bg-slate-900/[0.08] text-slate-700 dark:bg-white/[0.12] dark:text-slate-200",
  },
};

export function getModuleLabel(mod: TaskModule, locale: AppLocale = "vi"): string {
  return locale === "en" ? MODULE_LABELS_EN[mod] : MODULE_META[mod].label;
}

export function getStatusLabel(status: TaskStatus, locale: AppLocale = "vi"): string {
  return locale === "en" ? STATUS_LABELS_EN[status] : STATUS_META[status].label;
}

export function getPriorityLabel(priority: TaskPriority, locale: AppLocale = "vi"): string {
  return locale === "en" ? PRIORITY_LABELS_EN[priority] : PRIORITY_META[priority].label;
}

export function getQuadrantText(quadrant: EisenhowerQuadrant, locale: AppLocale = "vi") {
  if (locale === "en") return QUADRANT_LABELS_EN[quadrant];
  const m = QUADRANT_META[quadrant];
  return { actionLabel: m.actionLabel, title: m.title, subtitle: m.subtitle };
}

/**
 * BR-013: Quadrant is always strictly derived from importance and urgency.
 */
export function deriveQuadrant(
  importance: ImportanceLevel,
  urgency: UrgencyLevel,
): EisenhowerQuadrant {
  if (importance === "HIGH" && urgency === "HIGH") return "Q1";
  if (importance === "HIGH" && urgency === "LOW") return "Q2";
  if (importance === "LOW" && urgency === "HIGH") return "Q3";
  return "Q4";
}

export function quadrantToImportanceUrgency(quadrant: EisenhowerQuadrant): {
  importance: ImportanceLevel;
  urgency: UrgencyLevel;
} {
  const meta = QUADRANT_META[quadrant];
  return { importance: meta.importance, urgency: meta.urgency };
}

/**
 * FR-002 / BR-002: Generate unique display ID following MODULE-YYYYMMDD-NNN.
 */
export function generateDisplayId(
  module: TaskModule,
  existingDisplayIds: Iterable<string>,
  dateKey: string,
): string {
  const prefix = MODULE_META[module].prefix;
  const compactDate = dateKey.replace(/-/g, "");
  const base = `${prefix}-${compactDate}-`;
  const existingSet = new Set(
    Array.from(existingDisplayIds, (id) => id.trim().toUpperCase()),
  );

  let seq = 1;
  while (seq < 10000) {
    const candidate = `${base}${String(seq).padStart(3, "0")}`;
    if (!existingSet.has(candidate.toUpperCase())) {
      return candidate;
    }
    seq += 1;
  }
  throw new Error("Không thể tạo mã công việc duy nhất.");
}

/**
 * BR-002 / AC-003: Reject duplicate display IDs.
 */
export function assertUniqueDisplayId(
  displayId: string,
  existingTasks: Pick<Task, "id" | "display_id">[],
  ignoreTaskId?: string,
): void {
  const normalized = displayId.trim().toUpperCase();
  const duplicate = existingTasks.find(
    (t) =>
      t.display_id.trim().toUpperCase() === normalized &&
      t.id !== ignoreTaskId,
  );
  if (duplicate) {
    throw new Error(
      `Mã công việc "${displayId}" đã tồn tại trong hệ thống (BR-002). Vui lòng dùng mã khác.`,
    );
  }
}

export interface DoneValidationResult {
  valid: boolean;
  reasons: string[];
}

/**
 * BR-003, BR-004, BR-024, AC-005, AC-021:
 * Validate whether a task is legally allowed to transition to DONE.
 */
export function validateTaskTransitionToDone(
  task: Pick<
    Task,
    | "id"
    | "status"
    | "completion_criteria"
    | "evidence"
    | "requires_approval"
    | "approval_id"
  >,
  approvals: Approval[],
): DoneValidationResult {
  const reasons: string[] = [];

  if (!task.completion_criteria || task.completion_criteria.trim().length === 0) {
    reasons.push(
      "Thiếu tiêu chí hoàn thành (Completion Criteria) theo quy tắc BR-003.",
    );
  }

  if (!task.evidence || task.evidence.trim().length === 0) {
    reasons.push(
      "Thiếu bằng chứng hoàn thành (Evidence) theo quy tắc BR-003.",
    );
  }

  const needsApproval =
    task.requires_approval ||
    task.status === "APPROVAL_REQUIRED" ||
    Boolean(task.approval_id);

  if (needsApproval) {
    const matchingApproval = approvals.find((a) => {
      if (task.approval_id && a.id === task.approval_id) {
        return true;
      }
      return a.target_entity === "TASK" && a.target_id === task.id;
    });

    if (!matchingApproval) {
      reasons.push(
        "Công việc yêu cầu phê duyệt nhưng chưa có yêu cầu phê duyệt hợp lệ (BR-004).",
      );
    } else if (matchingApproval.status !== "APPROVED") {
      reasons.push(
        `Yêu cầu phê duyệt (${matchingApproval.request_code}) hiện đang ở trạng thái ${matchingApproval.status}, chưa được APPROVED (BR-004 / BR-024).`,
      );
    } else if (
      matchingApproval.target_entity !== "TASK" ||
      matchingApproval.target_id !== task.id
    ) {
      reasons.push(
        "Phê duyệt được gắn không khớp phạm vi đối tượng của công việc này (BR-024).",
      );
    }
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

/**
 * BR-012: Archived tasks are excluded from active statistics.
 */
export function isTaskActive(task: Pick<Task, "archived_at">): boolean {
  return task.archived_at === null;
}

export function isTaskOpen(task: Pick<Task, "archived_at" | "status">): boolean {
  return (
    isTaskActive(task) &&
    task.status !== "DONE" &&
    task.status !== "CANCELLED"
  );
}

/**
 * BR-021 & BR-019: Overdue tasks exclude DONE, CANCELLED, archived, and unset deadlines.
 */
export function isTaskOverdue(
  task: Pick<Task, "archived_at" | "status" | "due_at">,
  todayKey: string,
  timezone: string = DEFAULT_TIMEZONE,
): boolean {
  if (!isTaskOpen(task) || !task.due_at) return false;
  return normalizeToDateKey(task.due_at, timezone) < todayKey;
}

export function isTaskDueToday(
  task: Pick<Task, "archived_at" | "status" | "due_at">,
  todayKey: string,
  timezone: string = DEFAULT_TIMEZONE,
): boolean {
  if (!isTaskOpen(task) || !task.due_at) return false;
  return normalizeToDateKey(task.due_at, timezone) === todayKey;
}

export interface FocusSuggestion {
  task: Task;
  score: number;
  reasons: string[];
}

/**
 * FR-005 & BR-020: Transparent rule-based daily focus suggestions.
 * Clearly NOT AI-generated decisions.
 */
export function suggestDailyFocusTasks(
  tasks: Task[],
  todayKey: string,
  timezone: string = DEFAULT_TIMEZONE,
  excludeTaskIds: Set<string> = new Set(),
  limit = 3,
  locale: AppLocale = "vi",
): FocusSuggestion[] {
  const isEn = locale === "en";
  const candidates = tasks.filter(
    (t) => isTaskOpen(t) && !excludeTaskIds.has(t.id),
  );

  const scored: FocusSuggestion[] = candidates.map((task) => {
    let score = 0;
    const reasons: string[] = [];

    if (isTaskOverdue(task, todayKey, timezone)) {
      score += 100;
      reasons.push(isEn ? "Overdue" : "Quá hạn");
    } else if (isTaskDueToday(task, todayKey, timezone)) {
      score += 80;
      reasons.push(isEn ? "Due today" : "Đến hạn hôm nay");
    }

    const q = deriveQuadrant(task.importance, task.urgency);
    if (q === "Q1") {
      score += 50;
      reasons.push(isEn ? "Q1 (Important & Urgent)" : "Q1 (Quan trọng & Khẩn cấp)");
    } else if (q === "Q2") {
      score += 30;
      reasons.push(isEn ? "Q2 (Strategic & Important)" : "Q2 (Quan trọng chiến lược)");
    } else if (q === "Q3") {
      score += 15;
      reasons.push(isEn ? "Q3 (Urgent)" : "Q3 (Khẩn cấp)");
    }

    score += PRIORITY_META[task.priority].weight;
    if (task.priority === "P0" || task.priority === "P1") {
      reasons.push(isEn ? `Priority ${task.priority}` : `Ưu tiên ${task.priority}`);
    }

    if (task.status === "IN_PROGRESS") {
      score += 15;
      reasons.push(isEn ? "In Progress" : "Đang thực hiện");
    }

    if (reasons.length === 0) {
      reasons.push(isEn ? "Open in task registry" : "Đang mở trong danh sách công việc");
    }

    return { task, score, reasons };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.task.due_at && b.task.due_at) {
      return a.task.due_at.localeCompare(b.task.due_at);
    }
    if (a.task.due_at) return -1;
    if (b.task.due_at) return 1;
    return a.task.created_at.localeCompare(b.task.created_at);
  });

  return scored.slice(0, limit);
}

export function calculateTaskMetrics(
  tasks: Task[],
  todayKey: string,
  timezone: string = DEFAULT_TIMEZONE,
) {
  const active = tasks.filter(isTaskActive);
  const open = active.filter(isTaskOpen);
  const done = active.filter((t) => t.status === "DONE");
  const cancelled = active.filter((t) => t.status === "CANCELLED");
  const overdue = active.filter((t) => isTaskOverdue(t, todayKey, timezone));
  const dueToday = active.filter((t) => isTaskDueToday(t, todayKey, timezone));
  const waitingApproval = active.filter((t) => t.status === "APPROVAL_REQUIRED");

  const nonCancelledCount = active.length - cancelled.length;
  const completionRate: number | null =
    nonCancelledCount > 0
      ? Math.round((done.length / nonCancelledCount) * 100)
      : null;

  const quadrants: Record<EisenhowerQuadrant, { count: number; minutes: number }> = {
    Q1: { count: 0, minutes: 0 },
    Q2: { count: 0, minutes: 0 },
    Q3: { count: 0, minutes: 0 },
    Q4: { count: 0, minutes: 0 },
  };

  for (const t of open) {
    const q = deriveQuadrant(t.importance, t.urgency);
    quadrants[q].count += 1;
    quadrants[q].minutes += t.estimated_minutes ?? 0;
  }

  return {
    activeCount: active.length,
    openCount: open.length,
    doneCount: done.length,
    cancelledCount: cancelled.length,
    overdueCount: overdue.length,
    dueTodayCount: dueToday.length,
    waitingApprovalCount: waitingApproval.length,
    completionRate,
    quadrants,
    overdueTasks: overdue,
    dueTodayTasks: dueToday,
  };
}

export function countTasksCompletedInRange(
  tasks: Task[],
  periodStart: string,
  periodEnd: string,
  timezone: string = DEFAULT_TIMEZONE,
): number {
  return tasks.filter((t) => {
    if (!isTaskActive(t) || t.status !== "DONE" || !t.completed_at) return false;
    const key = normalizeToDateKey(t.completed_at, timezone);
    return key >= periodStart && key <= periodEnd;
  }).length;
}
