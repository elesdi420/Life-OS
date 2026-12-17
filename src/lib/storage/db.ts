import Dexie, { type EntityTable } from "dexie";
import type {
  Account,
  Agent,
  Approval,
  AuditLog,
  Budget,
  Category,
  DailyFocusEntry,
  Debt,
  Goal,
  InboxItem,
  KnowledgeNote,
  ModuleEntry,
  ProjectSpace,
  Source,
  Task,
  TaskDependency,
  Transaction,
  UserProfile,
  WeeklyReview,
} from "@/domain/entities/types";

const BASE_STORES = {
  user_profiles: "id, updated_at",
  tasks:
    "id, &display_id, module, status, priority, importance, urgency, due_at, assigned_agent_id, approval_id, archived_at, updated_at, is_demo",
  task_dependencies: "id, task_id, depends_on_task_id, is_demo",
  daily_focus: "id, focus_date, task_id, rank, is_demo",
  inbox_items: "id, status, source_type, linked_task_id, received_at, is_demo",
  accounts: "id, account_type, reconciliation_status, archived_at, is_demo",
  categories: "id, kind, name, is_demo",
  transactions:
    "id, account_id, destination_account_id, transaction_type, category_id, status, transaction_date, is_demo",
  budgets: "id, category_id, period_start, period_end, status, is_demo",
  debts: "id, status, due_date, is_demo",
  goals: "id, module, status, target_date, is_demo",
  approvals:
    "id, &request_code, status, category, target_entity, target_id, risk_level, created_at, is_demo",
  weekly_reviews: "id, week_start, week_end, created_at, is_demo",
  agents: "id, name, integration_status",
  audit_logs: "id, timestamp, actor, action, entity_type, entity_id, result",
  sources: "id, source_type, verification_status, is_demo",
};

export class PersonalOSDatabase extends Dexie {
  user_profiles!: EntityTable<UserProfile, "id">;
  tasks!: EntityTable<Task, "id">;
  task_dependencies!: EntityTable<TaskDependency, "id">;
  daily_focus!: EntityTable<DailyFocusEntry, "id">;
  inbox_items!: EntityTable<InboxItem, "id">;
  accounts!: EntityTable<Account, "id">;
  categories!: EntityTable<Category, "id">;
  transactions!: EntityTable<Transaction, "id">;
  budgets!: EntityTable<Budget, "id">;
  debts!: EntityTable<Debt, "id">;
  goals!: EntityTable<Goal, "id">;
  approvals!: EntityTable<Approval, "id">;
  weekly_reviews!: EntityTable<WeeklyReview, "id">;
  agents!: EntityTable<Agent, "id">;
  audit_logs!: EntityTable<AuditLog, "id">;
  sources!: EntityTable<Source, "id">;
  knowledge_notes!: EntityTable<KnowledgeNote, "id">;
  module_entries!: EntityTable<ModuleEntry, "id">;
  project_spaces!: EntityTable<ProjectSpace, "id">;

  constructor(name = "PersonalOSv4DB") {
    super(name);
    this.version(1).stores(BASE_STORES);
    this.version(2).stores({
      ...BASE_STORES,
      knowledge_notes: "id, module, pinned, linked_task_id, updated_at, is_demo",
      module_entries: "id, module, entry_type, entry_date, status, is_demo",
    });
    this.version(3).stores({
      ...BASE_STORES,
      knowledge_notes: "id, module, pinned, linked_task_id, updated_at, is_demo",
      module_entries: "id, module, entry_type, entry_date, status, is_demo",
      project_spaces: "id, code, status, updated_at, is_demo",
    });
  }
}

export const db = new PersonalOSDatabase();
