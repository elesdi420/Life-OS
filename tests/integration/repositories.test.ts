import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PersonalOSDatabase } from "@/lib/storage/db";
import {
  AgentRepository,
  AiBridgeRepository,
  ApprovalRepository,
  DailyFocusRepository,
  FinanceRepository,
  InboxRepository,
  KnowledgeRepository,
  ModuleEntryRepository,
  ProjectRepository,
  SyncRepository,
  TaskRepository,
  WeeklyReviewRepository,
  WorkspaceRepository,
} from "@/lib/repositories";
import { calculateFinanceSummary } from "@/domain/rules/financeRules";
import { deriveQuadrant } from "@/domain/rules/taskRules";

let testDb: PersonalOSDatabase;

beforeEach(async () => {
  testDb = new PersonalOSDatabase(`TestPersonalOS_${Math.random().toString(36).slice(2)}`);
  await WorkspaceRepository.ensureInitialized(testDb);
});

afterEach(async () => {
  await testDb.delete();
});

describe("Repository Integration Tests (Dexie + Business Rules)", () => {
  it("AC-001, AC-003, AC-005, AC-020, AC-021, AC-022: Task CRUD, duplicate ID rejection, DONE evidence & approval gates, audit logs", async () => {
    const task = await TaskRepository.create(
      {
        display_id: "GC12-20261216-001",
        title: "Phát hành Goldcar12",
        module: "GOLDCAR12",
        priority: "P1",
        importance: "HIGH",
        urgency: "HIGH",
        requires_approval: true,
      },
      testDb,
    );

    // Duplicate display_id rejected (AC-003)
    await expect(
      TaskRepository.create(
        {
          display_id: "GC12-20261216-001",
          title: "Trùng mã",
          module: "GOLDCAR12",
        },
        testDb,
      ),
    ).rejects.toThrow(/BR-002/);

    // Missing completion_criteria & evidence blocks DONE (AC-005)
    await expect(
      TaskRepository.updateStatus(task.id, "DONE", testDb),
    ).rejects.toThrow(/BR-003/);

    // Add criteria & evidence, still blocked because approval not approved (AC-021)
    await TaskRepository.update(
      task.id,
      { completion_criteria: "Pass QA", evidence: "Build green" },
      testDb,
    );
    await expect(
      TaskRepository.updateStatus(task.id, "DONE", testDb),
    ).rejects.toThrow(/BR-004/);

    // Create & approve scoped Approval (AC-020)
    const approval = await ApprovalRepository.create(
      {
        requested_action: "Phê duyệt phát hành Goldcar12",
        category: "PRODUCTION_DEPLOYMENT",
        target_entity: "TASK",
        target_id: task.id,
        requester: "Codex",
        risk_level: "HIGH",
        scope: "Chỉ phiên bản hiện tại",
      },
      testDb,
    );
    await ApprovalRepository.decide(
      approval.id,
      "APPROVED",
      "Đã kiểm thử đủ",
      "Hà",
      testDb,
    );

    // Now transition to DONE succeeds!
    const completed = await TaskRepository.updateStatus(task.id, "DONE", testDb);
    expect(completed.status).toBe("DONE");
    expect(completed.completed_at).not.toBeNull();

    // Archive (soft delete) works
    const archived = await TaskRepository.archive(task.id, testDb);
    expect(archived.archived_at).not.toBeNull();

    // Audit logs recorded (AC-022)
    const logs = await testDb.audit_logs.toArray();
    expect(logs.some((l) => l.action === "TASK_CREATE")).toBe(true);
    expect(logs.some((l) => l.result === "BLOCKED")).toBe(true);
    expect(logs.some((l) => l.action === "APPROVAL_APPROVED")).toBe(true);
    expect(logs.some((l) => l.action === "TASK_ARCHIVE")).toBe(true);
  });

  it("AC-007 & AC-009: Moving quadrant updates importance & urgency and persists", async () => {
    const task = await TaskRepository.create(
      {
        title: "Học an ninh mạng",
        module: "LEARNING",
        importance: "HIGH",
        urgency: "LOW",
      },
      testDb,
    );
    expect(deriveQuadrant(task.importance, task.urgency)).toBe("Q2");

    await TaskRepository.moveQuadrant(task.id, "Q3", testDb);
    const reloaded = await testDb.tasks.get(task.id);
    expect(reloaded?.importance).toBe("LOW");
    expect(reloaded?.urgency).toBe("HIGH");
    expect(deriveQuadrant(reloaded!.importance, reloaded!.urgency)).toBe("Q3");
  });

  it("AC-016 / BR-006: Daily Focus enforces strict max 3 tasks per day", async () => {
    const t1 = await TaskRepository.create({ title: "Việc 1", module: "COMMAND" }, testDb);
    const t2 = await TaskRepository.create({ title: "Việc 2", module: "COMMAND" }, testDb);
    const t3 = await TaskRepository.create({ title: "Việc 3", module: "COMMAND" }, testDb);
    const t4 = await TaskRepository.create({ title: "Việc 4", module: "COMMAND" }, testDb);

    await DailyFocusRepository.addFocusTask("2026-12-16", t1.id, true, testDb);
    await DailyFocusRepository.addFocusTask("2026-12-16", t2.id, true, testDb);
    await DailyFocusRepository.addFocusTask("2026-12-16", t3.id, true, testDb);

    await expect(
      DailyFocusRepository.addFocusTask("2026-12-16", t4.id, true, testDb),
    ).rejects.toThrow(/BR-006/);
  });

  it("FR-006: Universal Inbox detects duplicates before conversion and supports linking", async () => {
    const existingTask = await TaskRepository.create(
      {
        title: "Hủy gói đăng ký Canva",
        module: "LIFE",
        source_reference: "REF-CANVA-01",
      },
      testDb,
    );
    const inbox = await InboxRepository.create(
      {
        title: "Hủy gói đăng ký Canva",
        source_type: "NOTE",
        source_reference: "REF-CANVA-01",
      },
      testDb,
    );

    const dupes = await InboxRepository.findPotentialDuplicates(inbox, testDb);
    expect(dupes.length).toBe(1);
    expect(dupes[0]?.id).toBe(existingTask.id);

    await expect(
      InboxRepository.convertToTask(
        inbox.id,
        { module: "LIFE", priority: "P2", allowDuplicate: false },
        testDb,
      ),
    ).rejects.toThrow(/tương tự/);

    const linked = await InboxRepository.linkToTask(inbox.id, existingTask.id, testDb);
    expect(linked.status).toBe("LINKED");
    expect(linked.linked_task_id).toBe(existingTask.id);
  });

  it("AC-010..AC-015 & AC-017..AC-019: Finance persistence & Weekly Review partial entry without mutating budgets", async () => {
    const acc1 = await FinanceRepository.createAccount(
      {
        name: "VCB",
        account_type: "BANK",
        opening_balance: 5000000,
        reserved_amount: 1000000,
      },
      testDb,
    );
    const acc2 = await FinanceRepository.createAccount(
      {
        name: "Tiết kiệm",
        account_type: "SAVINGS",
        opening_balance: 0,
        reserved_amount: 0,
      },
      testDb,
    );

    await FinanceRepository.createTransaction(
      {
        account_id: acc1.id,
        transaction_type: "INCOME",
        amount: 15000000,
        status: "CONFIRMED",
        transaction_date: "2026-12-16",
        description: "Lương",
      },
      testDb,
    );
    await FinanceRepository.createTransaction(
      {
        account_id: acc1.id,
        transaction_type: "INCOME",
        amount: 3000000,
        status: "EXPECTED",
        transaction_date: "2026-12-16",
        description: "Thưởng dự kiến",
      },
      testDb,
    );
    await FinanceRepository.createTransaction(
      {
        account_id: acc1.id,
        destination_account_id: acc2.id,
        transaction_type: "TRANSFER",
        amount: 2000000,
        status: "CONFIRMED",
        transaction_date: "2026-12-16",
        description: "Chuyển tiết kiệm",
      },
      testDb,
    );

    const budget = await FinanceRepository.createBudget(
      {
        category_id: "cat-exp-food",
        period_start: "2026-12-01",
        period_end: "2026-12-31",
        allocated_amount: 4000000,
      },
      testDb,
    );

    const [accounts, transactions, budgets, categories, debts] = await Promise.all([
      testDb.accounts.toArray(),
      testDb.transactions.toArray(),
      testDb.budgets.toArray(),
      testDb.categories.toArray(),
      testDb.debts.toArray(),
    ]);
    const summary = calculateFinanceSummary({
      accounts,
      transactions,
      budgets,
      categories,
      debts,
    });
    expect(summary.totalConfirmedIncome).toBe(15000000);
    expect(summary.totalRecordedBalance).toBe(20000000); // 5M + 15M; expected 3M excluded; transfer keeps total equal

    // Partial Weekly Review entry (AC-017, AC-018, AC-019)
    const review = await WeeklyReviewRepository.saveReview(
      {
        week_start: "2026-12-14",
        week_end: "2026-12-20",
        achievements: "Ổn định dòng tiền",
        proposed_budget_adjustments: "Đề xuất tăng ngân sách ăn uống lên 4.500.000",
        next_week_priorities: ["Học bảo mật"],
      },
      testDb,
    );

    expect(review.calculated_income).toBe(15000000);
    expect(review.reported_income).toBeNull(); // Missing data not converted to 0 (BR-016)
    expect(review.gym_sessions).toBeNull();

    // Budget was NOT automatically modified (AC-019)
    const budgetAfter = await testDb.budgets.get(budget.id);
    expect(budgetAfter?.allocated_amount).toBe(4000000);
  });

  it("AC-023..AC-027: Export -> Restore -> Duplicate idempotency -> Conflict confirmation -> Invalid rejected", async () => {
    const task = await TaskRepository.create(
      {
        display_id: "CMD-20261216-777",
        title: "Bản gốc xuất dữ liệu",
        module: "COMMAND",
      },
      testDb,
    );

    const exported = await SyncRepository.exportPayload("SYNC_FULL", testDb);
    expect(exported.schema_version).toBe("4.0.0");
    expect(exported.exported_at).toBeTruthy();

    // Re-importing identical payload produces 0 duplicates (AC-026)
    const rawExport = JSON.stringify(exported);
    const dupPreview = await SyncRepository.previewImport(rawExport, testDb);
    expect(dupPreview.valid).toBe(true);
    expect(dupPreview.counts.create).toBe(0);
    expect(dupPreview.counts.conflict).toBe(0);
    const dupRes = await SyncRepository.applyImport(dupPreview, {}, testDb);
    expect(dupRes.created).toBe(0);
    expect(await testDb.tasks.count()).toBe(1);

    // Invalid import leaves existing records untouched (AC-025)
    const invalidPreview = await SyncRepository.previewImport("{bad", testDb);
    expect(invalidPreview.valid).toBe(false);
    expect(await testDb.tasks.count()).toBe(1);

    // Restore into a fresh DB (AC-024)
    const freshDb = new PersonalOSDatabase(`RestoreDB_${Math.random().toString(36).slice(2)}`);
    try {
      const restorePreview = await SyncRepository.previewImport(rawExport, freshDb);
      const restored = await SyncRepository.applyImport(restorePreview, {}, freshDb);
      expect(restored.created).toBeGreaterThan(0);
      expect((await freshDb.tasks.get(task.id))?.title).toBe("Bản gốc xuất dữ liệu");
    } finally {
      await freshDb.delete();
    }

    // Conflict requires explicit user decision (AC-027)
    await TaskRepository.update(task.id, { title: "Bản cục bộ đã sửa" }, testDb);
    const conflictPreview = await SyncRepository.previewImport(rawExport, testDb);
    expect(conflictPreview.counts.conflict).toBeGreaterThanOrEqual(1);
    await expect(
      SyncRepository.applyImport(conflictPreview, {}, testDb),
    ).rejects.toThrow(/xung đột/i);

    // Resolve conflicts keeping local
    const resolutions: Record<string, "KEEP_LOCAL"> = {};
    for (const item of conflictPreview.items.filter((i) => i.decision === "CONFLICT")) {
      resolutions[`${item.table}:${item.id}`] = "KEEP_LOCAL";
    }
    await SyncRepository.applyImport(conflictPreview, resolutions, testDb);
    expect((await testDb.tasks.get(task.id))?.title).toBe("Bản cục bộ đã sửa");
  });

  it("AC-032 & AC-033: Blocks fake CONNECTED agent status and cleanly removes DEMO data without touching real records", async () => {
    // BR-015 / AC-032
    await expect(
      AgentRepository.updateAgent("agent-chatgpt", { integration_status: "CONNECTED" }, testDb),
    ).rejects.toThrow(/BR-015/);

    // Load DEMO + create 1 real task, then clear ONLY DEMO records
    await WorkspaceRepository.initializeDemoWorkspace(testDb);
    const realTask = await TaskRepository.create(
      {
        title: "Công việc thật của người dùng",
        module: "CAREER",
        is_demo: false,
      },
      testDb,
    );

    expect(await testDb.tasks.count()).toBe(8); // 7 demo + 1 real
    const { removedCount } = await WorkspaceRepository.clearDemoDataOnly(testDb);
    expect(removedCount).toBeGreaterThan(0);

    const remainingTasks = await testDb.tasks.toArray();
    expect(remainingTasks.length).toBe(1);
    expect(remainingTasks[0]?.id).toBe(realTask.id);
  });

  it("Phase 3 Local Modules + Finance CRUD: Knowledge Base, Module Entries, Finance edit/category/goal progress persist and export", async () => {
    const note = await KnowledgeRepository.create(
      {
        title: "Zero Trust Notes",
        content: "Verify explicitly",
        module: "LEARNING",
        tags: ["cybersecurity"],
        pinned: true,
      },
      testDb,
    );
    await KnowledgeRepository.update(note.id, { pinned: false }, testDb);
    expect((await testDb.knowledge_notes.get(note.id))?.pinned).toBe(false);

    const entry = await ModuleEntryRepository.create(
      {
        module: "HEALTH",
        entry_type: "Tập Gym",
        title: "Buổi tập chiều",
        entry_date: "2026-12-16",
        metric_value: 1,
        metric_unit: "buổi",
      },
      testDb,
    );
    await ModuleEntryRepository.updateStatus(entry.id, "COMPLETED", testDb);
    expect((await testDb.module_entries.get(entry.id))?.status).toBe("COMPLETED");

    const cat = await FinanceRepository.createCategory(
      { name: "Sách kỹ thuật", kind: "EXPENSE" },
      testDb,
    );
    expect((await testDb.categories.get(cat.id))?.name).toBe("Sách kỹ thuật");

    const goal = await FinanceRepository.createGoal(
      { module: "FINANCE", title: "Quỹ khẩn cấp", target_value: 10000000, current_value: 2000000 },
      testDb,
    );
    const updatedGoal = await FinanceRepository.updateGoalProgress(goal.id, 10000000, testDb);
    expect(updatedGoal.status).toBe("COMPLETED");

    const exported = await SyncRepository.exportPayload("SYNC_FULL", testDb);
    expect(exported.data.knowledge_notes?.some((n) => n.id === note.id)).toBe(true);
    expect(exported.data.module_entries?.some((m) => m.id === entry.id)).toBe(true);
  });

  it("Audit Hardening: validates TaskRepository.update, logs dependency removal, blocks Inbox double-conversion, guards archived accounts, validates debt VND, and persists ModuleEntry.update", async () => {
    // 1. TaskRepository.update sanitization + Zod validation + Dependency is_demo & audit log
    const tParent = await TaskRepository.create(
      { title: "Nhiệm vụ gốc", module: "COMMAND", is_demo: true },
      testDb,
    );
    const tBlocker = await TaskRepository.create(
      { title: "Nhiệm vụ phụ thuộc", module: "COMMAND" },
      testDb,
    );

    const updatedTask = await TaskRepository.update(
      tParent.id,
      { next_action: "Kiểm tra\u0007 bước tiếp theo", estimated_minutes: 45 },
      testDb,
    );
    expect(updatedTask.next_action).toBe("Kiểm tra bước tiếp theo");
    expect(updatedTask.estimated_minutes).toBe(45);

    await expect(
      TaskRepository.update(tParent.id, { estimated_minutes: -15 }, testDb),
    ).rejects.toThrow();

    const dep = await TaskRepository.addDependency(tParent.id, tBlocker.id, "BLOCKS", testDb);
    expect(dep.is_demo).toBe(true);

    await TaskRepository.removeDependency(dep.id, testDb);
    expect(await testDb.task_dependencies.get(dep.id)).toBeUndefined();
    const allLogsAfterDep = await testDb.audit_logs.toArray();
    expect(allLogsAfterDep.some((l) => l.action === "TASK_DEPENDENCY_REMOVE" && l.entity_id === dep.id)).toBe(true);

    // 2. InboxRepository.convertToTask rejects double-conversion
    const inboxItem = await InboxRepository.create(
      { title: "Ý tưởng cần chuyển đổi", source_type: "IDEA" },
      testDb,
    );
    const convertedTask = await InboxRepository.convertToTask(
      inboxItem.id,
      { module: "PROJECTS", priority: "P1" },
      testDb,
    );
    expect(convertedTask.module).toBe("PROJECTS");
    await expect(
      InboxRepository.convertToTask(inboxItem.id, { module: "PROJECTS", priority: "P1" }, testDb),
    ).rejects.toThrow();

    // 3. FinanceRepository.updateTransaction archived-account guard + updateDebtStatus integer VND check
    const accActive = await FinanceRepository.createAccount(
      { name: "Ví chính", account_type: "BANK", opening_balance: 5000000 },
      testDb,
    );
    const accArchived = await FinanceRepository.createAccount(
      { name: "Ví cũ", account_type: "CASH", opening_balance: 2000000 },
      testDb,
    );
    const txOnOld = await FinanceRepository.createTransaction(
      {
        account_id: accArchived.id,
        transaction_type: "EXPENSE",
        amount: 100000,
        status: "CONFIRMED",
        transaction_date: "2026-12-16",
        description: "Chi tiêu ví cũ",
      },
      testDb,
    );
    const txOnActive = await FinanceRepository.createTransaction(
      {
        account_id: accActive.id,
        transaction_type: "EXPENSE",
        amount: 50000,
        status: "CONFIRMED",
        transaction_date: "2026-12-16",
        description: "Chi tiêu ví chính",
      },
      testDb,
    );
    await FinanceRepository.archiveAccount(accArchived.id, testDb);

    // Keeping unchanged archived account succeeds
    const editedOldTx = await FinanceRepository.updateTransaction(
      txOnOld.id,
      {
        account_id: accArchived.id,
        destination_account_id: null,
        transaction_type: "EXPENSE",
        amount: 150000,
        category_id: null,
        status: "CONFIRMED",
        verification_status: "USER_REPORTED",
        transaction_date: "2026-12-16",
        description: "Cập nhật giao dịch ví cũ",
      },
      testDb,
    );
    expect(editedOldTx.amount).toBe(150000);

    // Switching another transaction into an archived account fails
    await expect(
      FinanceRepository.updateTransaction(
        txOnActive.id,
        {
          account_id: accArchived.id,
          destination_account_id: null,
          transaction_type: "EXPENSE",
          amount: 50000,
          category_id: null,
          status: "CONFIRMED",
          verification_status: "USER_REPORTED",
          transaction_date: "2026-12-16",
          description: "Đổi sang ví đã lưu trữ",
        },
        testDb,
      ),
    ).rejects.toThrow();

    const debt = await FinanceRepository.createDebt(
      { creditor: "Ngân hàng A", outstanding_amount: 5000000, installment_amount: 1000000 },
      testDb,
    );
    await expect(FinanceRepository.updateDebtStatus(debt.id, "ACTIVE", -500, testDb)).rejects.toThrow();
    await expect(FinanceRepository.updateDebtStatus(debt.id, "ACTIVE", 12.5, testDb)).rejects.toThrow();
    const updatedDebt = await FinanceRepository.updateDebtStatus(debt.id, "ACTIVE", 4000000, testDb);
    expect(updatedDebt.outstanding_amount).toBe(4000000);

    // 4. ModuleEntryRepository.update persists edits + audit log
    const modEntry = await ModuleEntryRepository.create(
      {
        module: "CAREER",
        entry_type: "Khách hàng",
        title: "Liên hệ khách hàng B",
        entry_date: "2026-12-16",
        metric_value: 1,
        metric_unit: "lần",
      },
      testDb,
    );
    const updatedMod = await ModuleEntryRepository.update(
      modEntry.id,
      {
        module: "CAREER",
        entry_type: "Khách hàng",
        title: "Chốt demo khách hàng B",
        detail: "Đã gửi tài liệu bảo mật",
        entry_date: "2026-12-17",
        metric_value: 2,
        metric_unit: "buổi",
        status: "COMPLETED",
      },
      testDb,
    );
    expect(updatedMod.title).toBe("Chốt demo khách hàng B");
    expect(updatedMod.status).toBe("COMPLETED");
    const modLogs = await testDb.audit_logs.toArray();
    expect(modLogs.some((l) => l.action === "MODULE_ENTRY_UPDATE" && l.entity_id === modEntry.id)).toBe(true);
  });

  it("Stage 1 Commercial SaaS: Dynamic ProjectSpaces CRUD, Persona EN/USD Demo seeding & project_spaces sync", async () => {
    const profile = await WorkspaceRepository.initializeDemoWorkspace(testDb, {
      displayName: "Alex",
      locale: "en-US",
      currency: "USD",
      persona: "SOLO_FOUNDER",
      timezone: "UTC",
    });
    expect(profile.display_name).toBe("Alex");
    expect(profile.currency).toBe("USD");
    expect(profile.preferences.persona).toBe("SOLO_FOUNDER");
    expect(profile.preferences.enable_life_modules).toBe(false);
    expect((await testDb.project_spaces.count())).toBe(2);
    expect((await testDb.accounts.toArray())[0]?.currency).toBe("USD");

    const lifeResetProfile = await WorkspaceRepository.initializeEmptyWorkspace(testDb, {
      persona: "LIFE_RESET",
    });
    expect(lifeResetProfile.preferences.enable_life_modules).toBe(true);

    const proj = await ProjectRepository.create(
      { code: "saas1", name: "Revenue Engine", description: "Polar billing", color: "#007AFF" },
      testDb,
    );
    expect(proj.code).toBe("SAAS1");

    await expect(
      ProjectRepository.create({ code: "SAAS1", name: "Duplicate Code" }, testDb),
    ).rejects.toThrow(/SAAS1/);

    const updatedProj = await ProjectRepository.update(
      proj.id,
      { name: "Revenue Engine Pro", status: "ACTIVE" },
      testDb,
    );
    expect(updatedProj.name).toBe("Revenue Engine Pro");

    const projTask = await TaskRepository.create(
      { title: "Integrate Polar Webhook", module: "PROJECTS", project_id: proj.id },
      testDb,
    );
    expect(projTask.project_id).toBe(proj.id);

    const exported = await SyncRepository.exportPayload("SYNC_FULL", testDb);
    expect(exported.data.project_spaces?.some((p) => p.id === proj.id)).toBe(true);
  });

  it("P1 (BL-007 & BL-009): Atomic CSV statement batch import & human-approved AI proposal apply with Audit Logs", async () => {
    const usdAcc = await FinanceRepository.createAccount(
      {
        name: "Mercury Checking",
        account_type: "BANK",
        opening_balance: 100000,
        reserved_amount: 0,
        currency: "USD",
      },
      testDb,
    );

    const csvRes = await FinanceRepository.importTransactionsBatch(
      [
        {
          account_id: usdAcc.id,
          destination_account_id: null,
          transaction_type: "INCOME",
          amount: 42000,
          category_id: null,
          status: "CONFIRMED",
          verification_status: "VERIFIED",
          transaction_date: "2026-12-18",
          description: "Polar Payout",
          source_reference: "POLAR-1",
          is_demo: false,
        },
        {
          account_id: usdAcc.id,
          destination_account_id: null,
          transaction_type: "EXPENSE",
          amount: 2500,
          category_id: null,
          status: "CONFIRMED",
          verification_status: "VERIFIED",
          transaction_date: "2026-12-19",
          description: "Vercel Hosting",
          source_reference: "VCL-1",
          is_demo: false,
        },
      ],
      { accountId: usdAcc.id, fileName: "mercury-dec.csv" },
      testDb,
    );

    expect(csvRes.importedCount).toBe(2);
    expect(csvRes.currency).toBe("USD");
    const txsAfter = await testDb.transactions.toArray();
    expect(txsAfter).toHaveLength(2);

    const aiRes = await AiBridgeRepository.applyApprovedProposals(
      [
        {
          id: "p1",
          kind: "TASK",
          title: "Launch Polar checkout",
          detail: "End-to-end billing",
          module: "PROJECTS",
          priority: "P0",
          importance: "HIGH",
          urgency: "HIGH",
          due_at: "2026-12-25",
          next_action: "Verify webhook secret",
          risk_level: "MEDIUM",
          approval_category: "OTHER_HIGH_IMPACT",
          scope: null,
          source_reference: "Claude Import",
          duplicateOf: null,
        },
        {
          id: "p2",
          kind: "INBOX",
          title: "Explore Raycast plugin",
          detail: "Quick capture idea",
          module: "COMMAND",
          priority: "P2",
          importance: "HIGH",
          urgency: "LOW",
          due_at: null,
          next_action: null,
          risk_level: "LOW",
          approval_category: "OTHER_HIGH_IMPACT",
          scope: null,
          source_reference: "Claude Import",
          duplicateOf: null,
        },
        {
          id: "p3",
          kind: "APPROVAL",
          title: "Cut over production DNS",
          detail: "DNS only",
          module: "AI_OPS",
          priority: "P1",
          importance: "HIGH",
          urgency: "HIGH",
          due_at: null,
          next_action: null,
          risk_level: "HIGH",
          approval_category: "PRODUCTION_DEPLOYMENT",
          scope: "DNS record switch only",
          source_reference: "Claude Import",
          duplicateOf: null,
        },
      ],
      { sourceTool: "Claude" },
      testDb,
    );

    expect(aiRes).toEqual({ tasksCreated: 1, inboxCreated: 1, approvalsCreated: 1 });
    expect((await testDb.tasks.toArray()).some((t) => t.title === "Launch Polar checkout")).toBe(true);
    expect((await testDb.inbox_items.toArray()).some((i) => i.title === "Explore Raycast plugin")).toBe(true);
    expect((await testDb.approvals.toArray()).some((a) => a.requested_action === "Cut over production DNS")).toBe(true);

    const logs = await testDb.audit_logs.toArray();
    expect(logs.some((l) => l.action === "FINANCE_CSV_IMPORT")).toBe(true);
    expect(logs.some((l) => l.action === "AI_OUTPUT_IMPORT")).toBe(true);
  });
});
