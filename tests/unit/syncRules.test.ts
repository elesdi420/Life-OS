import { describe, expect, it } from "vitest";
import {
  buildSyncImportPreview,
  type LocalSnapshot,
} from "@/domain/rules/syncRules";
import type { Task } from "@/domain/entities/types";

const emptySnapshot: LocalSnapshot = {
  user_profiles: [],
  tasks: [],
  task_dependencies: [],
  daily_focus: [],
  inbox_items: [],
  accounts: [],
  categories: [],
  transactions: [],
  budgets: [],
  debts: [],
  goals: [],
  approvals: [],
  weekly_reviews: [],
  agents: [],
  sources: [],
  knowledge_notes: [],
  module_entries: [],
  project_spaces: [],
};

const sampleTask: Task = {
  id: "task-uuid-1",
  display_id: "CMD-20261216-001",
  title: "Nhiệm vụ gốc",
  description: null,
  module: "COMMAND",
  scope: "PERSONAL",
  status: "NEW",
  priority: "P1",
  importance: "HIGH",
  urgency: "HIGH",
  owner_id: "owner-ha",
  assigned_agent_id: null,
  due_at: "2026-12-20",
  estimated_minutes: 30,
  next_action: null,
  completion_criteria: null,
  evidence: null,
  source_id: null,
  source_reference: null,
  verification_status: "USER_REPORTED",
  requires_approval: false,
  approval_id: null,
  created_at: "2026-12-16T01:00:00.000Z",
  updated_at: "2026-12-16T02:00:00.000Z",
  completed_at: null,
  archived_at: null,
  revision: 1,
  is_demo: false,
};

describe("Sync Preview & Validation Rules (BR-010, BR-011, BR-023, AC-025..AC-027)", () => {
  it("AC-025: rejects malformed JSON and invalid schemas cleanly", () => {
    const badJson = buildSyncImportPreview("{not valid json", emptySnapshot);
    expect(badJson.valid).toBe(false);
    expect(badJson.errors.length).toBeGreaterThan(0);

    const badSchema = buildSyncImportPreview(
      JSON.stringify({ wrong: true }),
      emptySnapshot,
    );
    expect(badSchema.valid).toBe(false);
  });

  it("BR-023 / AC-026: identifies exact duplicates as DUPLICATE_IDENTICAL so re-import does not duplicate", () => {
    const payload = JSON.stringify({
      schema_version: "4.0.0",
      protocol_version: "3.0",
      exported_at: "2026-12-16T03:00:00.000Z",
      source_system: "Personal OS v4.0",
      data: { tasks: [sampleTask], approvals: [] },
    });

    const preview = buildSyncImportPreview(payload, {
      ...emptySnapshot,
      tasks: [sampleTask],
    });
    expect(preview.valid).toBe(true);
    expect(preview.counts.duplicateIdentical).toBe(1);
    expect(preview.counts.create).toBe(0);
    expect(preview.counts.conflict).toBe(0);
  });

  it("BR-011 / AC-027: flags modified existing records and display_id collisions as CONFLICT", () => {
    const modifiedTask = {
      ...sampleTask,
      title: "Tiêu đề đã sửa từ gói nhập",
      updated_at: "2026-12-16T01:30:00.000Z", // older than local
    };
    const collidingDisplayIdTask = {
      ...sampleTask,
      id: "task-uuid-different",
      title: "Khác UUID nhưng trùng display_id",
    };

    const payload = JSON.stringify({
      schema_version: "4.0.0",
      protocol_version: "3.0",
      exported_at: "2026-12-16T03:00:00.000Z",
      source_system: "Personal OS v4.0",
      data: { tasks: [modifiedTask, collidingDisplayIdTask], approvals: [] },
    });

    const preview = buildSyncImportPreview(payload, {
      ...emptySnapshot,
      tasks: [sampleTask],
    });
    expect(preview.valid).toBe(true);
    expect(preview.counts.conflict).toBe(2);
    expect(preview.items[0]?.isLocalNewer).toBe(true);
  });
});
