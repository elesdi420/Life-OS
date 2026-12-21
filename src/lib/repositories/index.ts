import type {
  Account,
  Agent,
  AgentIntegrationStatus,
  Approval,
  ApprovalStatus,
  AuditLog,
  AuditResult,
  Budget,
  Category,
  DailyFocusEntry,
  Debt,
  EisenhowerQuadrant,
  Goal,
  InboxItem,
  KnowledgeNote,
  ModuleEntry,
  ProjectSpace,
  SyncDirection,
  SyncExportPayload,
  Task,
  TaskDependency,
  TaskModule,
  TaskPriority,
  TaskStatus,
  Transaction,
  TransactionStatus,
  UserProfile,
  WeeklyReview,
} from "@/domain/entities/types";
import {
  accountCreateSchema,
  approvalCreateSchema,
  budgetCreateSchema,
  debtCreateSchema,
  goalCreateSchema,
  inboxCreateSchema,
  knowledgeNoteCreateSchema,
  moduleEntryCreateSchema,
  nonNegativeVndIntegerSchema,
  projectSpaceCreateSchema,
  PROTOCOL_VERSION,
  SCHEMA_VERSION,
  taskCreateSchema,
  transactionCreateSchema,
  weeklyReviewCreateSchema,
} from "@/domain/schemas";
import {
  assertUniqueDisplayId,
  generateDisplayId,
  isTaskOverdue,
  quadrantToImportanceUrgency,
  validateTaskTransitionToDone,
} from "@/domain/rules/taskRules";
import { calculateFinanceSummary } from "@/domain/rules/financeRules";
import type {
  AiParsedProposal,
  AiSourceTool,
} from "@/domain/rules/aiBridgeRules";
import type { DraftCsvTransaction } from "@/domain/rules/csvStatementRules";
import {
  buildSyncImportPreview,
  type LocalSnapshot,
  type SyncEntityTable,
  type SyncImportPreview,
} from "@/domain/rules/syncRules";
import { DEFAULT_TIMEZONE, getDateKeyInTimezone } from "@/lib/dates";
import { createUuid, sanitizePlainText } from "@/lib/utils";
import { db, type PersonalOSDatabase } from "@/lib/storage/db";
import {
  buildDemoDataset,
  createDefaultAgents,
  createDefaultCategories,
  createDefaultProfile,
  DEFAULT_OWNER_ID,
  type WorkspaceSeedOptions,
} from "@/lib/repositories/seed";

export type ConflictResolution = "KEEP_LOCAL" | "OVERWRITE_WITH_IMPORT";

let defaultOwnerActor = "Owner";

async function appendAudit(
  database: PersonalOSDatabase,
  entry: {
    actor?: string;
    action: string;
    entity_type: string;
    entity_id: string;
    previous_value?: unknown;
    new_value?: unknown;
    result?: AuditResult;
    detail?: string | null;
  },
): Promise<AuditLog> {
  const log: AuditLog = {
    id: createUuid(),
    actor: entry.actor ?? defaultOwnerActor,
    action: entry.action,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    previous_value:
      entry.previous_value !== undefined
        ? JSON.stringify(entry.previous_value)
        : null,
    new_value:
      entry.new_value !== undefined ? JSON.stringify(entry.new_value) : null,
    timestamp: new Date().toISOString(),
    result: entry.result ?? "SUCCESS",
    detail: entry.detail ?? null,
  };
  await database.audit_logs.add(log);
  return log;
}

export const WorkspaceRepository = {
  async ensureInitialized(
    database: PersonalOSDatabase = db,
    options?: WorkspaceSeedOptions,
  ): Promise<UserProfile> {
    const existingProfile =
      (await database.user_profiles.get(DEFAULT_OWNER_ID)) ??
      (await database.user_profiles.toCollection().first());
    const nowIso = new Date().toISOString();

    let profile = existingProfile;
    if (!profile) {
      profile = createDefaultProfile(nowIso, options);
      await database.user_profiles.put(profile);
    }
    defaultOwnerActor = profile.display_name || "Owner";

    const agentCount = await database.agents.count();
    if (agentCount === 0) {
      await database.agents.bulkPut(createDefaultAgents(nowIso, profile.locale));
    }

    const categoryCount = await database.categories.count();
    if (categoryCount === 0) {
      await database.categories.bulkPut(createDefaultCategories(profile.locale));
    }

    return profile;
  },

  async initializeEmptyWorkspace(
    database: PersonalOSDatabase = db,
    options?: WorkspaceSeedOptions,
  ): Promise<UserProfile> {
    const profile = await this.ensureInitialized(database, options);
    const isEn = (options?.locale ?? profile.locale).toLowerCase().startsWith("en");
    const nextLocale = options?.locale ?? profile.locale;
    const nextCurrency = options?.currency ?? profile.currency;
    const nextDisplayName = options?.displayName?.trim()
      ? sanitizePlainText(options.displayName.trim())
      : profile.display_name;
    const updated: UserProfile = {
      ...profile,
      display_name: nextDisplayName,
      locale: nextLocale,
      currency: nextCurrency,
      timezone: options?.timezone ?? profile.timezone,
      preferences: {
        ...profile.preferences,
        date_format: isEn ? "YYYY-MM-DD" : profile.preferences.date_format,
        persona: options?.persona ?? profile.preferences.persona,
        enable_life_modules:
          options?.persona !== undefined
            ? options.persona === "LIFE_RESET"
            : (profile.preferences.enable_life_modules ?? false),
        onboarding_completed: true,
        workspace_mode: "EMPTY",
        local_storage_notice_acknowledged: true,
      },
      updated_at: new Date().toISOString(),
    };
    defaultOwnerActor = updated.display_name || "Owner";

    await database.transaction(
      "rw",
      database.user_profiles,
      database.agents,
      database.categories,
      database.audit_logs,
      async () => {
        await database.user_profiles.put(updated);
        if (options?.locale) {
          await database.agents.bulkPut(
            createDefaultAgents(updated.updated_at, nextLocale),
          );
          await database.categories.bulkPut(createDefaultCategories(nextLocale));
        }
        await appendAudit(database, {
          actor: defaultOwnerActor,
          action: "WORKSPACE_INITIALIZE_EMPTY",
          entity_type: "WORKSPACE",
          entity_id: updated.id,
          new_value: { workspace_mode: "EMPTY", locale: nextLocale, currency: nextCurrency },
          detail: "Khởi tạo không gian làm việc trống.",
        });
      },
    );
    return updated;
  },

  async initializeDemoWorkspace(
    database: PersonalOSDatabase = db,
    options?: WorkspaceSeedOptions,
  ): Promise<UserProfile> {
    const profile = await this.ensureInitialized(database, options);
    const nextLocale = options?.locale ?? profile.locale;
    const isEn = nextLocale.toLowerCase().startsWith("en");
    const nextCurrency = options?.currency ?? profile.currency;
    const nextTimezone = options?.timezone ?? profile.timezone;
    const nextDisplayName = options?.displayName?.trim()
      ? sanitizePlainText(options.displayName.trim())
      : profile.display_name;

    const demo = buildDemoDataset(new Date(), nextTimezone, {
      persona: options?.persona ?? profile.preferences.persona,
      locale: nextLocale,
      currency: nextCurrency,
    });
    const updated: UserProfile = {
      ...profile,
      display_name: nextDisplayName,
      locale: nextLocale,
      currency: nextCurrency,
      timezone: nextTimezone,
      preferences: {
        ...profile.preferences,
        date_format: isEn ? "YYYY-MM-DD" : profile.preferences.date_format,
        persona: options?.persona ?? profile.preferences.persona,
        enable_life_modules:
          options?.persona !== undefined
            ? options.persona === "LIFE_RESET"
            : (profile.preferences.enable_life_modules ?? false),
        onboarding_completed: true,
        workspace_mode: "DEMO",
        local_storage_notice_acknowledged: true,
      },
      updated_at: new Date().toISOString(),
    };
    defaultOwnerActor = updated.display_name || "Owner";

    await database.transaction("rw", database.tables, async () => {
      await database.agents.bulkPut(createDefaultAgents(updated.updated_at, nextLocale));
      await database.categories.bulkPut(createDefaultCategories(nextLocale));
      await database.project_spaces.bulkPut(demo.project_spaces);
      await database.tasks.bulkPut(demo.tasks);
      await database.daily_focus.bulkPut(demo.daily_focus);
      await database.inbox_items.bulkPut(demo.inbox_items);
      await database.accounts.bulkPut(demo.accounts);
      await database.transactions.bulkPut(demo.transactions);
      await database.budgets.bulkPut(demo.budgets);
      await database.debts.bulkPut(demo.debts);
      await database.goals.bulkPut(demo.goals);
      await database.approvals.bulkPut(demo.approvals);
      await database.weekly_reviews.bulkPut(demo.weekly_reviews);
      await database.sources.bulkPut(demo.sources);
      await database.knowledge_notes.bulkPut(demo.knowledge_notes);
      await database.module_entries.bulkPut(demo.module_entries);
      await database.user_profiles.put(updated);
      await appendAudit(database, {
        actor: defaultOwnerActor,
        action: "WORKSPACE_LOAD_DEMO",
        entity_type: "WORKSPACE",
        entity_id: updated.id,
        new_value: {
          demo_tasks: demo.tasks.length,
          demo_accounts: demo.accounts.length,
          persona: updated.preferences.persona ?? "TECH_PRO",
          currency: nextCurrency,
        },
        detail: "Nạp bộ dữ liệu mẫu DEMO (được gắn nhãn tách biệt hoàn toàn với dữ liệu thật).",
      });
    });

    return updated;
  },

  /**
   * Section 15 & AC-033: Remove ONLY DEMO records without affecting real user records.
   */
  async clearDemoDataOnly(database: PersonalOSDatabase = db): Promise<{ removedCount: number }> {
    let removedCount = 0;
    const skipTables = new Set(["user_profiles", "agents", "audit_logs"]);
    await database.transaction("rw", database.tables, async () => {
      for (const table of database.tables) {
        if (skipTables.has(table.name)) continue;
        const all = (await table.toArray()) as Array<{ id: string; is_demo?: boolean }>;
        const demoIds = all.filter((item) => item.is_demo === true).map((item) => item.id);
        if (demoIds.length > 0) {
          await table.bulkDelete(demoIds);
          removedCount += demoIds.length;
        }
      }

      const profile =
        (await database.user_profiles.get(DEFAULT_OWNER_ID)) ??
        (await database.user_profiles.toCollection().first());
      if (profile) {
        await database.user_profiles.put({
          ...profile,
          preferences: {
            ...profile.preferences,
            workspace_mode: "EMPTY",
          },
          updated_at: new Date().toISOString(),
        });
      }

      await appendAudit(database, {
        action: "WORKSPACE_CLEAR_DEMO",
        entity_type: "WORKSPACE",
        entity_id: DEFAULT_OWNER_ID,
        new_value: { removedCount },
        detail: `Đã xóa ${removedCount} bản ghi DEMO, giữ nguyên toàn bộ dữ liệu thật của người dùng.`,
      });
    });

    return { removedCount };
  },

  async resetAllData(database: PersonalOSDatabase = db): Promise<UserProfile> {
    await database.transaction("rw", database.tables, async () => {
      await Promise.all(database.tables.map((t) => t.clear()));

      const nowIso = new Date().toISOString();
      const freshProfile = createDefaultProfile(nowIso);
      freshProfile.preferences.onboarding_completed = true;
      freshProfile.preferences.workspace_mode = "EMPTY";
      freshProfile.preferences.local_storage_notice_acknowledged = true;

      await database.user_profiles.put(freshProfile);
      await database.agents.bulkPut(createDefaultAgents(nowIso));
      await database.categories.bulkPut(createDefaultCategories());
      await appendAudit(database, {
        action: "WORKSPACE_RESET_ALL",
        entity_type: "WORKSPACE",
        entity_id: freshProfile.id,
        detail: "Đặt lại toàn bộ dữ liệu cục bộ theo xác nhận của chủ sở hữu.",
      });
    });

    const profile = await database.user_profiles.get(DEFAULT_OWNER_ID);
    return profile ?? createDefaultProfile();
  },
};

export const TaskRepository = {
  async create(
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<Task> {
    const parsed = taskCreateSchema.parse(rawInput);
    const nowIso = new Date().toISOString();
    const profile = await database.user_profiles.get(DEFAULT_OWNER_ID);
    const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
    const todayKey = getDateKeyInTimezone(new Date(), timezone);

    const existingTasks = await database.tasks.toArray();
    const displayId = parsed.display_id?.trim()
      ? parsed.display_id.trim()
      : generateDisplayId(
          parsed.module,
          existingTasks.map((t) => t.display_id),
          todayKey,
        );

    assertUniqueDisplayId(displayId, existingTasks);

    const newTask: Task = {
      id: createUuid(), // BR-001: immutable internal UUID
      display_id: displayId,
      title: sanitizePlainText(parsed.title),
      description: parsed.description ? sanitizePlainText(parsed.description) : null,
      module: parsed.module,
      scope: parsed.scope,
      status: parsed.status,
      priority: parsed.priority,
      importance: parsed.importance,
      urgency: parsed.urgency,
      owner_id: parsed.owner_id,
      project_id: parsed.project_id ?? null,
      assigned_agent_id: parsed.assigned_agent_id ?? null,
      due_at: parsed.due_at ? parsed.due_at : null, // BR-005
      estimated_minutes: parsed.estimated_minutes ?? null,
      next_action: parsed.next_action ? sanitizePlainText(parsed.next_action) : null,
      completion_criteria: parsed.completion_criteria
        ? sanitizePlainText(parsed.completion_criteria)
        : null,
      evidence: parsed.evidence ? sanitizePlainText(parsed.evidence) : null,
      source_id: parsed.source_id ?? null,
      source_reference: parsed.source_reference
        ? sanitizePlainText(parsed.source_reference)
        : null,
      verification_status: parsed.verification_status,
      requires_approval: parsed.requires_approval,
      approval_id: parsed.approval_id ?? null,
      created_at: nowIso,
      updated_at: nowIso,
      completed_at: null,
      archived_at: null,
      revision: 1,
      is_demo: parsed.is_demo,
    };

    if (newTask.status === "DONE") {
      const approvals = await database.approvals.toArray();
      const check = validateTaskTransitionToDone(newTask, approvals);
      if (!check.valid) {
        await appendAudit(database, {
          action: "TASK_CREATE_BLOCKED",
          entity_type: "TASK",
          entity_id: newTask.id,
          result: "BLOCKED",
          detail: check.reasons.join(" "),
        });
        throw new Error(check.reasons.join(" "));
      }
      newTask.completed_at = nowIso;
    }

    await database.transaction("rw", database.tasks, database.audit_logs, async () => {
      await database.tasks.add(newTask);
      await appendAudit(database, {
        action: "TASK_CREATE",
        entity_type: "TASK",
        entity_id: newTask.id,
        new_value: { display_id: newTask.display_id, title: newTask.title, status: newTask.status },
        detail: `Tạo công việc ${newTask.display_id}: ${newTask.title}`,
      });
    });

    return newTask;
  },

  async update(
    id: string,
    patch: Partial<
      Omit<Task, "id" | "created_at" | "revision">
    >,
    database: PersonalOSDatabase = db,
  ): Promise<Task> {
    const existing = await database.tasks.get(id);
    if (!existing) {
      throw new Error("Không tìm thấy công việc cần cập nhật.");
    }

    if (patch.display_id && patch.display_id !== existing.display_id) {
      const allTasks = await database.tasks.toArray();
      assertUniqueDisplayId(patch.display_id, allTasks, id);
    }

    const nowIso = new Date().toISOString();
    const sanitizeOpt = (v: string | null | undefined) =>
      v && v.trim() ? sanitizePlainText(v.trim()) : null;

    const merged = {
      ...existing,
      ...patch,
      id: existing.id, // BR-001 immutable
      title:
        patch.title !== undefined
          ? sanitizePlainText(patch.title.trim())
          : existing.title,
      description:
        patch.description !== undefined
          ? sanitizeOpt(patch.description)
          : existing.description,
      due_at:
        patch.due_at !== undefined ? patch.due_at || null : existing.due_at,
      next_action:
        patch.next_action !== undefined
          ? sanitizeOpt(patch.next_action)
          : existing.next_action,
      completion_criteria:
        patch.completion_criteria !== undefined
          ? sanitizeOpt(patch.completion_criteria)
          : existing.completion_criteria,
      evidence:
        patch.evidence !== undefined
          ? sanitizeOpt(patch.evidence)
          : existing.evidence,
      source_reference:
        patch.source_reference !== undefined
          ? sanitizeOpt(patch.source_reference)
          : existing.source_reference,
      updated_at: nowIso,
      revision: existing.revision + 1,
    };

    // Enforce full schema validation on updates (BR-001..BR-005 / boundary validation)
    taskCreateSchema.parse({
      display_id: merged.display_id,
      title: merged.title,
      description: merged.description,
      module: merged.module,
      scope: merged.scope,
      status: merged.status,
      priority: merged.priority,
      importance: merged.importance,
      urgency: merged.urgency,
      owner_id: merged.owner_id,
      project_id: merged.project_id ?? null,
      assigned_agent_id: merged.assigned_agent_id,
      due_at: merged.due_at,
      estimated_minutes: merged.estimated_minutes,
      next_action: merged.next_action,
      completion_criteria: merged.completion_criteria,
      evidence: merged.evidence,
      source_id: merged.source_id,
      source_reference: merged.source_reference,
      verification_status: merged.verification_status,
      requires_approval: merged.requires_approval,
      approval_id: merged.approval_id,
      is_demo: merged.is_demo,
    });

    const candidate: Task = merged;

    if (candidate.status === "DONE" && existing.status !== "DONE") {
      const approvals = await database.approvals.toArray();
      const check = validateTaskTransitionToDone(candidate, approvals);
      if (!check.valid) {
        await appendAudit(database, {
          action: "TASK_STATUS_BLOCKED",
          entity_type: "TASK",
          entity_id: existing.id,
          previous_value: { status: existing.status },
          new_value: { attempted_status: "DONE" },
          result: "BLOCKED",
          detail: check.reasons.join(" "),
        });
        throw new Error(check.reasons.join(" "));
      }
      candidate.completed_at = nowIso;
    } else if (candidate.status !== "DONE") {
      candidate.completed_at = null;
    }

    await database.transaction("rw", database.tasks, database.audit_logs, async () => {
      await database.tasks.put(candidate);
      await appendAudit(database, {
        action:
          existing.status !== candidate.status
            ? "TASK_STATUS_TRANSITION"
            : "TASK_UPDATE",
        entity_type: "TASK",
        entity_id: candidate.id,
        previous_value: {
          status: existing.status,
          priority: existing.priority,
          importance: existing.importance,
          urgency: existing.urgency,
        },
        new_value: {
          status: candidate.status,
          priority: candidate.priority,
          importance: candidate.importance,
          urgency: candidate.urgency,
        },
        detail:
          existing.status !== candidate.status
            ? `Chuyển trạng thái ${candidate.display_id}: ${existing.status} → ${candidate.status}`
            : `Cập nhật công việc ${candidate.display_id}: ${candidate.title}`,
      });
    });

    return candidate;
  },

  async updateStatus(
    id: string,
    nextStatus: TaskStatus,
    database: PersonalOSDatabase = db,
  ): Promise<Task> {
    return this.update(id, { status: nextStatus }, database);
  },

  async moveQuadrant(
    id: string,
    quadrant: EisenhowerQuadrant,
    database: PersonalOSDatabase = db,
  ): Promise<Task> {
    const { importance, urgency } = quadrantToImportanceUrgency(quadrant);
    return this.update(id, { importance, urgency }, database);
  },

  async archive(
    id: string,
    database: PersonalOSDatabase = db,
  ): Promise<Task> {
    const existing = await database.tasks.get(id);
    if (!existing) throw new Error("Không tìm thấy công việc.");
    const nowIso = new Date().toISOString();
    const updated: Task = {
      ...existing,
      archived_at: nowIso,
      updated_at: nowIso,
      revision: existing.revision + 1,
    };

    await database.transaction(
      "rw",
      [database.tasks, database.daily_focus, database.audit_logs],
      async () => {
        await database.tasks.put(updated);
        // Remove from daily focus if archived
        const focusEntries = await database.daily_focus
          .where("task_id")
          .equals(id)
          .toArray();
        if (focusEntries.length > 0) {
          await database.daily_focus.bulkDelete(focusEntries.map((f) => f.id));
        }
        await appendAudit(database, {
          action: "TASK_ARCHIVE",
          entity_type: "TASK",
          entity_id: id,
          previous_value: { archived_at: null },
          new_value: { archived_at: nowIso },
          detail: `Lưu trữ công việc ${existing.display_id}: ${existing.title}`,
        });
      },
    );

    return updated;
  },

  async restore(id: string, database: PersonalOSDatabase = db): Promise<Task> {
    const existing = await database.tasks.get(id);
    if (!existing) throw new Error("Không tìm thấy công việc.");
    const nowIso = new Date().toISOString();
    const updated: Task = {
      ...existing,
      archived_at: null,
      updated_at: nowIso,
      revision: existing.revision + 1,
    };
    await database.transaction("rw", database.tasks, database.audit_logs, async () => {
      await database.tasks.put(updated);
      await appendAudit(database, {
        action: "TASK_RESTORE",
        entity_type: "TASK",
        entity_id: id,
        detail: `Khôi phục công việc ${existing.display_id}: ${existing.title}`,
      });
    });
    return updated;
  },

  async addDependency(
    taskId: string,
    dependsOnTaskId: string,
    dependencyType: "BLOCKS" | "RELATED" = "BLOCKS",
    database: PersonalOSDatabase = db,
  ): Promise<TaskDependency> {
    if (taskId === dependsOnTaskId) {
      throw new Error("Công việc không thể phụ thuộc vào chính nó.");
    }
    const existing = await database.task_dependencies
      .where("task_id")
      .equals(taskId)
      .toArray();
    if (existing.some((d) => d.depends_on_task_id === dependsOnTaskId)) {
      throw new Error("Phụ thuộc này đã tồn tại.");
    }
    const parentTask = await database.tasks.get(taskId);
    const dep: TaskDependency = {
      id: createUuid(),
      task_id: taskId,
      depends_on_task_id: dependsOnTaskId,
      dependency_type: dependencyType,
      is_demo: parentTask?.is_demo ?? false,
    };
    await database.transaction(
      "rw",
      database.task_dependencies,
      database.audit_logs,
      async () => {
        await database.task_dependencies.add(dep);
        await appendAudit(database, {
          action: "TASK_DEPENDENCY_ADD",
          entity_type: "TASK_DEPENDENCY",
          entity_id: dep.id,
          new_value: dep,
          detail: `Thêm liên kết phụ thuộc (${dependencyType}).`,
        });
      },
    );
    return dep;
  },

  async removeDependency(
    dependencyId: string,
    database: PersonalOSDatabase = db,
  ): Promise<void> {
    const existing = await database.task_dependencies.get(dependencyId);
    if (!existing) return;
    await database.transaction(
      "rw",
      database.task_dependencies,
      database.audit_logs,
      async () => {
        await database.task_dependencies.delete(dependencyId);
        await appendAudit(database, {
          action: "TASK_DEPENDENCY_REMOVE",
          entity_type: "TASK_DEPENDENCY",
          entity_id: dependencyId,
          previous_value: existing,
          detail: `Gỡ liên kết phụ thuộc (${existing.dependency_type}).`,
        });
      },
    );
  },
};

export const DailyFocusRepository = {
  /**
   * BR-006 / AC-016: Strictly prevent more than 3 primary focus tasks per day.
   */
  async addFocusTask(
    focusDate: string,
    taskId: string,
    isOverride = true,
    database: PersonalOSDatabase = db,
  ): Promise<DailyFocusEntry> {
    const existing = await database.daily_focus
      .where("focus_date")
      .equals(focusDate)
      .sortBy("rank");

    if (existing.some((item) => item.task_id === taskId)) {
      throw new Error("Công việc này đã nằm trong danh sách Trọng tâm hôm nay.");
    }
    if (existing.length >= 3) {
      throw new Error(
        "Trọng tâm mỗi ngày chỉ cho phép tối đa 3 công việc chính (BR-006). Hãy bỏ bớt một mục trước khi thêm mới.",
      );
    }

    const task = await database.tasks.get(taskId);
    if (!task || task.archived_at !== null) {
      throw new Error("Chỉ có thể chọn công việc đang hoạt động.");
    }

    const nextRank = (existing.length + 1) as 1 | 2 | 3;
    const entry: DailyFocusEntry = {
      id: createUuid(),
      focus_date: focusDate,
      task_id: taskId,
      rank: nextRank,
      is_override: isOverride,
      created_at: new Date().toISOString(),
      is_demo: task.is_demo,
    };

    await database.transaction(
      "rw",
      database.daily_focus,
      database.audit_logs,
      async () => {
        await database.daily_focus.add(entry);
        await appendAudit(database, {
          action: "DAILY_FOCUS_ADD",
          entity_type: "DAILY_FOCUS",
          entity_id: entry.id,
          new_value: { focus_date: focusDate, task_id: taskId, rank: nextRank },
          detail: `Thêm ${task.display_id} vào Trọng tâm ngày ${focusDate} (vị trí #${nextRank}).`,
        });
      },
    );

    return entry;
  },

  async removeFocusTask(
    entryId: string,
    database: PersonalOSDatabase = db,
  ): Promise<void> {
    const entry = await database.daily_focus.get(entryId);
    if (!entry) return;

    await database.transaction(
      "rw",
      database.daily_focus,
      database.audit_logs,
      async () => {
        await database.daily_focus.delete(entryId);
        const remaining = await database.daily_focus
          .where("focus_date")
          .equals(entry.focus_date)
          .sortBy("rank");
        for (let idx = 0; idx < remaining.length; idx += 1) {
          const item = remaining[idx];
          if (item && item.rank !== idx + 1) {
            await database.daily_focus.put({
              ...item,
              rank: (idx + 1) as 1 | 2 | 3,
            });
          }
        }
        await appendAudit(database, {
          action: "DAILY_FOCUS_REMOVE",
          entity_type: "DAILY_FOCUS",
          entity_id: entryId,
          detail: `Gỡ công việc khỏi Trọng tâm ngày ${entry.focus_date}.`,
        });
      },
    );
  },

  async moveFocusRank(
    entryId: string,
    direction: "UP" | "DOWN",
    database: PersonalOSDatabase = db,
  ): Promise<void> {
    const entry = await database.daily_focus.get(entryId);
    if (!entry) return;
    const list = await database.daily_focus
      .where("focus_date")
      .equals(entry.focus_date)
      .sortBy("rank");
    const idx = list.findIndex((i) => i.id === entryId);
    const swapIdx = direction === "UP" ? idx - 1 : idx + 1;
    const current = list[idx];
    const target = list[swapIdx];
    if (!current || !target) return;

    await database.transaction("rw", database.daily_focus, async () => {
      await database.daily_focus.put({ ...current, rank: target.rank });
      await database.daily_focus.put({ ...target, rank: current.rank });
    });
  },
};

export const InboxRepository = {
  async create(
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<InboxItem> {
    const parsed = inboxCreateSchema.parse(rawInput);
    const item: InboxItem = {
      id: createUuid(),
      title: sanitizePlainText(parsed.title),
      content: parsed.content ? sanitizePlainText(parsed.content) : null,
      source_type: parsed.source_type,
      source_reference: parsed.source_reference
        ? sanitizePlainText(parsed.source_reference)
        : null,
      status: "UNPROCESSED",
      linked_task_id: null,
      clarification_note: null,
      received_at: new Date().toISOString(),
      processed_at: null,
      is_demo: parsed.is_demo,
    };

    await database.transaction(
      "rw",
      database.inbox_items,
      database.audit_logs,
      async () => {
        await database.inbox_items.add(item);
        await appendAudit(database, {
          action: "INBOX_CREATE",
          entity_type: "INBOX_ITEM",
          entity_id: item.id,
          new_value: { title: item.title, source_type: item.source_type },
          detail: `Ghi nhận mục mới vào Inbox: ${item.title}`,
        });
      },
    );

    return item;
  },

  async findPotentialDuplicates(
    item: InboxItem,
    database: PersonalOSDatabase = db,
  ): Promise<Task[]> {
    const tasks = await database.tasks.toArray();
    const titleNeedle = item.title.trim().toLowerCase();
    const refNeedle = item.source_reference?.trim().toLowerCase() ?? "";

    return tasks.filter((t) => {
      if (t.archived_at !== null) return false;
      const sameRef =
        Boolean(refNeedle) &&
        Boolean(t.source_reference) &&
        t.source_reference!.trim().toLowerCase() === refNeedle;
      const similarTitle =
        t.title.trim().toLowerCase() === titleNeedle ||
        t.title.trim().toLowerCase().includes(titleNeedle) ||
        titleNeedle.includes(t.title.trim().toLowerCase());
      return sameRef || similarTitle;
    });
  },

  async convertToTask(
    inboxId: string,
    options: {
      module: TaskModule;
      priority: TaskPriority;
      due_at?: string | null;
      allowDuplicate?: boolean;
    },
    database: PersonalOSDatabase = db,
  ): Promise<Task> {
    return database.transaction(
      "rw",
      [database.inbox_items, database.tasks, database.user_profiles, database.audit_logs],
      async () => {
        const item = await database.inbox_items.get(inboxId);
        if (!item) throw new Error("Không tìm thấy mục Inbox.");
        if (item.status === "CONVERTED" || item.status === "LINKED") {
          throw new Error("Mục Inbox này đã được chuyển đổi hoặc liên kết trước đó.");
        }

        if (!options.allowDuplicate) {
          const dupes = await this.findPotentialDuplicates(item, database);
          if (dupes.length > 0) {
            throw new Error(
              `Phát hiện công việc tương tự (${dupes[0]?.display_id}: ${dupes[0]?.title}). Hãy liên kết với công việc có sẵn hoặc xác nhận tạo mới.`,
            );
          }
        }

        const profile =
        (await database.user_profiles.get(DEFAULT_OWNER_ID)) ??
        (await database.user_profiles.toCollection().first());
        const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
        const todayKey = getDateKeyInTimezone(new Date(), timezone);
        const existingTasks = await database.tasks.toArray();
        const displayId = generateDisplayId(
          options.module,
          existingTasks.map((t) => t.display_id),
          todayKey,
        );
        const nowIso = new Date().toISOString();

        const parsed = taskCreateSchema.parse({
          display_id: displayId,
          title: item.title,
          description: item.content,
          module: options.module,
          priority: options.priority,
          due_at: options.due_at ?? null,
          source_reference: item.source_reference,
          is_demo: item.is_demo,
        });

        const createdTask: Task = {
          id: createUuid(),
          display_id: displayId,
          title: sanitizePlainText(parsed.title),
          description: parsed.description ? sanitizePlainText(parsed.description) : null,
          module: parsed.module,
          scope: parsed.scope,
          status: parsed.status,
          priority: parsed.priority,
          importance: parsed.importance,
          urgency: parsed.urgency,
          owner_id: parsed.owner_id,
          assigned_agent_id: null,
          due_at: parsed.due_at ?? null,
          estimated_minutes: null,
          next_action: null,
          completion_criteria: null,
          evidence: null,
          source_id: null,
          source_reference: parsed.source_reference ? sanitizePlainText(parsed.source_reference) : null,
          verification_status: parsed.verification_status,
          requires_approval: false,
          approval_id: null,
          created_at: nowIso,
          updated_at: nowIso,
          completed_at: null,
          archived_at: null,
          revision: 1,
          is_demo: parsed.is_demo,
        };

        await database.tasks.add(createdTask);
        await database.inbox_items.put({
          ...item,
          status: "CONVERTED",
          linked_task_id: createdTask.id,
          processed_at: nowIso,
        });
        await appendAudit(database, {
          action: "INBOX_CONVERT_TO_TASK",
          entity_type: "INBOX_ITEM",
          entity_id: item.id,
          new_value: { linked_task_id: createdTask.id, display_id: createdTask.display_id },
          detail: `Chuyển mục Inbox "${item.title}" thành công việc ${createdTask.display_id}.`,
        });

        return createdTask;
      },
    );
  },

  async linkToTask(
    inboxId: string,
    taskId: string,
    database: PersonalOSDatabase = db,
  ): Promise<InboxItem> {
    const item = await database.inbox_items.get(inboxId);
    if (!item) throw new Error("Không tìm thấy mục Inbox.");
    const task = await database.tasks.get(taskId);
    if (!task) throw new Error("Không tìm thấy công việc đích.");

    const updated: InboxItem = {
      ...item,
      status: "LINKED",
      linked_task_id: taskId,
      processed_at: new Date().toISOString(),
    };
    await database.transaction(
      "rw",
      database.inbox_items,
      database.audit_logs,
      async () => {
        await database.inbox_items.put(updated);
        await appendAudit(database, {
          action: "INBOX_LINK_TASK",
          entity_type: "INBOX_ITEM",
          entity_id: item.id,
          new_value: { linked_task_id: taskId },
          detail: `Liên kết mục Inbox "${item.title}" với công việc ${task.display_id}.`,
        });
      },
    );
    return updated;
  },

  async updateStatus(
    inboxId: string,
    status: "NEEDS_CLARIFICATION" | "DUPLICATE" | "ARCHIVED" | "UNPROCESSED",
    clarificationNote?: string,
    database: PersonalOSDatabase = db,
  ): Promise<InboxItem> {
    const item = await database.inbox_items.get(inboxId);
    if (!item) throw new Error("Không tìm thấy mục Inbox.");
    const updated: InboxItem = {
      ...item,
      status,
      clarification_note:
        clarificationNote !== undefined
          ? sanitizePlainText(clarificationNote)
          : item.clarification_note,
      processed_at: status === "UNPROCESSED" ? null : new Date().toISOString(),
    };
    await database.transaction(
      "rw",
      database.inbox_items,
      database.audit_logs,
      async () => {
        await database.inbox_items.put(updated);
        await appendAudit(database, {
          action: `INBOX_${status}`,
          entity_type: "INBOX_ITEM",
          entity_id: item.id,
          previous_value: { status: item.status },
          new_value: { status },
          detail: `Cập nhật mục Inbox "${item.title}" → ${status}.`,
        });
      },
    );
    return updated;
  },
};

export const FinanceRepository = {
  async createAccount(
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<Account> {
    const parsed = accountCreateSchema.parse(rawInput);
    const nowIso = new Date().toISOString();
    const account: Account = {
      id: createUuid(),
      name: sanitizePlainText(parsed.name),
      account_type: parsed.account_type,
      opening_balance: parsed.opening_balance,
      reserved_amount: parsed.reserved_amount,
      currency: parsed.currency,
      reconciliation_status: parsed.reconciliation_status,
      reconciled_at: parsed.reconciliation_status === "RECONCILED" ? nowIso : null,
      notes: parsed.notes ? sanitizePlainText(parsed.notes) : null,
      archived_at: null,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: parsed.is_demo,
    };

    await database.transaction(
      "rw",
      database.accounts,
      database.audit_logs,
      async () => {
        await database.accounts.add(account);
        await appendAudit(database, {
          action: "ACCOUNT_CREATE",
          entity_type: "ACCOUNT",
          entity_id: account.id,
          new_value: {
            name: account.name,
            opening_balance: account.opening_balance,
            reserved_amount: account.reserved_amount,
          },
          detail: `Tạo tài khoản ghi nhận cục bộ: ${account.name}`,
        });
      },
    );

    return account;
  },

  async reconcileAccount(
    accountId: string,
    status: "RECONCILED" | "UNRECONCILED" | "NEEDS_REVIEW",
    reservedAmount?: number,
    database: PersonalOSDatabase = db,
  ): Promise<Account> {
    const existing = await database.accounts.get(accountId);
    if (!existing) throw new Error("Không tìm thấy tài khoản.");
    if (reservedAmount !== undefined && (!Number.isSafeInteger(reservedAmount) || reservedAmount < 0)) {
      throw new Error("Quỹ dự phòng phải là số nguyên VND không âm (BR-009).");
    }
    const nowIso = new Date().toISOString();
    const updated: Account = {
      ...existing,
      reconciliation_status: status,
      reconciled_at: status === "RECONCILED" ? nowIso : existing.reconciled_at,
      reserved_amount: reservedAmount ?? existing.reserved_amount,
      updated_at: nowIso,
    };
    await database.transaction(
      "rw",
      database.accounts,
      database.audit_logs,
      async () => {
        await database.accounts.put(updated);
        await appendAudit(database, {
          action: "ACCOUNT_RECONCILE",
          entity_type: "ACCOUNT",
          entity_id: accountId,
          previous_value: {
            reconciliation_status: existing.reconciliation_status,
            reserved_amount: existing.reserved_amount,
          },
          new_value: {
            reconciliation_status: updated.reconciliation_status,
            reserved_amount: updated.reserved_amount,
          },
          detail: `Đối soát thủ công tài khoản "${existing.name}" → ${status}.`,
        });
      },
    );
    return updated;
  },

  async archiveAccount(
    accountId: string,
    database: PersonalOSDatabase = db,
  ): Promise<void> {
    const existing = await database.accounts.get(accountId);
    if (!existing) return;
    const nowIso = new Date().toISOString();
    await database.transaction("rw", database.accounts, database.audit_logs, async () => {
      await database.accounts.put({ ...existing, archived_at: nowIso, updated_at: nowIso });
      await appendAudit(database, {
        action: "ACCOUNT_ARCHIVE",
        entity_type: "ACCOUNT",
        entity_id: accountId,
        detail: `Lưu trữ tài khoản "${existing.name}".`,
      });
    });
  },

  async createTransaction(
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<Transaction> {
    const parsed = transactionCreateSchema.parse(rawInput);
    const sourceAccount = await database.accounts.get(parsed.account_id);
    if (!sourceAccount || sourceAccount.archived_at !== null) {
      throw new Error("Tài khoản nguồn không tồn tại hoặc đã lưu trữ.");
    }
    if (parsed.transaction_type === "TRANSFER") {
      const destAccount = parsed.destination_account_id
        ? await database.accounts.get(parsed.destination_account_id)
        : undefined;
      if (!destAccount || destAccount.archived_at !== null) {
        throw new Error("Tài khoản đích không tồn tại hoặc đã lưu trữ.");
      }
    }

    const nowIso = new Date().toISOString();
    const tx: Transaction = {
      id: createUuid(),
      account_id: parsed.account_id,
      destination_account_id:
        parsed.transaction_type === "TRANSFER"
          ? parsed.destination_account_id ?? null
          : null,
      transaction_type: parsed.transaction_type,
      amount: parsed.amount,
      category_id:
        parsed.transaction_type === "TRANSFER" ? null : parsed.category_id ?? null,
      status: parsed.status,
      verification_status: parsed.verification_status,
      transaction_date: parsed.transaction_date,
      description: sanitizePlainText(parsed.description),
      source_reference: parsed.source_reference
        ? sanitizePlainText(parsed.source_reference)
        : null,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: parsed.is_demo,
    };

    await database.transaction(
      "rw",
      database.transactions,
      database.audit_logs,
      async () => {
        await database.transactions.add(tx);
        await appendAudit(database, {
          action: "TRANSACTION_CREATE",
          entity_type: "TRANSACTION",
          entity_id: tx.id,
          new_value: {
            type: tx.transaction_type,
            amount: tx.amount,
            status: tx.status,
          },
          detail: `Ghi nhận ${tx.transaction_type} (${tx.status}): ${tx.description} — ${tx.amount} VND`,
        });
      },
    );

    return tx;
  },

  /**
   * BL-007: Atomic batch import for validated CSV statement transactions.
   * Honors BR-009 (exact integer minor-units) and writes a single AuditLog entry (BR-018).
   */
  async importTransactionsBatch(
    rows: DraftCsvTransaction[],
    options: { accountId: string; fileName?: string },
    database: PersonalOSDatabase = db,
  ): Promise<{ importedCount: number; accountName: string; currency: string }> {
    if (rows.length === 0) {
      throw new Error("Không có dòng giao dịch nào được chọn để nhập.");
    }
    const account = await database.accounts.get(options.accountId);
    if (!account || account.archived_at !== null) {
      throw new Error("Tài khoản đích không tồn tại hoặc đã lưu trữ.");
    }

    const nowIso = new Date().toISOString();
    const toInsert: Transaction[] = rows.map((row) => {
      const parsed = transactionCreateSchema.parse({
        ...row,
        account_id: account.id,
        destination_account_id: null,
        is_demo: false,
      });
      return {
        id: createUuid(),
        account_id: account.id,
        destination_account_id: null,
        transaction_type: parsed.transaction_type,
        amount: parsed.amount,
        category_id: parsed.category_id ?? null,
        status: parsed.status,
        verification_status: parsed.verification_status,
        transaction_date: parsed.transaction_date,
        description: sanitizePlainText(parsed.description),
        source_reference: parsed.source_reference
          ? sanitizePlainText(parsed.source_reference)
          : null,
        created_at: nowIso,
        updated_at: nowIso,
        is_demo: false,
      };
    });

    await database.transaction(
      "rw",
      database.transactions,
      database.audit_logs,
      async () => {
        await database.transactions.bulkAdd(toInsert);
        await appendAudit(database, {
          action: "FINANCE_CSV_IMPORT",
          entity_type: "ACCOUNT",
          entity_id: account.id,
          new_value: {
            importedCount: toInsert.length,
            currency: account.currency,
            fileName: options.fileName ?? "pasted-csv",
          },
          detail: `Nhập CSV sao kê (+${toInsert.length} giao dịch, ${account.currency}) vào tài khoản "${account.name}".`,
        });
      },
    );

    return {
      importedCount: toInsert.length,
      accountName: account.name,
      currency: account.currency,
    };
  },

  async updateTransactionStatus(
    txId: string,
    status: TransactionStatus,
    database: PersonalOSDatabase = db,
  ): Promise<Transaction> {
    const existing = await database.transactions.get(txId);
    if (!existing) throw new Error("Không tìm thấy giao dịch.");
    const updated: Transaction = {
      ...existing,
      status,
      updated_at: new Date().toISOString(),
    };
    await database.transaction(
      "rw",
      database.transactions,
      database.audit_logs,
      async () => {
        await database.transactions.put(updated);
        await appendAudit(database, {
          action: "TRANSACTION_STATUS_UPDATE",
          entity_type: "TRANSACTION",
          entity_id: txId,
          previous_value: { status: existing.status },
          new_value: { status },
          detail: `Cập nhật giao dịch "${existing.description}": ${existing.status} → ${status}.`,
        });
      },
    );
    return updated;
  },

  async createBudget(
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<Budget> {
    const parsed = budgetCreateSchema.parse(rawInput);
    const nowIso = new Date().toISOString();
    const budget: Budget = {
      id: createUuid(),
      category_id: parsed.category_id,
      period_start: parsed.period_start,
      period_end: parsed.period_end,
      allocated_amount: parsed.allocated_amount,
      status: parsed.status,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: parsed.is_demo,
    };
    await database.transaction("rw", database.budgets, database.audit_logs, async () => {
      await database.budgets.add(budget);
      await appendAudit(database, {
        action: "BUDGET_CREATE",
        entity_type: "BUDGET",
        entity_id: budget.id,
        new_value: { category_id: budget.category_id, allocated_amount: budget.allocated_amount },
        detail: `Tạo ngân sách ${budget.allocated_amount} VND (${budget.period_start} → ${budget.period_end}).`,
      });
    });
    return budget;
  },

  async createDebt(
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<Debt> {
    const parsed = debtCreateSchema.parse(rawInput);
    const nowIso = new Date().toISOString();
    const debt: Debt = {
      id: createUuid(),
      creditor: sanitizePlainText(parsed.creditor),
      outstanding_amount: parsed.outstanding_amount,
      installment_amount: parsed.installment_amount ?? null,
      due_date: parsed.due_date ?? null,
      status: parsed.status,
      verification_status: parsed.verification_status,
      notes: parsed.notes ? sanitizePlainText(parsed.notes) : null,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: parsed.is_demo,
    };
    await database.transaction("rw", database.debts, database.audit_logs, async () => {
      await database.debts.add(debt);
      await appendAudit(database, {
        action: "DEBT_CREATE",
        entity_type: "DEBT",
        entity_id: debt.id,
        new_value: { creditor: debt.creditor, outstanding_amount: debt.outstanding_amount },
        detail: `Thêm nghĩa vụ nợ: ${debt.creditor} (${debt.outstanding_amount} VND).`,
      });
    });
    return debt;
  },

  async updateDebtStatus(
    debtId: string,
    status: "ACTIVE" | "PAID" | "OVERDUE",
    outstandingAmount?: number,
    database: PersonalOSDatabase = db,
  ): Promise<Debt> {
    const existing = await database.debts.get(debtId);
    if (!existing) throw new Error("Không tìm thấy khoản nợ.");
    const validatedOutstanding =
      outstandingAmount !== undefined
        ? nonNegativeVndIntegerSchema.parse(outstandingAmount)
        : status === "PAID"
          ? 0
          : existing.outstanding_amount;
    const updated: Debt = {
      ...existing,
      status,
      outstanding_amount: validatedOutstanding,
      updated_at: new Date().toISOString(),
    };
    await database.transaction("rw", database.debts, database.audit_logs, async () => {
      await database.debts.put(updated);
      await appendAudit(database, {
        action: "DEBT_UPDATE",
        entity_type: "DEBT",
        entity_id: debtId,
        previous_value: { status: existing.status, outstanding_amount: existing.outstanding_amount },
        new_value: { status: updated.status, outstanding_amount: updated.outstanding_amount },
        detail: `Cập nhật nghĩa vụ nợ "${existing.creditor}" → ${status}.`,
      });
    });
    return updated;
  },

  async createGoal(
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<Goal> {
    const parsed = goalCreateSchema.parse(rawInput);
    const nowIso = new Date().toISOString();
    const goal: Goal = {
      id: createUuid(),
      module: parsed.module,
      project_id: parsed.project_id ?? null,
      title: sanitizePlainText(parsed.title),
      target_value: parsed.target_value,
      current_value: parsed.current_value,
      unit: parsed.unit,
      target_date: parsed.target_date ?? null,
      status: parsed.status,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: parsed.is_demo,
    };
    await database.transaction("rw", database.goals, database.audit_logs, async () => {
      await database.goals.add(goal);
      await appendAudit(database, {
        action: "GOAL_CREATE",
        entity_type: "GOAL",
        entity_id: goal.id,
        new_value: { title: goal.title, target_value: goal.target_value },
        detail: `Tạo mục tiêu: ${goal.title}.`,
      });
    });
    return goal;
  },

  async updateGoalProgress(
    goalId: string,
    currentValue: number,
    database: PersonalOSDatabase = db,
  ): Promise<Goal> {
    if (!Number.isSafeInteger(currentValue) || currentValue < 0) {
      throw new Error("Giá trị tiến độ phải là số nguyên không âm.");
    }
    const existing = await database.goals.get(goalId);
    if (!existing) throw new Error("Không tìm thấy mục tiêu.");
    const updated: Goal = {
      ...existing,
      current_value: currentValue,
      status: currentValue >= existing.target_value ? "COMPLETED" : existing.status,
      updated_at: new Date().toISOString(),
    };
    await database.transaction("rw", database.goals, database.audit_logs, async () => {
      await database.goals.put(updated);
      await appendAudit(database, {
        action: "GOAL_PROGRESS_UPDATE",
        entity_type: "GOAL",
        entity_id: goalId,
        previous_value: { current_value: existing.current_value },
        new_value: { current_value: updated.current_value },
        detail: `Cập nhật tiến độ mục tiêu "${existing.title}".`,
      });
    });
    return updated;
  },

  async createCategory(
    input: { name: string; kind: "INCOME" | "EXPENSE"; color?: string },
    database: PersonalOSDatabase = db,
  ): Promise<Category> {
    const trimmed = input.name.trim();
    if (trimmed.length < 2) throw new Error("Tên danh mục tối thiểu 2 ký tự.");
    const cat: Category = {
      id: createUuid(),
      name: sanitizePlainText(trimmed),
      kind: input.kind,
      color: input.color ?? "#6366f1",
      is_demo: false,
    };
    await database.transaction("rw", database.categories, database.audit_logs, async () => {
      await database.categories.add(cat);
      await appendAudit(database, {
        action: "CATEGORY_CREATE",
        entity_type: "CATEGORY",
        entity_id: cat.id,
        new_value: cat,
        detail: `Tạo danh mục ${cat.kind}: ${cat.name}`,
      });
    });
    return cat;
  },

  async updateTransaction(
    txId: string,
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<Transaction> {
    const existing = await database.transactions.get(txId);
    if (!existing) throw new Error("Không tìm thấy giao dịch.");
    const parsed = transactionCreateSchema.parse(rawInput);

    const sourceAccount = await database.accounts.get(parsed.account_id);
    if (
      !sourceAccount ||
      (sourceAccount.archived_at !== null && parsed.account_id !== existing.account_id)
    ) {
      throw new Error("Tài khoản nguồn không tồn tại hoặc đã lưu trữ.");
    }
    if (parsed.transaction_type === "TRANSFER") {
      const destAccount = parsed.destination_account_id
        ? await database.accounts.get(parsed.destination_account_id)
        : undefined;
      if (
        !destAccount ||
        (destAccount.archived_at !== null &&
          parsed.destination_account_id !== existing.destination_account_id)
      ) {
        throw new Error("Tài khoản đích không tồn tại hoặc đã lưu trữ.");
      }
    }

    const updated: Transaction = {
      ...existing,
      account_id: parsed.account_id,
      destination_account_id:
        parsed.transaction_type === "TRANSFER" ? parsed.destination_account_id ?? null : null,
      transaction_type: parsed.transaction_type,
      amount: parsed.amount,
      category_id: parsed.transaction_type === "TRANSFER" ? null : parsed.category_id ?? null,
      status: parsed.status,
      verification_status: parsed.verification_status,
      transaction_date: parsed.transaction_date,
      description: sanitizePlainText(parsed.description),
      source_reference: parsed.source_reference ? sanitizePlainText(parsed.source_reference) : null,
      updated_at: new Date().toISOString(),
    };
    await database.transaction("rw", database.transactions, database.audit_logs, async () => {
      await database.transactions.put(updated);
      await appendAudit(database, {
        action: "TRANSACTION_UPDATE",
        entity_type: "TRANSACTION",
        entity_id: txId,
        previous_value: { amount: existing.amount, status: existing.status },
        new_value: { amount: updated.amount, status: updated.status },
        detail: `Cập nhật giao dịch "${updated.description}" (${updated.amount} VND).`,
      });
    });
    return updated;
  },

  async updateBudget(
    budgetId: string,
    patch: { allocated_amount?: number; status?: "ACTIVE" | "ARCHIVED" },
    database: PersonalOSDatabase = db,
  ): Promise<Budget> {
    const existing = await database.budgets.get(budgetId);
    if (!existing) throw new Error("Không tìm thấy ngân sách.");
    if (
      patch.allocated_amount !== undefined &&
      (!Number.isSafeInteger(patch.allocated_amount) || patch.allocated_amount <= 0)
    ) {
      throw new Error("Hạn mức ngân sách phải là số nguyên dương VND (BR-009).");
    }
    const updated: Budget = {
      ...existing,
      allocated_amount: patch.allocated_amount ?? existing.allocated_amount,
      status: patch.status ?? existing.status,
      updated_at: new Date().toISOString(),
    };
    await database.transaction("rw", database.budgets, database.audit_logs, async () => {
      await database.budgets.put(updated);
      await appendAudit(database, {
        action: "BUDGET_UPDATE",
        entity_type: "BUDGET",
        entity_id: budgetId,
        previous_value: { allocated_amount: existing.allocated_amount, status: existing.status },
        new_value: { allocated_amount: updated.allocated_amount, status: updated.status },
        detail: `Cập nhật ngân sách (${updated.allocated_amount} VND, ${updated.status}).`,
      });
    });
    return updated;
  },

  async deleteGoal(goalId: string, database: PersonalOSDatabase = db): Promise<void> {
    const existing = await database.goals.get(goalId);
    if (!existing) return;
    await database.transaction("rw", database.goals, database.audit_logs, async () => {
      await database.goals.delete(goalId);
      await appendAudit(database, {
        action: "GOAL_DELETE",
        entity_type: "GOAL",
        entity_id: goalId,
        detail: `Xóa mục tiêu "${existing.title}".`,
      });
    });
  },
};

export const ApprovalRepository = {
  async create(
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<Approval> {
    const parsed = approvalCreateSchema.parse(rawInput);
    const nowIso = new Date().toISOString();
    const profile = await database.user_profiles.get(DEFAULT_OWNER_ID);
    const todayKey = getDateKeyInTimezone(
      new Date(),
      profile?.timezone ?? DEFAULT_TIMEZONE,
    );
    const compact = todayKey.replace(/-/g, "");
    const existing = await database.approvals.toArray();
    const existingCodes = new Set(existing.map((a) => a.request_code));

    let seq = 1;
    let code = `APR-${compact}-001`;
    while (existingCodes.has(code)) {
      seq += 1;
      code = `APR-${compact}-${String(seq).padStart(3, "0")}`;
    }

    const approval: Approval = {
      id: createUuid(),
      request_code: code,
      requested_action: sanitizePlainText(parsed.requested_action),
      category: parsed.category,
      target_entity: sanitizePlainText(parsed.target_entity),
      target_id: parsed.target_id ?? null,
      requester: sanitizePlainText(parsed.requester),
      risk_level: parsed.risk_level,
      scope: sanitizePlainText(parsed.scope),
      status: "PENDING",
      decision_maker: null,
      decision_reason: null,
      created_at: nowIso,
      decided_at: null,
      is_demo: parsed.is_demo,
    };

    await database.transaction(
      "rw",
      [database.approvals, database.tasks, database.audit_logs],
      async () => {
        await database.approvals.add(approval);
        if (approval.target_entity === "TASK" && approval.target_id) {
          const linkedTask = await database.tasks.get(approval.target_id);
          if (linkedTask) {
            await database.tasks.put({
              ...linkedTask,
              requires_approval: true,
              approval_id: approval.id,
              updated_at: nowIso,
              revision: linkedTask.revision + 1,
            });
          }
        }
        await appendAudit(database, {
          action: "APPROVAL_CREATE",
          entity_type: "APPROVAL",
          entity_id: approval.id,
          new_value: {
            request_code: approval.request_code,
            risk_level: approval.risk_level,
            target_entity: approval.target_entity,
            target_id: approval.target_id,
          },
          detail: `Tạo yêu cầu phê duyệt ${approval.request_code}: ${approval.requested_action}`,
        });
      },
    );

    return approval;
  },

  /**
   * FR-009 & BR-024: Decide an approval request.
   * Note: Approving does NOT automatically execute external actions.
   */
  async decide(
    approvalId: string,
    decision: Exclude<ApprovalStatus, "PENDING">,
    reason: string,
    decisionMaker = defaultOwnerActor,
    database: PersonalOSDatabase = db,
  ): Promise<Approval> {
    const existing = await database.approvals.get(approvalId);
    if (!existing) throw new Error("Không tìm thấy yêu cầu phê duyệt.");
    if (!reason.trim()) {
      throw new Error("Vui lòng nhập lý do quyết định phê duyệt để lưu nhật ký kiểm toán.");
    }
    const nowIso = new Date().toISOString();
    const updated: Approval = {
      ...existing,
      status: decision,
      decision_maker: sanitizePlainText(decisionMaker),
      decision_reason: sanitizePlainText(reason.trim()),
      decided_at: nowIso,
    };

    await database.transaction(
      "rw",
      database.approvals,
      database.audit_logs,
      async () => {
        await database.approvals.put(updated);
        await appendAudit(database, {
          action: `APPROVAL_${decision}`,
          entity_type: "APPROVAL",
          entity_id: approvalId,
          previous_value: { status: existing.status },
          new_value: { status: decision, decision_reason: updated.decision_reason },
          detail: `Quyết định ${existing.request_code} → ${decision}: ${updated.decision_reason}`,
        });
      },
    );

    return updated;
  },
};

export const WeeklyReviewRepository = {
  /**
   * FR-008 & BR-016: Save weekly review supporting partial entry,
   * automatically calculating verified metrics while keeping manual inputs clearly distinct.
   * Never automatically modifies budgets or calendars.
   */
  async saveReview(
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<WeeklyReview> {
    const parsed = weeklyReviewCreateSchema.parse(rawInput);
    const [accounts, transactions, budgets, categories, debts, profile] =
      await Promise.all([
        database.accounts.toArray(),
        database.transactions.toArray(),
        database.budgets.toArray(),
        database.categories.toArray(),
        database.debts.toArray(),
        database.user_profiles.toCollection().first(),
      ]);

    const activeAccountCurrencies = accounts
      .filter((a) => a.archived_at === null)
      .map((a) => (a.currency || "VND").toUpperCase());
    const preferredCurrency = (profile?.currency ?? "VND").toUpperCase();
    const effectiveCurrency = activeAccountCurrencies.includes(preferredCurrency)
      ? preferredCurrency
      : activeAccountCurrencies[0];

    const periodFinance = calculateFinanceSummary({
      accounts,
      transactions,
      budgets,
      categories,
      debts,
      periodStart: parsed.week_start,
      periodEnd: parsed.week_end,
      currency: effectiveCurrency,
    });

    const existingForWeek = await database.weekly_reviews
      .where("week_start")
      .equals(parsed.week_start)
      .first();

    const nowIso = new Date().toISOString();
    const review: WeeklyReview = {
      id: existingForWeek?.id ?? createUuid(),
      week_start: parsed.week_start,
      week_end: parsed.week_end,
      calculated_income: periodFinance.hasConfirmedTransactions
        ? periodFinance.totalConfirmedIncome
        : null,
      calculated_expenses: periodFinance.hasConfirmedTransactions
        ? periodFinance.totalConfirmedExpenses
        : null,
      calculated_available_funds: periodFinance.totalAvailableFunds,
      reported_income: parsed.reported_income ?? null,
      reported_expenses: parsed.reported_expenses ?? null,
      reported_available_funds: parsed.reported_available_funds ?? null,
      career_summary: parsed.career_summary ? sanitizePlainText(parsed.career_summary) : null,
      project_summary: parsed.project_summary ? sanitizePlainText(parsed.project_summary) : null,
      learning_summary: parsed.learning_summary ? sanitizePlainText(parsed.learning_summary) : null,
      average_sleep_hours: parsed.average_sleep_hours ?? null,
      gym_sessions: parsed.gym_sessions ?? null,
      mobility_summary: parsed.mobility_summary ? sanitizePlainText(parsed.mobility_summary) : null,
      achievements: parsed.achievements ? sanitizePlainText(parsed.achievements) : null,
      obstacles: parsed.obstacles ? sanitizePlainText(parsed.obstacles) : null,
      risks: parsed.risks ? sanitizePlainText(parsed.risks) : null,
      lessons_learned: parsed.lessons_learned ? sanitizePlainText(parsed.lessons_learned) : null,
      next_week_priorities: parsed.next_week_priorities.map(sanitizePlainText),
      proposed_budget_adjustments: parsed.proposed_budget_adjustments
        ? sanitizePlainText(parsed.proposed_budget_adjustments)
        : null,
      proposed_schedule_adjustments: parsed.proposed_schedule_adjustments
        ? sanitizePlainText(parsed.proposed_schedule_adjustments)
        : null,
      created_at: existingForWeek?.created_at ?? nowIso,
      updated_at: nowIso,
      is_demo: parsed.is_demo,
    };

    await database.transaction(
      "rw",
      database.weekly_reviews,
      database.audit_logs,
      async () => {
        await database.weekly_reviews.put(review);
        await appendAudit(database, {
          action: existingForWeek ? "WEEKLY_REVIEW_UPDATE" : "WEEKLY_REVIEW_CREATE",
          entity_type: "WEEKLY_REVIEW",
          entity_id: review.id,
          new_value: {
            week_start: review.week_start,
            week_end: review.week_end,
            next_week_priorities: review.next_week_priorities,
          },
          detail: `Lưu Weekly Review tuần ${review.week_start} → ${review.week_end} (chỉ đề xuất điều chỉnh, không tự ý sửa lịch/ngân sách).`,
        });
      },
    );

    return review;
  },
};

export const AgentRepository = {
  async updateAgent(
    agentId: string,
    patch: {
      integration_status?: AgentIntegrationStatus;
      notes?: string | null;
    },
    database: PersonalOSDatabase = db,
  ): Promise<Agent> {
    const existing = await database.agents.get(agentId);
    if (!existing) throw new Error("Không tìm thấy tác nhân AI.");

    // BR-015: Never allow falsely marking an external AI integration as CONNECTED in Phase 1 local MVP
    if (patch.integration_status === "CONNECTED") {
      throw new Error(
        "Chưa có kết nối API thực tế được xác minh trong Giai đoạn 1 MVP (BR-015). Chỉ hỗ trợ MANUAL_HANDOFF hoặc NOT_CONNECTED.",
      );
    }

    const updated: Agent = {
      ...existing,
      integration_status: patch.integration_status ?? existing.integration_status,
      notes: patch.notes !== undefined ? (patch.notes ? sanitizePlainText(patch.notes) : null) : existing.notes,
      updated_at: new Date().toISOString(),
    };
    await database.transaction("rw", database.agents, database.audit_logs, async () => {
      await database.agents.put(updated);
      await appendAudit(database, {
        action: "AGENT_UPDATE",
        entity_type: "AGENT",
        entity_id: agentId,
        previous_value: { integration_status: existing.integration_status },
        new_value: { integration_status: updated.integration_status },
        detail: `Cập nhật cấu hình bàn giao tác nhân ${existing.name}.`,
      });
    });
    return updated;
  },
};

export const SettingsRepository = {
  async updateProfile(
    patch: Partial<Pick<UserProfile, "display_name" | "email" | "timezone" | "locale" | "currency" | "working_schedule">> & {
      preferences?: Partial<UserProfile["preferences"]>;
    },
    database: PersonalOSDatabase = db,
  ): Promise<UserProfile> {
    const existing = await WorkspaceRepository.ensureInitialized(database);
    const updated: UserProfile = {
      ...existing,
      display_name: patch.display_name ? sanitizePlainText(patch.display_name.trim()) : existing.display_name,
      email: patch.email !== undefined ? (patch.email ? sanitizePlainText(patch.email.trim()) : null) : existing.email,
      timezone: patch.timezone ?? existing.timezone,
      locale: patch.locale ?? existing.locale,
      currency: patch.currency ?? existing.currency,
      working_schedule: patch.working_schedule ?? existing.working_schedule,
      preferences: {
        ...existing.preferences,
        ...(patch.preferences ?? {}),
      },
      updated_at: new Date().toISOString(),
    };
    defaultOwnerActor = updated.display_name || "Owner";

    await database.transaction(
      "rw",
      database.user_profiles,
      database.audit_logs,
      async () => {
        await database.user_profiles.put(updated);
        await appendAudit(database, {
          action: "SETTINGS_UPDATE",
          entity_type: "USER_PROFILE",
          entity_id: updated.id,
          new_value: {
            timezone: updated.timezone,
            currency: updated.currency,
            theme: updated.preferences.theme,
          },
          detail: "Cập nhật cấu hình người dùng & tùy chọn hệ thống.",
        });
      },
    );

    return updated;
  },
};

export const KnowledgeRepository = {
  async create(rawInput: unknown, database: PersonalOSDatabase = db): Promise<KnowledgeNote> {
    const parsed = knowledgeNoteCreateSchema.parse(rawInput);
    const nowIso = new Date().toISOString();
    const note: KnowledgeNote = {
      id: createUuid(),
      title: sanitizePlainText(parsed.title),
      content: sanitizePlainText(parsed.content),
      module: parsed.module,
      tags: parsed.tags.map((t) => sanitizePlainText(t.toLowerCase())),
      linked_task_id: parsed.linked_task_id ?? null,
      source_reference: parsed.source_reference ? sanitizePlainText(parsed.source_reference) : null,
      pinned: parsed.pinned,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: parsed.is_demo,
    };
    await database.transaction("rw", database.knowledge_notes, database.audit_logs, async () => {
      await database.knowledge_notes.add(note);
      await appendAudit(database, {
        action: "KNOWLEDGE_CREATE",
        entity_type: "KNOWLEDGE_NOTE",
        entity_id: note.id,
        new_value: { title: note.title, module: note.module },
        detail: `Tạo ghi chú tri thức: ${note.title}`,
      });
    });
    return note;
  },

  async update(
    id: string,
    patch: Partial<Omit<KnowledgeNote, "id" | "created_at">>,
    database: PersonalOSDatabase = db,
  ): Promise<KnowledgeNote> {
    const existing = await database.knowledge_notes.get(id);
    if (!existing) throw new Error("Không tìm thấy ghi chú.");
    const updated: KnowledgeNote = {
      ...existing,
      ...patch,
      title: patch.title !== undefined ? sanitizePlainText(patch.title) : existing.title,
      content: patch.content !== undefined ? sanitizePlainText(patch.content) : existing.content,
      tags: patch.tags !== undefined ? patch.tags.map((t) => sanitizePlainText(t.toLowerCase())) : existing.tags,
      updated_at: new Date().toISOString(),
    };
    await database.transaction("rw", database.knowledge_notes, database.audit_logs, async () => {
      await database.knowledge_notes.put(updated);
      await appendAudit(database, {
        action: "KNOWLEDGE_UPDATE",
        entity_type: "KNOWLEDGE_NOTE",
        entity_id: id,
        detail: `Cập nhật ghi chú tri thức: ${updated.title}`,
      });
    });
    return updated;
  },

  async remove(id: string, database: PersonalOSDatabase = db): Promise<void> {
    const existing = await database.knowledge_notes.get(id);
    if (!existing) return;
    await database.transaction("rw", database.knowledge_notes, database.audit_logs, async () => {
      await database.knowledge_notes.delete(id);
      await appendAudit(database, {
        action: "KNOWLEDGE_DELETE",
        entity_type: "KNOWLEDGE_NOTE",
        entity_id: id,
        detail: `Xóa ghi chú tri thức: ${existing.title}`,
      });
    });
  },
};

export const ModuleEntryRepository = {
  async create(rawInput: unknown, database: PersonalOSDatabase = db): Promise<ModuleEntry> {
    const parsed = moduleEntryCreateSchema.parse(rawInput);
    const nowIso = new Date().toISOString();
    const entry: ModuleEntry = {
      id: createUuid(),
      module: parsed.module,
      project_id: parsed.project_id ?? null,
      entry_type: sanitizePlainText(parsed.entry_type),
      title: sanitizePlainText(parsed.title),
      detail: parsed.detail ? sanitizePlainText(parsed.detail) : null,
      entry_date: parsed.entry_date,
      metric_value: parsed.metric_value ?? null,
      metric_unit: parsed.metric_unit ? sanitizePlainText(parsed.metric_unit) : null,
      status: parsed.status,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: parsed.is_demo,
    };
    await database.transaction("rw", database.module_entries, database.audit_logs, async () => {
      await database.module_entries.add(entry);
      await appendAudit(database, {
        action: "MODULE_ENTRY_CREATE",
        entity_type: entry.module,
        entity_id: entry.id,
        new_value: { entry_type: entry.entry_type, title: entry.title, metric_value: entry.metric_value },
        detail: `[${entry.module}] Thêm mục "${entry.title}".`,
      });
    });
    return entry;
  },

  async update(
    id: string,
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<ModuleEntry> {
    const existing = await database.module_entries.get(id);
    if (!existing) throw new Error("Không tìm thấy bản ghi.");
    const parsed = moduleEntryCreateSchema.parse({
      module: existing.module,
      project_id: existing.project_id ?? null,
      ...(rawInput as Record<string, unknown>),
    });
    const updated: ModuleEntry = {
      ...existing,
      project_id: parsed.project_id ?? null,
      entry_type: sanitizePlainText(parsed.entry_type),
      title: sanitizePlainText(parsed.title),
      detail: parsed.detail ? sanitizePlainText(parsed.detail) : null,
      entry_date: parsed.entry_date,
      metric_value: parsed.metric_value ?? null,
      metric_unit: parsed.metric_unit ? sanitizePlainText(parsed.metric_unit) : null,
      status: parsed.status,
      updated_at: new Date().toISOString(),
    };
    await database.transaction("rw", database.module_entries, database.audit_logs, async () => {
      await database.module_entries.put(updated);
      await appendAudit(database, {
        action: "MODULE_ENTRY_UPDATE",
        entity_type: existing.module,
        entity_id: id,
        previous_value: { title: existing.title, metric_value: existing.metric_value, status: existing.status },
        new_value: { title: updated.title, metric_value: updated.metric_value, status: updated.status },
        detail: `[${existing.module}] Cập nhật mục "${updated.title}".`,
      });
    });
    return updated;
  },

  async updateStatus(
    id: string,
    status: ModuleEntry["status"],
    database: PersonalOSDatabase = db,
  ): Promise<ModuleEntry> {
    const existing = await database.module_entries.get(id);
    if (!existing) throw new Error("Không tìm thấy bản ghi.");
    const updated: ModuleEntry = {
      ...existing,
      status,
      updated_at: new Date().toISOString(),
    };
    await database.transaction("rw", database.module_entries, database.audit_logs, async () => {
      await database.module_entries.put(updated);
      await appendAudit(database, {
        action: "MODULE_ENTRY_UPDATE",
        entity_type: existing.module,
        entity_id: id,
        previous_value: { status: existing.status },
        new_value: { status },
        detail: `[${existing.module}] "${existing.title}" → ${status}.`,
      });
    });
    return updated;
  },

  async remove(id: string, database: PersonalOSDatabase = db): Promise<void> {
    const existing = await database.module_entries.get(id);
    if (!existing) return;
    await database.transaction("rw", database.module_entries, database.audit_logs, async () => {
      await database.module_entries.delete(id);
      await appendAudit(database, {
        action: "MODULE_ENTRY_DELETE",
        entity_type: existing.module,
        entity_id: id,
        detail: `[${existing.module}] Xóa mục "${existing.title}".`,
      });
    });
  },
};

export const ProjectRepository = {
  async create(
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<ProjectSpace> {
    const parsed = projectSpaceCreateSchema.parse(rawInput);
    const code = parsed.code.trim().toUpperCase();
    const existingAll = await database.project_spaces.toArray();
    if (existingAll.some((p) => p.code.toUpperCase() === code && p.status !== "ARCHIVED")) {
      throw new Error(`Mã dự án "${code}" đã tồn tại trong không gian dự án đang hoạt động.`);
    }
    const nowIso = new Date().toISOString();
    const project: ProjectSpace = {
      id: createUuid(),
      code,
      name: sanitizePlainText(parsed.name),
      description: parsed.description ? sanitizePlainText(parsed.description) : null,
      color: parsed.color,
      status: parsed.status,
      target_date: parsed.target_date ?? null,
      created_at: nowIso,
      updated_at: nowIso,
      is_demo: parsed.is_demo,
    };
    await database.transaction("rw", database.project_spaces, database.audit_logs, async () => {
      await database.project_spaces.add(project);
      await appendAudit(database, {
        action: "PROJECT_CREATE",
        entity_type: "PROJECT",
        entity_id: project.id,
        new_value: { code: project.code, name: project.name },
        detail: `Tạo không gian dự án ${project.code} — ${project.name}.`,
      });
    });
    return project;
  },

  async update(
    id: string,
    rawInput: unknown,
    database: PersonalOSDatabase = db,
  ): Promise<ProjectSpace> {
    const existing = await database.project_spaces.get(id);
    if (!existing) throw new Error("Không tìm thấy dự án.");
    const parsed = projectSpaceCreateSchema.parse({
      code: existing.code,
      name: existing.name,
      color: existing.color,
      status: existing.status,
      ...(rawInput as Record<string, unknown>),
    });
    const code = parsed.code.trim().toUpperCase();
    const all = await database.project_spaces.toArray();
    if (all.some((p) => p.id !== id && p.code.toUpperCase() === code && p.status !== "ARCHIVED")) {
      throw new Error(`Mã dự án "${code}" đã thuộc về dự án khác.`);
    }
    const updated: ProjectSpace = {
      ...existing,
      code,
      name: sanitizePlainText(parsed.name),
      description: parsed.description ? sanitizePlainText(parsed.description) : null,
      color: parsed.color,
      status: parsed.status,
      target_date: parsed.target_date ?? null,
      updated_at: new Date().toISOString(),
    };
    await database.transaction("rw", database.project_spaces, database.audit_logs, async () => {
      await database.project_spaces.put(updated);
      await appendAudit(database, {
        action: "PROJECT_UPDATE",
        entity_type: "PROJECT",
        entity_id: id,
        previous_value: { code: existing.code, name: existing.name, status: existing.status },
        new_value: { code: updated.code, name: updated.name, status: updated.status },
        detail: `Cập nhật dự án ${updated.code} — ${updated.name}.`,
      });
    });
    return updated;
  },
};

export const SyncRepository = {
  async getSnapshot(database: PersonalOSDatabase = db): Promise<LocalSnapshot> {
    const tableNames: SyncEntityTable[] = [
      "user_profiles",
      "project_spaces",
      "tasks",
      "task_dependencies",
      "daily_focus",
      "inbox_items",
      "accounts",
      "categories",
      "transactions",
      "budgets",
      "debts",
      "goals",
      "approvals",
      "weekly_reviews",
      "agents",
      "sources",
      "knowledge_notes",
      "module_entries",
    ];
    const entries = await Promise.all(
      tableNames.map(async (name) => [name, await database.table(name).toArray()] as const),
    );
    return Object.fromEntries(entries) as unknown as LocalSnapshot;
  },

  /**
   * FR-011 / AC-023: Export structured JSON with schema version, protocol version, timestamp, and operational summary.
   */
  async exportPayload(
    direction: SyncDirection = "SYNC_FULL",
    database: PersonalOSDatabase = db,
  ): Promise<SyncExportPayload> {
    const snapshot = await this.getSnapshot(database);
    const profile = snapshot.user_profiles[0];
    const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
    const todayKey = getDateKeyInTimezone(new Date(), timezone);

    const deadlines = snapshot.tasks
      .filter((t) => t.archived_at === null && t.due_at && t.status !== "DONE" && t.status !== "CANCELLED")
      .map((t) => ({
        task_id: t.id,
        display_id: t.display_id,
        title: t.title,
        due_at: t.due_at!,
        status: t.status,
      }));

    const pendingApprovals = snapshot.approvals
      .filter((a) => a.status === "PENDING")
      .map((a) => ({
        id: a.id,
        request_code: a.request_code,
        requested_action: a.requested_action,
        risk_level: a.risk_level,
      }));

    const evidenceItems = snapshot.tasks
      .filter((t) => t.evidence && t.evidence.trim().length > 0)
      .map((t) => ({
        task_id: t.id,
        display_id: t.display_id,
        evidence: t.evidence!,
      }));

    const risks: string[] = [];
    const overdueCount = snapshot.tasks.filter((t) => isTaskOverdue(t, todayKey, timezone)).length;
    if (overdueCount > 0) {
      risks.push(`Có ${overdueCount} công việc quá hạn chưa hoàn thành.`);
    }
    if (pendingApprovals.length > 0) {
      risks.push(`Có ${pendingApprovals.length} yêu cầu phê duyệt đang chờ xử lý.`);
    }
    const unreconciledCount = snapshot.accounts.filter(
      (a) => a.archived_at === null && a.reconciliation_status !== "RECONCILED",
    ).length;
    if (unreconciledCount > 0) {
      risks.push(`Có ${unreconciledCount} tài khoản tài chính chưa đối soát nguồn ngoài.`);
    }

    const payload: SyncExportPayload = {
      schema_version: SCHEMA_VERSION,
      protocol_version: PROTOCOL_VERSION,
      sync_direction: direction,
      exported_at: new Date().toISOString(),
      source_system: "Personal OS v4.3 (Local-First SaaS Core)",
      verification_status: "USER_REPORTED",
      data:
        direction === "SYNC_OUT"
          ? {
              project_spaces: snapshot.project_spaces,
              tasks: snapshot.tasks,
              task_dependencies: snapshot.task_dependencies,
              daily_focus: snapshot.daily_focus,
              inbox_items: snapshot.inbox_items,
              approvals: snapshot.approvals,
              agents: snapshot.agents,
              weekly_reviews: snapshot.weekly_reviews,
            }
          : {
              ...snapshot,
            },
      summary: {
        deadlines,
        pending_approvals: pendingApprovals,
        evidence_items: evidenceItems,
        risks,
      },
    };

    await appendAudit(database, {
      action: `DATA_EXPORT_${direction}`,
      entity_type: "SYNC",
      entity_id: payload.exported_at,
      new_value: {
        direction,
        tasks: payload.data.tasks.length,
        approvals: payload.data.approvals.length,
      },
      detail: `Xuất gói dữ liệu ${direction} (schema v${SCHEMA_VERSION}, protocol v${PROTOCOL_VERSION}).`,
    });

    return payload;
  },

  async previewImport(
    rawJson: string,
    database: PersonalOSDatabase = db,
  ): Promise<SyncImportPreview> {
    const snapshot = await this.getSnapshot(database);
    return buildSyncImportPreview(rawJson, snapshot);
  },

  /**
   * FR-011 / BR-010 / BR-011 / BR-023 / AC-024–AC-027:
   * Apply a validated preview atomically. Never overwrites conflicting records unless explicitly resolved as OVERWRITE_WITH_IMPORT.
   */
  async applyImport(
    preview: SyncImportPreview,
    conflictResolutions: Record<string, ConflictResolution> = {},
    database: PersonalOSDatabase = db,
  ): Promise<{ created: number; updated: number; skipped: number }> {
    if (!preview.valid || !preview.payload) {
      throw new Error("Không thể áp dụng gói nhập không hợp lệ.");
    }

    // Check if any conflict is unresolved
    for (const item of preview.items) {
      if (item.decision === "CONFLICT") {
        const key = `${item.table}:${item.id}`;
        if (!conflictResolutions[key]) {
          throw new Error(
            `Còn xung đột chưa được xác nhận: ${item.label}. Vui lòng chọn giữ bản cục bộ hoặc ghi đè (BR-011 / AC-027).`,
          );
        }
      }
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;

    await database.transaction("rw", database.tables, async () => {
      for (const item of preview.items) {
        if (item.decision === "DUPLICATE_IDENTICAL") {
          skipped += 1;
          continue;
        }
        const targetTable = database.table(item.table);
        if (item.decision === "CREATE") {
          await targetTable.put(item.incomingRecord);
          created += 1;
          continue;
        }
        if (item.decision === "CONFLICT") {
          const key = `${item.table}:${item.id}`;
          const choice = conflictResolutions[key];
          if (choice === "OVERWRITE_WITH_IMPORT") {
            if (
              item.table === "tasks" &&
              item.existingRecord &&
              String(item.existingRecord.id) !== item.id
            ) {
              await targetTable.delete(String(item.existingRecord.id));
            }
            await targetTable.put(item.incomingRecord);
            updated += 1;
          } else {
            skipped += 1;
          }
        }
      }

      await appendAudit(database, {
        action: "DATA_IMPORT_APPLY",
        entity_type: "SYNC",
        entity_id: preview.exportedAt ?? new Date().toISOString(),
        new_value: { created, updated, skipped, source: preview.sourceSystem },
        detail: `Nhập dữ liệu thành công: +${created} mới, ~${updated} cập nhật, ${skipped} bỏ qua.`,
      });
    });

    return { created, updated, skipped };
  },
};

export const AiBridgeRepository = {
  /**
   * BL-009 / BR-020: Atomically applies ONLY user-approved proposals parsed from external AI output
   * (ChatGPT, Claude, Gemini, Codex, Cursor, DOT) and writes an AuditLog entry.
   */
  async applyApprovedProposals(
    proposals: AiParsedProposal[],
    options: { sourceTool: AiSourceTool },
    database: PersonalOSDatabase = db,
  ): Promise<{ tasksCreated: number; inboxCreated: number; approvalsCreated: number }> {
    if (proposals.length === 0) {
      throw new Error("Chưa có đề xuất nào được chọn để áp dụng.");
    }

    const inboxSourceType: InboxItem["source_type"] =
      options.sourceTool === "ChatGPT"
        ? "CHATGPT_HANDOFF"
        : options.sourceTool === "DOT"
          ? "DOT_HANDOFF"
          : options.sourceTool === "Codex"
            ? "CODEX_HANDOFF"
            : "EXTERNAL_REF";

    let tasksCreated = 0;
    let inboxCreated = 0;
    let approvalsCreated = 0;

    await database.transaction(
      "rw",
      [
        database.tasks,
        database.inbox_items,
        database.approvals,
        database.user_profiles,
        database.audit_logs,
      ],
      async () => {
        const profile =
          (await database.user_profiles.get(DEFAULT_OWNER_ID)) ??
          (await database.user_profiles.toCollection().first());
        const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
        const todayKey = getDateKeyInTimezone(new Date(), timezone);
        const nowIso = new Date().toISOString();

        const existingTasks = await database.tasks.toArray();
        const usedTaskIds = new Set(existingTasks.map((t) => t.display_id));

        const existingApprovals = await database.approvals.toArray();
        const usedApprovalCodes = new Set(existingApprovals.map((a) => a.request_code));
        const compactDate = todayKey.replace(/-/g, "");
        let aprSeq = 1;

        for (const prop of proposals) {
          if (prop.kind === "TASK") {
            const displayId = generateDisplayId(prop.module, usedTaskIds, todayKey);
            usedTaskIds.add(displayId);

            const parsed = taskCreateSchema.parse({
              display_id: displayId,
              title: prop.title,
              description: prop.detail,
              module: prop.module,
              priority: prop.priority,
              importance: prop.importance,
              urgency: prop.urgency,
              due_at: prop.due_at,
              next_action: prop.next_action,
              source_reference: prop.source_reference ?? `${options.sourceTool} Import`,
              is_demo: false,
            });

            const task: Task = {
              id: createUuid(),
              display_id: displayId,
              title: sanitizePlainText(parsed.title),
              description: parsed.description ? sanitizePlainText(parsed.description) : null,
              module: parsed.module,
              scope: parsed.scope,
              status: parsed.status,
              priority: parsed.priority,
              importance: parsed.importance,
              urgency: parsed.urgency,
              owner_id: parsed.owner_id,
              assigned_agent_id: null,
              due_at: parsed.due_at ?? null,
              estimated_minutes: null,
              next_action: parsed.next_action ? sanitizePlainText(parsed.next_action) : null,
              completion_criteria: null,
              evidence: null,
              source_id: null,
              source_reference: parsed.source_reference
                ? sanitizePlainText(parsed.source_reference)
                : null,
              verification_status: "USER_REPORTED",
              requires_approval: false,
              approval_id: null,
              created_at: nowIso,
              updated_at: nowIso,
              completed_at: null,
              archived_at: null,
              revision: 1,
              is_demo: false,
            };

            await database.tasks.add(task);
            tasksCreated += 1;
          } else if (prop.kind === "INBOX") {
            const parsed = inboxCreateSchema.parse({
              title: prop.title,
              content: prop.detail,
              source_type: inboxSourceType,
              source_reference: prop.source_reference ?? `${options.sourceTool} Import`,
              is_demo: false,
            });

            const item: InboxItem = {
              id: createUuid(),
              title: sanitizePlainText(parsed.title),
              content: parsed.content ? sanitizePlainText(parsed.content) : null,
              source_type: parsed.source_type,
              source_reference: parsed.source_reference
                ? sanitizePlainText(parsed.source_reference)
                : null,
              status: "UNPROCESSED",
              linked_task_id: null,
              clarification_note: null,
              received_at: nowIso,
              processed_at: null,
              is_demo: false,
            };

            await database.inbox_items.add(item);
            inboxCreated += 1;
          } else if (prop.kind === "APPROVAL") {
            let code = `APR-${compactDate}-${String(aprSeq).padStart(3, "0")}`;
            while (usedApprovalCodes.has(code)) {
              aprSeq += 1;
              code = `APR-${compactDate}-${String(aprSeq).padStart(3, "0")}`;
            }
            usedApprovalCodes.add(code);

            const parsed = approvalCreateSchema.parse({
              requested_action: prop.title,
              category: prop.approval_category,
              target_entity: "AI_PROPOSAL",
              target_id: null,
              requester: options.sourceTool,
              risk_level: prop.risk_level,
              scope: prop.scope ?? prop.detail ?? "Đề xuất từ AI chờ chủ sở hữu phê duyệt",
              is_demo: false,
            });

            const approval: Approval = {
              id: createUuid(),
              request_code: code,
              requested_action: sanitizePlainText(parsed.requested_action),
              category: parsed.category,
              target_entity: sanitizePlainText(parsed.target_entity),
              target_id: parsed.target_id ?? null,
              requester: sanitizePlainText(parsed.requester),
              risk_level: parsed.risk_level,
              scope: sanitizePlainText(parsed.scope),
              status: "PENDING",
              decision_maker: null,
              decision_reason: null,
              created_at: nowIso,
              decided_at: null,
              is_demo: false,
            };

            await database.approvals.add(approval);
            approvalsCreated += 1;
          }
        }

        await appendAudit(database, {
          action: "AI_OUTPUT_IMPORT",
          entity_type: "AI_BRIDGE",
          entity_id: options.sourceTool,
          new_value: {
            sourceTool: options.sourceTool,
            tasksCreated,
            inboxCreated,
            approvalsCreated,
          },
          detail: `Duyệt & áp dụng đề xuất từ ${options.sourceTool}: +${tasksCreated} Task, +${inboxCreated} Inbox, +${approvalsCreated} Approval.`,
        });
      },
    );

    return { tasksCreated, inboxCreated, approvalsCreated };
  },
};
