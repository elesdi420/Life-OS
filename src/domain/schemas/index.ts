import { z } from "zod";

export const SCHEMA_VERSION = "4.0.0";
export const PROTOCOL_VERSION = "3.0";

export const taskStatusSchema = z.enum([
  "NEW",
  "IN_PROGRESS",
  "WAITING",
  "APPROVAL_REQUIRED",
  "DONE",
  "CANCELLED",
]);

export const taskPrioritySchema = z.enum(["P0", "P1", "P2", "P3"]);
export const importanceSchema = z.enum(["HIGH", "LOW"]);
export const urgencySchema = z.enum(["HIGH", "LOW"]);

export const taskModuleSchema = z.enum([
  "COMMAND",
  "FINANCE",
  "CAREER",
  "LEARNING",
  "HEALTH",
  "LIFE",
  "GOLDCAR12",
  "PROJECTS",
  "AI_OPS",
  "SYSTEM",
]);

export const dataScopeSchema = z.enum([
  "PERSONAL",
  "PROFESSIONAL_ABSTRACT",
  "PROJECT",
]);

export const verificationStatusSchema = z.enum([
  "VERIFIED",
  "USER_REPORTED",
  "UNVERIFIED",
]);

export const inboxStatusSchema = z.enum([
  "UNPROCESSED",
  "CONVERTED",
  "LINKED",
  "NEEDS_CLARIFICATION",
  "DUPLICATE",
  "ARCHIVED",
]);

export const inboxSourceTypeSchema = z.enum([
  "MANUAL",
  "NOTE",
  "IDEA",
  "FOLLOW_UP",
  "CHATGPT_HANDOFF",
  "DOT_HANDOFF",
  "CODEX_HANDOFF",
  "EXTERNAL_REF",
]);

export const accountTypeSchema = z.enum([
  "CASH",
  "BANK",
  "E_WALLET",
  "SAVINGS",
  "INVESTMENT",
  "CREDIT",
  "OTHER",
]);

export const reconciliationStatusSchema = z.enum([
  "RECONCILED",
  "UNRECONCILED",
  "NEEDS_REVIEW",
]);

export const transactionTypeSchema = z.enum(["INCOME", "EXPENSE", "TRANSFER"]);
export const transactionStatusSchema = z.enum([
  "EXPECTED",
  "CONFIRMED",
  "CANCELLED",
]);

export const approvalStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "REJECTED",
  "EXPIRED",
  "REVOKED",
]);

export const approvalRiskLevelSchema = z.enum([
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
]);

export const approvalCategorySchema = z.enum([
  "EXTERNAL_COMMUNICATION",
  "FINANCIAL_PLAN_CHANGE",
  "DATA_MIGRATION",
  "PERMISSION_CHANGE",
  "AUTOMATION_CHANGE",
  "PRODUCTION_DEPLOYMENT",
  "SENSITIVE_DOCUMENT_UPDATE",
  "OTHER_HIGH_IMPACT",
]);

export const agentIntegrationStatusSchema = z.enum([
  "NOT_CONNECTED",
  "MANUAL_HANDOFF",
  "CONNECTED",
  "ERROR",
]);

export const auditResultSchema = z.enum(["SUCCESS", "BLOCKED", "ERROR"]);

// Strict integer VND validation (BR-009)
export const vndIntegerSchema = z
  .number()
  .int("Số tiền VND phải là số nguyên, không dùng số thập phân.")
  .refine((n) => Number.isSafeInteger(n), "Số tiền vượt quá giới hạn an toàn.");

export const positiveVndIntegerSchema = vndIntegerSchema.refine(
  (n) => n > 0,
  "Số tiền phải lớn hơn 0 VND.",
);

export const nonNegativeVndIntegerSchema = vndIntegerSchema.refine(
  (n) => n >= 0,
  "Số tiền không được âm.",
);

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Định dạng ngày phải là YYYY-MM-DD.");

export const taskCreateSchema = z.object({
  display_id: z.string().trim().min(3).max(64).optional(),
  title: z.string().trim().min(2, "Tiêu đề tối thiểu 2 ký tự.").max(200),
  description: z.string().trim().max(4000).nullable().optional(),
  module: taskModuleSchema,
  scope: dataScopeSchema.default("PERSONAL"),
  status: taskStatusSchema.default("NEW"),
  priority: taskPrioritySchema.default("P2"),
  importance: importanceSchema.default("HIGH"),
  urgency: urgencySchema.default("LOW"),
  owner_id: z.string().trim().min(1).default("owner-local"),
  project_id: z.string().trim().nullable().optional(),
  assigned_agent_id: z.string().trim().nullable().optional(),
  due_at: z.string().trim().nullable().optional(),
  estimated_minutes: z
    .number()
    .int()
    .min(1, "Thời lượng ước tính phải lớn hơn 0 phút.")
    .max(10000)
    .nullable()
    .optional(),
  next_action: z.string().trim().max(500).nullable().optional(),
  completion_criteria: z.string().trim().max(1000).nullable().optional(),
  evidence: z.string().trim().max(2000).nullable().optional(),
  source_id: z.string().trim().nullable().optional(),
  source_reference: z.string().trim().max(500).nullable().optional(),
  verification_status: verificationStatusSchema.default("USER_REPORTED"),
  requires_approval: z.boolean().default(false),
  approval_id: z.string().trim().nullable().optional(),
  is_demo: z.boolean().default(false),
});

export const taskRecordSchema = taskCreateSchema.extend({
  id: z.string().min(1),
  display_id: z.string().min(1),
  description: z.string().nullable(),
  assigned_agent_id: z.string().nullable(),
  due_at: z.string().nullable(),
  estimated_minutes: z.number().int().nullable(),
  next_action: z.string().nullable(),
  completion_criteria: z.string().nullable(),
  evidence: z.string().nullable(),
  source_id: z.string().nullable(),
  source_reference: z.string().nullable(),
  approval_id: z.string().nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
  completed_at: z.string().nullable(),
  archived_at: z.string().nullable(),
  revision: z.number().int().min(1),
  is_demo: z.boolean(),
});

export const inboxCreateSchema = z.object({
  title: z.string().trim().min(2, "Tiêu đề tối thiểu 2 ký tự.").max(200),
  content: z.string().trim().max(4000).nullable().optional(),
  source_type: inboxSourceTypeSchema.default("MANUAL"),
  source_reference: z.string().trim().max(500).nullable().optional(),
  is_demo: z.boolean().default(false),
});

export const inboxRecordSchema = inboxCreateSchema.extend({
  id: z.string().min(1),
  content: z.string().nullable(),
  source_reference: z.string().nullable(),
  status: inboxStatusSchema,
  linked_task_id: z.string().nullable(),
  clarification_note: z.string().nullable(),
  received_at: z.string().min(1),
  processed_at: z.string().nullable(),
  is_demo: z.boolean(),
});

export const accountCreateSchema = z.object({
  name: z.string().trim().min(2, "Tên tài khoản tối thiểu 2 ký tự.").max(120),
  account_type: accountTypeSchema,
  opening_balance: vndIntegerSchema,
  reserved_amount: nonNegativeVndIntegerSchema.default(0),
  currency: z.string().trim().default("VND"),
  reconciliation_status: reconciliationStatusSchema.default("UNRECONCILED"),
  notes: z.string().trim().max(1000).nullable().optional(),
  is_demo: z.boolean().default(false),
});

export const accountRecordSchema = accountCreateSchema.extend({
  id: z.string().min(1),
  reconciled_at: z.string().nullable(),
  notes: z.string().nullable(),
  archived_at: z.string().nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
  is_demo: z.boolean(),
});

export const categoryRecordSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  kind: z.enum(["INCOME", "EXPENSE"]),
  color: z.string().min(1),
  is_demo: z.boolean(),
});

export const transactionCreateSchema = z
  .object({
    account_id: z.string().min(1, "Vui lòng chọn tài khoản nguồn."),
    destination_account_id: z.string().nullable().optional(),
    transaction_type: transactionTypeSchema,
    amount: positiveVndIntegerSchema,
    category_id: z.string().nullable().optional(),
    status: transactionStatusSchema.default("CONFIRMED"),
    verification_status: verificationStatusSchema.default("USER_REPORTED"),
    transaction_date: isoDateSchema,
    description: z.string().trim().min(2, "Nhập mô tả giao dịch.").max(300),
    source_reference: z.string().trim().max(300).nullable().optional(),
    is_demo: z.boolean().default(false),
  })
  .superRefine((val, ctx) => {
    if (val.transaction_type === "TRANSFER") {
      if (!val.destination_account_id) {
        ctx.addIssue({
          code: "custom",
          path: ["destination_account_id"],
          message: "Giao dịch chuyển khoản cần tài khoản đích.",
        });
      }
      if (val.destination_account_id === val.account_id) {
        ctx.addIssue({
          code: "custom",
          path: ["destination_account_id"],
          message: "Tài khoản đích phải khác tài khoản nguồn.",
        });
      }
    }
  });

export const transactionRecordSchema = z.object({
  id: z.string().min(1),
  account_id: z.string().min(1),
  destination_account_id: z.string().nullable(),
  transaction_type: transactionTypeSchema,
  amount: positiveVndIntegerSchema,
  category_id: z.string().nullable(),
  status: transactionStatusSchema,
  verification_status: verificationStatusSchema,
  transaction_date: isoDateSchema,
  description: z.string().min(1),
  source_reference: z.string().nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
  is_demo: z.boolean(),
});

export const budgetCreateSchema = z.object({
  category_id: z.string().min(1, "Vui lòng chọn danh mục."),
  period_start: isoDateSchema,
  period_end: isoDateSchema,
  allocated_amount: positiveVndIntegerSchema,
  status: z.enum(["ACTIVE", "ARCHIVED"]).default("ACTIVE"),
  is_demo: z.boolean().default(false),
});

export const budgetRecordSchema = budgetCreateSchema.extend({
  id: z.string().min(1),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
  is_demo: z.boolean(),
});

export const debtCreateSchema = z.object({
  creditor: z.string().trim().min(2, "Nhập tên chủ nợ / tổ chức.").max(160),
  outstanding_amount: nonNegativeVndIntegerSchema,
  installment_amount: nonNegativeVndIntegerSchema.nullable().optional(),
  due_date: isoDateSchema.nullable().optional(),
  status: z.enum(["ACTIVE", "PAID", "OVERDUE"]).default("ACTIVE"),
  verification_status: verificationStatusSchema.default("USER_REPORTED"),
  notes: z.string().trim().max(500).nullable().optional(),
  is_demo: z.boolean().default(false),
});

export const debtRecordSchema = debtCreateSchema.extend({
  id: z.string().min(1),
  installment_amount: nonNegativeVndIntegerSchema.nullable(),
  due_date: isoDateSchema.nullable(),
  notes: z.string().nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
  is_demo: z.boolean(),
});

export const goalCreateSchema = z.object({
  module: taskModuleSchema.default("FINANCE"),
  project_id: z.string().trim().nullable().optional(),
  title: z.string().trim().min(2, "Nhập tên mục tiêu.").max(180),
  target_value: positiveVndIntegerSchema,
  current_value: nonNegativeVndIntegerSchema.default(0),
  unit: z.string().trim().min(1).max(32).default("VND"),
  target_date: isoDateSchema.nullable().optional(),
  status: z.enum(["ACTIVE", "COMPLETED", "PAUSED"]).default("ACTIVE"),
  is_demo: z.boolean().default(false),
});

export const goalRecordSchema = goalCreateSchema.extend({
  id: z.string().min(1),
  target_date: isoDateSchema.nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
  is_demo: z.boolean(),
});

export const approvalCreateSchema = z.object({
  requested_action: z.string().trim().min(3, "Mô tả hành động cần phê duyệt.").max(300),
  category: approvalCategorySchema.default("OTHER_HIGH_IMPACT"),
  target_entity: z.string().trim().min(1).max(120),
  target_id: z.string().trim().nullable().optional(),
  requester: z.string().trim().min(1).max(120).default("Owner"),
  risk_level: approvalRiskLevelSchema.default("MEDIUM"),
  scope: z.string().trim().min(2, "Chỉ định rõ phạm vi phê duyệt.").max(300),
  is_demo: z.boolean().default(false),
});

export const approvalRecordSchema = approvalCreateSchema.extend({
  id: z.string().min(1),
  request_code: z.string().min(1),
  target_id: z.string().nullable(),
  status: approvalStatusSchema,
  decision_maker: z.string().nullable(),
  decision_reason: z.string().nullable(),
  created_at: z.string().min(1),
  decided_at: z.string().nullable(),
  is_demo: z.boolean(),
});

export const weeklyReviewCreateSchema = z.object({
  week_start: isoDateSchema,
  week_end: isoDateSchema,
  reported_income: vndIntegerSchema.nullable().optional(),
  reported_expenses: vndIntegerSchema.nullable().optional(),
  reported_available_funds: vndIntegerSchema.nullable().optional(),
  career_summary: z.string().trim().max(2000).nullable().optional(),
  project_summary: z.string().trim().max(2000).nullable().optional(),
  learning_summary: z.string().trim().max(2000).nullable().optional(),
  average_sleep_hours: z.number().min(0).max(24).nullable().optional(),
  gym_sessions: z.number().int().min(0).max(21).nullable().optional(),
  mobility_summary: z.string().trim().max(1000).nullable().optional(),
  achievements: z.string().trim().max(2000).nullable().optional(),
  obstacles: z.string().trim().max(2000).nullable().optional(),
  risks: z.string().trim().max(2000).nullable().optional(),
  lessons_learned: z.string().trim().max(2000).nullable().optional(),
  next_week_priorities: z
    .array(z.string().trim().min(1).max(200))
    .max(3, "Tối đa 3 ưu tiên cho tuần tiếp theo.")
    .default([]),
  proposed_budget_adjustments: z.string().trim().max(2000).nullable().optional(),
  proposed_schedule_adjustments: z.string().trim().max(2000).nullable().optional(),
  is_demo: z.boolean().default(false),
});

export const weeklyReviewRecordSchema = weeklyReviewCreateSchema.extend({
  id: z.string().min(1),
  calculated_income: vndIntegerSchema.nullable(),
  calculated_expenses: vndIntegerSchema.nullable(),
  calculated_available_funds: vndIntegerSchema.nullable(),
  reported_income: vndIntegerSchema.nullable(),
  reported_expenses: vndIntegerSchema.nullable(),
  reported_available_funds: vndIntegerSchema.nullable(),
  career_summary: z.string().nullable(),
  project_summary: z.string().nullable(),
  learning_summary: z.string().nullable(),
  average_sleep_hours: z.number().nullable(),
  gym_sessions: z.number().int().nullable(),
  mobility_summary: z.string().nullable(),
  achievements: z.string().nullable(),
  obstacles: z.string().nullable(),
  risks: z.string().nullable(),
  lessons_learned: z.string().nullable(),
  proposed_budget_adjustments: z.string().nullable(),
  proposed_schedule_adjustments: z.string().nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
  is_demo: z.boolean(),
});

export const dailyFocusRecordSchema = z.object({
  id: z.string().min(1),
  focus_date: isoDateSchema,
  task_id: z.string().min(1),
  rank: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  is_override: z.boolean(),
  created_at: z.string().min(1),
  is_demo: z.boolean(),
});

export const taskDependencyRecordSchema = z.object({
  id: z.string().min(1),
  task_id: z.string().min(1),
  depends_on_task_id: z.string().min(1),
  dependency_type: z.enum(["BLOCKS", "RELATED"]),
  is_demo: z.boolean(),
});

export const agentRecordSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.string().min(1),
  capabilities: z.array(z.string()),
  restrictions: z.array(z.string()),
  integration_status: agentIntegrationStatusSchema,
  last_verified_at: z.string().nullable(),
  notes: z.string().nullable(),
  updated_at: z.string().min(1),
});

export const sourceRecordSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  source_type: z.string().min(1),
  reference: z.string().min(1),
  verification_status: verificationStatusSchema,
  last_checked_at: z.string().nullable(),
  is_demo: z.boolean(),
});

export const userProfileRecordSchema = z.object({
  id: z.string().min(1),
  display_name: z.string().min(1),
  email: z.string().nullable(),
  timezone: z.string().min(1),
  locale: z.string().min(1),
  currency: z.string().min(1),
  working_schedule: z.object({
    days: z.array(z.number().int().min(1).max(7)),
    start_time: z.string(),
    end_time: z.string(),
  }),
  preferences: z.object({
    theme: z.enum(["light", "dark", "system"]),
    date_format: z.enum(["DD/MM/YYYY", "YYYY-MM-DD"]),
    time_format: z.enum(["24h", "12h"]),
    week_starts_on: z.union([z.literal(1), z.literal(0)]),
    default_task_module: taskModuleSchema,
    default_task_priority: taskPrioritySchema,
    default_budget_warning_percent: z.number().int().min(10).max(100),
    onboarding_completed: z.boolean(),
    workspace_mode: z.enum(["UNINITIALIZED", "EMPTY", "DEMO"]),
    local_storage_notice_acknowledged: z.boolean(),
    persona: z.enum(["SOLO_FOUNDER", "TECH_PRO", "LIFE_RESET"]).optional(),
    enable_life_modules: z.boolean().optional(),
  }),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
});

export const knowledgeNoteCreateSchema = z.object({
  title: z.string().trim().min(2, "Tiêu đề tối thiểu 2 ký tự.").max(200),
  content: z.string().trim().min(1, "Nhập nội dung ghi chú.").max(20000),
  module: taskModuleSchema.default("COMMAND"),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  linked_task_id: z.string().nullable().optional(),
  source_reference: z.string().trim().max(300).nullable().optional(),
  pinned: z.boolean().default(false),
  is_demo: z.boolean().default(false),
});

export const knowledgeNoteRecordSchema = knowledgeNoteCreateSchema.extend({
  id: z.string().min(1),
  linked_task_id: z.string().nullable(),
  source_reference: z.string().nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
});

export const domainModuleSchema = z.enum([
  "CAREER",
  "LEARNING",
  "HEALTH",
  "LIFE",
  "GOLDCAR12",
  "PROJECTS",
]);

export const moduleEntryStatusSchema = z.enum([
  "ACTIVE",
  "COMPLETED",
  "PAUSED",
  "CANCELLED",
]);

export const projectSpaceCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Mã dự án tối thiểu 2 ký tự.")
    .max(12)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã dự án chỉ gồm chữ cái, số, '-' hoặc '_'."),
  name: z.string().trim().min(2, "Tên dự án tối thiểu 2 ký tự.").max(120),
  description: z.string().trim().max(1000).nullable().optional(),
  color: z.string().trim().min(4).max(32).default("#007AFF"),
  status: z.enum(["ACTIVE", "PAUSED", "ARCHIVED"]).default("ACTIVE"),
  target_date: isoDateSchema.nullable().optional(),
  is_demo: z.boolean().default(false),
});

export const projectSpaceRecordSchema = projectSpaceCreateSchema.extend({
  id: z.string().min(1),
  description: z.string().nullable(),
  target_date: isoDateSchema.nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
  is_demo: z.boolean(),
});

export const moduleEntryCreateSchema = z.object({
  module: domainModuleSchema,
  project_id: z.string().trim().nullable().optional(),
  entry_type: z.string().trim().min(1).max(64),
  title: z.string().trim().min(2, "Tiêu đề tối thiểu 2 ký tự.").max(200),
  detail: z.string().trim().max(2000).nullable().optional(),
  entry_date: isoDateSchema,
  metric_value: z.number().finite().nullable().optional(),
  metric_unit: z.string().trim().max(32).nullable().optional(),
  status: moduleEntryStatusSchema.default("ACTIVE"),
  is_demo: z.boolean().default(false),
});

export const moduleEntryRecordSchema = moduleEntryCreateSchema.extend({
  id: z.string().min(1),
  detail: z.string().nullable(),
  metric_value: z.number().finite().nullable(),
  metric_unit: z.string().nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
});

export const syncExportPayloadSchema = z.object({
  schema_version: z.string().min(1),
  protocol_version: z.string().min(1),
  sync_direction: z.enum(["SYNC_IN", "SYNC_OUT", "SYNC_FULL"]).optional().default("SYNC_FULL"),
  exported_at: z.string().min(1),
  source_system: z.string().min(1),
  verification_status: verificationStatusSchema.optional().default("USER_REPORTED"),
  data: z.object({
    user_profiles: z.array(userProfileRecordSchema).optional(),
    tasks: z.array(taskRecordSchema).default([]),
    task_dependencies: z.array(taskDependencyRecordSchema).optional(),
    daily_focus: z.array(dailyFocusRecordSchema).optional(),
    inbox_items: z.array(inboxRecordSchema).optional(),
    accounts: z.array(accountRecordSchema).optional(),
    categories: z.array(categoryRecordSchema).optional(),
    transactions: z.array(transactionRecordSchema).optional(),
    budgets: z.array(budgetRecordSchema).optional(),
    debts: z.array(debtRecordSchema).optional(),
    goals: z.array(goalRecordSchema).optional(),
    approvals: z.array(approvalRecordSchema).default([]),
    weekly_reviews: z.array(weeklyReviewRecordSchema).optional(),
    agents: z.array(agentRecordSchema).optional(),
    sources: z.array(sourceRecordSchema).optional(),
    knowledge_notes: z.array(knowledgeNoteRecordSchema).optional(),
    module_entries: z.array(moduleEntryRecordSchema).optional(),
    project_spaces: z.array(projectSpaceRecordSchema).optional(),
  }),
  summary: z
    .object({
      deadlines: z.array(z.any()).optional(),
      pending_approvals: z.array(z.any()).optional(),
      evidence_items: z.array(z.any()).optional(),
      risks: z.array(z.string()).optional(),
    })
    .optional(),
});

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB safety limit (Section 12.2)
