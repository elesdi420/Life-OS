import { describe, expect, it } from "vitest";
import {
  assertUniqueDisplayId,
  calculateTaskMetrics,
  countTasksCompletedInRange,
  deriveQuadrant,
  generateDisplayId,
  isTaskOverdue,
  quadrantToImportanceUrgency,
  suggestDailyFocusTasks,
  validateTaskTransitionToDone,
} from "@/domain/rules/taskRules";
import type { Approval, Task } from "@/domain/entities/types";

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: "uuid-1",
    display_id: "CMD-20261216-001",
    title: "Công việc kiểm thử",
    description: null,
    module: "COMMAND",
    scope: "PERSONAL",
    status: "NEW",
    priority: "P2",
    importance: "HIGH",
    urgency: "HIGH",
    owner_id: "owner-ha",
    assigned_agent_id: null,
    due_at: null,
    estimated_minutes: 30,
    next_action: null,
    completion_criteria: null,
    evidence: null,
    source_id: null,
    source_reference: null,
    verification_status: "USER_REPORTED",
    requires_approval: false,
    approval_id: null,
    created_at: "2026-12-16T02:00:00.000Z",
    updated_at: "2026-12-16T02:00:00.000Z",
    completed_at: null,
    archived_at: null,
    revision: 1,
    is_demo: false,
    ...overrides,
  };
}

describe("Task Domain Rules (BR-001..BR-024)", () => {
  it("BR-013 / AC-006: derives Eisenhower quadrants deterministically from importance & urgency", () => {
    expect(deriveQuadrant("HIGH", "HIGH")).toBe("Q1");
    expect(deriveQuadrant("HIGH", "LOW")).toBe("Q2");
    expect(deriveQuadrant("LOW", "HIGH")).toBe("Q3");
    expect(deriveQuadrant("LOW", "LOW")).toBe("Q4");

    expect(quadrantToImportanceUrgency("Q1")).toEqual({ importance: "HIGH", urgency: "HIGH" });
    expect(quadrantToImportanceUrgency("Q2")).toEqual({ importance: "HIGH", urgency: "LOW" });
    expect(quadrantToImportanceUrgency("Q3")).toEqual({ importance: "LOW", urgency: "HIGH" });
    expect(quadrantToImportanceUrgency("Q4")).toEqual({ importance: "LOW", urgency: "LOW" });
  });

  it("BR-002 / AC-003: generates sequential MODULE-YYYYMMDD-NNN display IDs and rejects duplicates", () => {
    const id1 = generateDisplayId("FINANCE", [], "2026-12-16");
    expect(id1).toBe("FIN-20261216-001");

    const id2 = generateDisplayId("FINANCE", [id1], "2026-12-16");
    expect(id2).toBe("FIN-20261216-002");

    // Case-insensitive existing display IDs are normalized (never collides with lowercase IDs)
    const id3 = generateDisplayId("FINANCE", ["fin-20261216-001", "Fin-20261216-002"], "2026-12-16");
    expect(id3).toBe("FIN-20261216-003");

    expect(() =>
      assertUniqueDisplayId("fin-20261216-001", [
        { id: "t1", display_id: "FIN-20261216-001" },
      ]),
    ).toThrow(/BR-002/);
  });

  it("BR-003 / AC-005: blocks DONE transition when completion_criteria or evidence is missing", () => {
    const missingBoth = makeTask();
    const res1 = validateTaskTransitionToDone(missingBoth, []);
    expect(res1.valid).toBe(false);
    expect(res1.reasons.length).toBe(2);

    const missingEvidence = makeTask({ completion_criteria: "Đạt checklist" });
    const res2 = validateTaskTransitionToDone(missingEvidence, []);
    expect(res2.valid).toBe(false);
    expect(res2.reasons[0]).toMatch(/BR-003/);

    const complete = makeTask({
      completion_criteria: "Đạt checklist",
      evidence: "Ảnh chụp kết quả",
    });
    expect(validateTaskTransitionToDone(complete, []).valid).toBe(true);
  });

  it("BR-004 / BR-024 / AC-021: blocks DONE transition when approval is required and not APPROVED or out of scope", () => {
    const task = makeTask({
      id: "task-goldcar",
      status: "APPROVAL_REQUIRED",
      requires_approval: true,
      approval_id: "apr-1",
      completion_criteria: "QA pass",
      evidence: "Log pass",
    });

    const pendingApproval: Approval = {
      id: "apr-1",
      request_code: "APR-20261216-001",
      requested_action: "Phát hành Goldcar12",
      category: "PRODUCTION_DEPLOYMENT",
      target_entity: "TASK",
      target_id: "task-goldcar",
      requester: "Codex",
      risk_level: "HIGH",
      scope: "Chỉ bản phát hành này",
      status: "PENDING",
      decision_maker: null,
      decision_reason: null,
      created_at: "2026-12-16T02:00:00.000Z",
      decided_at: null,
      is_demo: false,
    };

    expect(validateTaskTransitionToDone(task, [pendingApproval]).valid).toBe(false);

    // Wrong target task should fail (BR-024)
    const wrongTargetApproval: Approval = {
      ...pendingApproval,
      status: "APPROVED",
      target_id: "some-other-task",
    };
    expect(validateTaskTransitionToDone(task, [wrongTargetApproval]).valid).toBe(false);

    // Untargeted (null target_id) or wrong-entity approval must also fail (BR-024)
    const untargetedApproval: Approval = {
      ...pendingApproval,
      status: "APPROVED",
      target_id: null,
    };
    expect(validateTaskTransitionToDone(task, [untargetedApproval]).valid).toBe(false);

    const wrongEntityApproval: Approval = {
      ...pendingApproval,
      status: "APPROVED",
      target_entity: "FINANCE_PLAN",
    };
    expect(validateTaskTransitionToDone(task, [wrongEntityApproval]).valid).toBe(false);

    // Valid APPROVED approval matching target succeeds
    const validApproval: Approval = {
      ...pendingApproval,
      status: "APPROVED",
      decision_maker: "Hà",
      decision_reason: "Đã kiểm tra đầy đủ",
      decided_at: "2026-12-16T03:00:00.000Z",
    };
    expect(validateTaskTransitionToDone(task, [validApproval]).valid).toBe(true);
  });

  it("BR-012 / BR-021: excludes DONE, CANCELLED, archived, and unset deadlines from overdue & active counts", () => {
    const today = "2026-12-16";
    const openOverdue = makeTask({ id: "1", due_at: "2026-12-15", status: "IN_PROGRESS" });
    const doneOld = makeTask({ id: "2", due_at: "2026-12-10", status: "DONE" });
    const cancelledOld = makeTask({ id: "3", due_at: "2026-12-10", status: "CANCELLED" });
    const archivedOld = makeTask({
      id: "4",
      due_at: "2026-12-10",
      status: "NEW",
      archived_at: "2026-12-16T01:00:00.000Z",
    });
    const noDeadline = makeTask({ id: "5", due_at: null, status: "NEW" });

    expect(isTaskOverdue(openOverdue, today)).toBe(true);
    expect(isTaskOverdue(doneOld, today)).toBe(false);
    expect(isTaskOverdue(cancelledOld, today)).toBe(false);
    expect(isTaskOverdue(archivedOld, today)).toBe(false);
    expect(isTaskOverdue(noDeadline, today)).toBe(false);

    const metrics = calculateTaskMetrics(
      [openOverdue, doneOld, cancelledOld, archivedOld, noDeadline],
      today,
    );
    expect(metrics.activeCount).toBe(4); // archived excluded
    expect(metrics.openCount).toBe(2);
    expect(metrics.overdueCount).toBe(1);
    expect(metrics.doneCount).toBe(1);
    expect(metrics.quadrants.Q1.count).toBe(2); // matches open tasks in Q1 (AC-008)
  });

  it("FR-005 / BR-020: ranks daily focus suggestions transparently by deterministic rules", () => {
    const tOverdue = makeTask({ id: "1", due_at: "2026-12-15", priority: "P0", importance: "HIGH", urgency: "HIGH" });
    const tToday = makeTask({ id: "2", due_at: "2026-12-16", priority: "P1", importance: "HIGH", urgency: "LOW" });
    const tLow = makeTask({ id: "3", due_at: null, priority: "P3", importance: "LOW", urgency: "LOW" });

    const suggestions = suggestDailyFocusTasks([tLow, tToday, tOverdue], "2026-12-16");
    expect(suggestions.map((s) => s.task.id)).toEqual(["1", "2", "3"]);
    expect(suggestions[0]?.reasons).toContain("Quá hạn");
  });

  it("FR-008 / BR-019: countTasksCompletedInRange respects timezone boundaries and excludes archived/non-DONE tasks", () => {
    const insideUtcBoundary = makeTask({
      id: "in-1",
      status: "DONE",
      // 2026-12-14 00:30 in Asia/Ho_Chi_Minh (+07:00)
      completed_at: "2026-12-13T17:30:00.000Z",
    });
    const beforeRange = makeTask({
      id: "out-1",
      status: "DONE",
      // 2026-12-13 23:59 in Asia/Ho_Chi_Minh (+07:00)
      completed_at: "2026-12-13T16:59:59.000Z",
    });
    const archivedDone = makeTask({
      id: "arch-1",
      status: "DONE",
      completed_at: "2026-12-16T05:00:00.000Z",
      archived_at: "2026-12-16T06:00:00.000Z",
    });
    const reopenedTask = makeTask({
      id: "open-1",
      status: "IN_PROGRESS",
      completed_at: "2026-12-16T05:00:00.000Z",
    });

    const count = countTasksCompletedInRange(
      [insideUtcBoundary, beforeRange, archivedDone, reopenedTask],
      "2026-12-14",
      "2026-12-20",
      "Asia/Ho_Chi_Minh",
    );
    expect(count).toBe(1);
  });
});
