import { describe, expect, it } from "vitest";
import {
  buildContextBriefingPrompt,
  parseAiOutputToProposals,
} from "@/domain/rules/aiBridgeRules";
import type { Task } from "@/domain/entities/types";

const sampleTask: Task = {
  id: "task-existing-1",
  display_id: "PRJ-20261221-001",
  title: "Ship pricing page",
  description: null,
  module: "PROJECTS",
  scope: "PROJECT",
  status: "IN_PROGRESS",
  priority: "P1",
  importance: "HIGH",
  urgency: "HIGH",
  owner_id: "owner-local",
  assigned_agent_id: null,
  due_at: "2026-12-22",
  estimated_minutes: 60,
  next_action: "Finalize Polar CTA",
  completion_criteria: null,
  evidence: null,
  source_id: null,
  source_reference: null,
  verification_status: "USER_REPORTED",
  requires_approval: false,
  approval_id: null,
  created_at: "2026-12-20T00:00:00.000Z",
  updated_at: "2026-12-20T00:00:00.000Z",
  completed_at: null,
  archived_at: null,
  revision: 1,
  is_demo: false,
};

describe("Smart AI Bridge Rules (BL-009 / BR-014 / BR-020)", () => {
  it("generates privacy-safe briefing prompts with live workspace snapshot and JSON paste-back contract", () => {
    const prompt = buildContextBriefingPrompt({
      preset: "DAILY_BRIEFING",
      locale: "en",
      todayKey: "2026-12-21",
      timezone: "Asia/Ho_Chi_Minh",
      currency: "USD",
      tasks: [sampleTask],
      inboxItems: [],
      approvals: [],
      projects: [],
      userGoalNote: "Focus only on revenue tasks",
    });

    expect(prompt).toContain("LifeOS Command — Context Briefing (2026-12-21");
    expect(prompt).toContain("BR-014");
    expect(prompt).toContain("PRJ-20261221-001");
    expect(prompt).toContain("Focus only on revenue tasks");
    expect(prompt).toContain("```json");
    expect(prompt).toContain('"tasks"');
    expect(prompt).toContain('"approvals"');
  });

  it("parses fenced JSON AI output, flags duplicates against existing tasks, and strips control chars", () => {
    const aiReply = [
      "Here is my analysis for your sprint:",
      "```json",
      JSON.stringify({
        tasks: [
          {
            title: "Ship pricing page",
            module: "PROJECTS",
            priority: "P1",
            quadrant: "Q1",
            due_at: "2026-12-24",
          },
          {
            title: "Configure \u0000Cloudflare\u0007 custom domain",
            module: "SYSTEM",
            priority: "P0",
            quadrant: "Q1",
            due_at: "2026-12-25",
            next_action: "Add CNAME record",
          },
        ],
        inbox_items: [
          {
            title: "Research Product Hunt launch timing",
            content: "Tuesday 00:01 PST is optimal",
          },
        ],
        approvals: [
          {
            requested_action: "Promote production build to public domain",
            risk_level: "HIGH",
            scope: "DNS cutover only",
          },
        ],
      }),
      "```",
    ].join("\n");

    const parsed = parseAiOutputToProposals(aiReply, {
      existingTasks: [sampleTask],
      existingInbox: [],
      sourceTool: "Claude",
    });

    expect(parsed.valid).toBe(true);
    expect(parsed.parserMode).toBe("JSON");
    expect(parsed.summary).toEqual({
      tasks: 2,
      inbox: 1,
      approvals: 1,
      duplicates: 1,
    });

    expect(parsed.proposals[0]?.duplicateOf?.id).toBe("task-existing-1");
    expect(parsed.proposals[1]?.title).toBe("Configure Cloudflare custom domain");
    expect(parsed.proposals[1]?.priority).toBe("P0");
    expect(parsed.proposals[1]?.importance).toBe("HIGH");
    expect(parsed.proposals[1]?.urgency).toBe("HIGH");
    expect(parsed.proposals[2]?.kind).toBe("INBOX");
    expect(parsed.proposals[3]?.kind).toBe("APPROVAL");
    expect(parsed.proposals[3]?.risk_level).toBe("HIGH");
  });

  it("falls back to smart Markdown checklist parser when AI returns plain bullet lists", () => {
    const mdReply = [
      "## Tasks",
      "- [ ] [P0] [Q1] [FINANCE] Reconcile Q4 Wise payouts (2026-12-28) -> Download CSV and verify balances",
      "- [ ] [P2] Write onboarding email",
      "",
      "## Approvals & Risks",
      "- Authorize Polar.sh live webhook key rotation",
      "",
      "## Ideas / Inbox",
      "- Explore Raycast extension for quick capture",
    ].join("\n");

    const parsed = parseAiOutputToProposals(mdReply, {
      existingTasks: [],
      existingInbox: [],
      sourceTool: "ChatGPT",
    });

    expect(parsed.valid).toBe(true);
    expect(parsed.parserMode).toBe("MARKDOWN");
    expect(parsed.summary).toEqual({
      tasks: 2,
      inbox: 1,
      approvals: 1,
      duplicates: 0,
    });
    expect(parsed.proposals[0]).toMatchObject({
      kind: "TASK",
      module: "FINANCE",
      priority: "P0",
      importance: "HIGH",
      urgency: "HIGH",
      due_at: "2026-12-28",
      title: "Reconcile Q4 Wise payouts",
      next_action: "Download CSV and verify balances",
    });
    expect(parsed.proposals[2]?.kind).toBe("APPROVAL");
    expect(parsed.proposals[3]?.kind).toBe("INBOX");
  });
});
