export type TaskStatus =
  | "NEW"
  | "IN_PROGRESS"
  | "WAITING"
  | "APPROVAL_REQUIRED"
  | "DONE"
  | "CANCELLED";

export type TaskPriority = "P0" | "P1" | "P2" | "P3";

export type ImportanceLevel = "HIGH" | "LOW";
export type UrgencyLevel = "HIGH" | "LOW";
export type EisenhowerQuadrant = "Q1" | "Q2" | "Q3" | "Q4";

export type TaskModule =
  | "COMMAND"
  | "FINANCE"
  | "CAREER"
  | "LEARNING"
  | "HEALTH"
  | "LIFE"
  | "GOLDCAR12"
  | "PROJECTS"
  | "AI_OPS"
  | "SYSTEM";

export type DataScope = "PERSONAL" | "PROFESSIONAL_ABSTRACT" | "PROJECT";

export type VerificationStatus = "VERIFIED" | "USER_REPORTED" | "UNVERIFIED";

export type InboxItemStatus =
  | "UNPROCESSED"
  | "CONVERTED"
  | "LINKED"
  | "NEEDS_CLARIFICATION"
  | "DUPLICATE"
  | "ARCHIVED";

export type InboxSourceType =
  | "MANUAL"
  | "NOTE"
  | "IDEA"
  | "FOLLOW_UP"
  | "CHATGPT_HANDOFF"
  | "DOT_HANDOFF"
  | "CODEX_HANDOFF"
  | "EXTERNAL_REF";

export type AccountType =
  | "CASH"
  | "BANK"
  | "E_WALLET"
  | "SAVINGS"
  | "INVESTMENT"
  | "CREDIT"
  | "OTHER";

export type ReconciliationStatus = "RECONCILED" | "UNRECONCILED" | "NEEDS_REVIEW";

export type TransactionType = "INCOME" | "EXPENSE" | "TRANSFER";

export type TransactionStatus = "EXPECTED" | "CONFIRMED" | "CANCELLED";

export type ApprovalStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "EXPIRED"
  | "REVOKED";

export type ApprovalRiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type ApprovalCategory =
  | "EXTERNAL_COMMUNICATION"
  | "FINANCIAL_PLAN_CHANGE"
  | "DATA_MIGRATION"
  | "PERMISSION_CHANGE"
  | "AUTOMATION_CHANGE"
  | "PRODUCTION_DEPLOYMENT"
  | "SENSITIVE_DOCUMENT_UPDATE"
  | "OTHER_HIGH_IMPACT";

export type AgentIntegrationStatus =
  | "NOT_CONNECTED"
  | "MANUAL_HANDOFF"
  | "CONNECTED"
  | "ERROR";

export type AuditResult = "SUCCESS" | "BLOCKED" | "ERROR";

export type ThemePreference = "light" | "dark" | "system";
export type PersonaKey = "SOLO_FOUNDER" | "TECH_PRO" | "LIFE_RESET";
export type ProjectSpaceStatus = "ACTIVE" | "PAUSED" | "ARCHIVED";

export interface ProjectSpace {
  id: string;
  code: string;
  name: string;
  description: string | null;
  color: string;
  status: ProjectSpaceStatus;
  target_date: string | null;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
}

export interface WorkingSchedule {
  days: number[]; // 1 = Monday ... 7 = Sunday
  start_time: string; // HH:mm
  end_time: string; // HH:mm
}

export interface UserPreferences {
  theme: ThemePreference;
  date_format: "DD/MM/YYYY" | "YYYY-MM-DD";
  time_format: "24h" | "12h";
  week_starts_on: 1 | 0; // 1 = Monday
  default_task_module: TaskModule;
  default_task_priority: TaskPriority;
  default_budget_warning_percent: number;
  onboarding_completed: boolean;
  workspace_mode: "UNINITIALIZED" | "EMPTY" | "DEMO";
  local_storage_notice_acknowledged: boolean;
  persona?: PersonaKey;
  enable_life_modules?: boolean;
}

export interface UserProfile {
  id: string;
  display_name: string;
  email: string | null;
  timezone: string;
  locale: string;
  currency: string;
  working_schedule: WorkingSchedule;
  preferences: UserPreferences;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  display_id: string;
  title: string;
  description: string | null;
  module: TaskModule;
  scope: DataScope;
  status: TaskStatus;
  priority: TaskPriority;
  importance: ImportanceLevel;
  urgency: UrgencyLevel;
  owner_id: string;
  project_id?: string | null;
  assigned_agent_id: string | null;
  due_at: string | null;
  estimated_minutes: number | null;
  next_action: string | null;
  completion_criteria: string | null;
  evidence: string | null;
  source_id: string | null;
  source_reference: string | null;
  verification_status: VerificationStatus;
  requires_approval: boolean;
  approval_id: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  archived_at: string | null;
  revision: number;
  is_demo: boolean;
}

export interface TaskDependency {
  id: string;
  task_id: string;
  depends_on_task_id: string;
  dependency_type: "BLOCKS" | "RELATED";
  is_demo: boolean;
}

export interface DailyFocusEntry {
  id: string;
  focus_date: string; // YYYY-MM-DD in configured timezone
  task_id: string;
  rank: 1 | 2 | 3;
  is_override: boolean;
  created_at: string;
  is_demo: boolean;
}

export interface InboxItem {
  id: string;
  title: string;
  content: string | null;
  source_type: InboxSourceType;
  source_reference: string | null;
  status: InboxItemStatus;
  linked_task_id: string | null;
  clarification_note: string | null;
  received_at: string;
  processed_at: string | null;
  is_demo: boolean;
}

export interface Account {
  id: string;
  name: string;
  account_type: AccountType;
  opening_balance: number; // integer VND
  reserved_amount: number; // integer VND
  currency: string;
  reconciliation_status: ReconciliationStatus;
  reconciled_at: string | null;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
}

export interface Category {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
  color: string;
  is_demo: boolean;
}

export interface Transaction {
  id: string;
  account_id: string;
  destination_account_id: string | null;
  transaction_type: TransactionType;
  amount: number; // integer VND (> 0)
  category_id: string | null;
  status: TransactionStatus;
  verification_status: VerificationStatus;
  transaction_date: string; // YYYY-MM-DD
  description: string;
  source_reference: string | null;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
}

export interface Budget {
  id: string;
  category_id: string;
  period_start: string; // YYYY-MM-DD
  period_end: string; // YYYY-MM-DD
  allocated_amount: number; // integer VND
  status: "ACTIVE" | "ARCHIVED";
  created_at: string;
  updated_at: string;
  is_demo: boolean;
}

export interface Debt {
  id: string;
  creditor: string;
  outstanding_amount: number; // integer VND
  installment_amount: number | null; // integer VND
  due_date: string | null; // YYYY-MM-DD
  status: "ACTIVE" | "PAID" | "OVERDUE";
  verification_status: VerificationStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
}

export interface Goal {
  id: string;
  module: TaskModule;
  project_id?: string | null;
  title: string;
  target_value: number;
  current_value: number;
  unit: string;
  target_date: string | null;
  status: "ACTIVE" | "COMPLETED" | "PAUSED";
  created_at: string;
  updated_at: string;
  is_demo: boolean;
}

export interface Approval {
  id: string;
  request_code: string;
  requested_action: string;
  category: ApprovalCategory;
  target_entity: string;
  target_id: string | null;
  requester: string;
  risk_level: ApprovalRiskLevel;
  scope: string;
  status: ApprovalStatus;
  decision_maker: string | null;
  decision_reason: string | null;
  created_at: string;
  decided_at: string | null;
  is_demo: boolean;
}

export interface WeeklyReview {
  id: string;
  week_start: string; // YYYY-MM-DD (Monday)
  week_end: string; // YYYY-MM-DD (Sunday)
  calculated_income: number | null;
  calculated_expenses: number | null;
  calculated_available_funds: number | null;
  reported_income: number | null;
  reported_expenses: number | null;
  reported_available_funds: number | null;
  career_summary: string | null;
  project_summary: string | null;
  learning_summary: string | null;
  average_sleep_hours: number | null;
  gym_sessions: number | null;
  mobility_summary: string | null;
  achievements: string | null;
  obstacles: string | null;
  risks: string | null;
  lessons_learned: string | null;
  next_week_priorities: string[]; // up to 3
  proposed_budget_adjustments: string | null;
  proposed_schedule_adjustments: string | null;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  capabilities: string[];
  restrictions: string[];
  integration_status: AgentIntegrationStatus;
  last_verified_at: string | null;
  notes: string | null;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string;
  previous_value: string | null;
  new_value: string | null;
  timestamp: string;
  result: AuditResult;
  detail: string | null;
}

export interface Source {
  id: string;
  name: string;
  source_type: string;
  reference: string;
  verification_status: VerificationStatus;
  last_checked_at: string | null;
  is_demo: boolean;
}

export interface KnowledgeNote {
  id: string;
  title: string;
  content: string;
  module: TaskModule;
  tags: string[];
  linked_task_id: string | null;
  source_reference: string | null;
  pinned: boolean;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
}

export type ModuleEntryStatus = "ACTIVE" | "COMPLETED" | "PAUSED" | "CANCELLED";

export interface ModuleEntry {
  id: string;
  module: "CAREER" | "LEARNING" | "HEALTH" | "LIFE" | "GOLDCAR12" | "PROJECTS";
  project_id?: string | null;
  entry_type: string;
  title: string;
  detail: string | null;
  entry_date: string; // YYYY-MM-DD
  metric_value: number | null; // e.g., hours studied, sleep hours, gym sessions, VND/month subscription
  metric_unit: string | null; // e.g., "giờ", "buổi", "VND/tháng", "%"
  status: ModuleEntryStatus;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
}

export type SyncDirection = "SYNC_IN" | "SYNC_OUT" | "SYNC_FULL";

export interface SyncExportPayload {
  schema_version: string;
  protocol_version: string;
  sync_direction: SyncDirection;
  exported_at: string;
  source_system: string;
  verification_status: VerificationStatus;
  data: {
    user_profiles?: UserProfile[];
    tasks: Task[];
    task_dependencies?: TaskDependency[];
    daily_focus?: DailyFocusEntry[];
    inbox_items?: InboxItem[];
    accounts?: Account[];
    categories?: Category[];
    transactions?: Transaction[];
    budgets?: Budget[];
    debts?: Debt[];
    goals?: Goal[];
    approvals: Approval[];
    weekly_reviews?: WeeklyReview[];
    agents?: Agent[];
    sources?: Source[];
    knowledge_notes?: KnowledgeNote[];
    module_entries?: ModuleEntry[];
    project_spaces?: ProjectSpace[];
    audit_logs?: AuditLog[];
  };
  summary: {
    deadlines: Array<{ task_id: string; display_id: string; title: string; due_at: string; status: TaskStatus }>;
    pending_approvals: Array<{ id: string; request_code: string; requested_action: string; risk_level: ApprovalRiskLevel }>;
    evidence_items: Array<{ task_id: string; display_id: string; evidence: string }>;
    risks: string[];
  };
}
