import type {
  Approval,
  ApprovalCategory,
  ApprovalRiskLevel,
  EisenhowerQuadrant,
  ImportanceLevel,
  InboxItem,
  ProjectSpace,
  Task,
  TaskModule,
  TaskPriority,
  UrgencyLevel,
} from "@/domain/entities/types";
import {
  isTaskOpen,
  isTaskOverdue,
  quadrantToImportanceUrgency,
} from "@/domain/rules/taskRules";
import type { AppLocale } from "@/lib/i18n";
import { sanitizePlainText } from "@/lib/utils";

export const MAX_AI_OUTPUT_CHARS = 200_000;

export type AiPromptPreset = "DAILY_BRIEFING" | "PROJECT_BREAKDOWN" | "INBOX_AUDIT";
export type AiSourceTool =
  | "ChatGPT"
  | "Claude"
  | "Gemini"
  | "Codex"
  | "Cursor"
  | "DOT"
  | "Other";
export type AiProposalKind = "TASK" | "INBOX" | "APPROVAL";

export interface AiParsedProposal {
  id: string;
  kind: AiProposalKind;
  title: string;
  detail: string | null;
  module: TaskModule;
  priority: TaskPriority;
  importance: ImportanceLevel;
  urgency: UrgencyLevel;
  due_at: string | null;
  next_action: string | null;
  risk_level: ApprovalRiskLevel;
  approval_category: ApprovalCategory;
  scope: string | null;
  source_reference: string | null;
  duplicateOf: { id: string; label: string } | null;
}

export interface AiParseResult {
  valid: boolean;
  parserMode: "JSON" | "MARKDOWN" | "EMPTY";
  errors: string[];
  proposals: AiParsedProposal[];
  summary: {
    tasks: number;
    inbox: number;
    approvals: number;
    duplicates: number;
  };
}

const VALID_MODULES: TaskModule[] = [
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
];

const VALID_PRIORITIES: TaskPriority[] = ["P0", "P1", "P2", "P3"];
const VALID_RISKS: ApprovalRiskLevel[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

/**
 * Builds a clean, privacy-safe one-click briefing prompt that can be pasted into
 * ChatGPT, Claude, Gemini, Codex, or Cursor without API keys or backend services.
 * Strictly honors BR-014 (no confidential employer data) and BR-020 (recommendations only).
 */
export function buildContextBriefingPrompt(params: {
  preset: AiPromptPreset;
  locale: AppLocale;
  todayKey: string;
  timezone: string;
  currency: string;
  tasks: Task[];
  inboxItems: InboxItem[];
  approvals: Approval[];
  projects: ProjectSpace[];
  userGoalNote?: string;
}): string {
  const {
    preset,
    locale,
    todayKey,
    timezone,
    currency,
    tasks,
    inboxItems,
    approvals,
    projects,
    userGoalNote,
  } = params;
  const isEn = locale === "en";

  const openTasks = tasks.filter(isTaskOpen);
  const overdueTasks = openTasks.filter((t) => isTaskOverdue(t, todayKey, timezone));
  const pendingApprovals = approvals.filter((a) => a.status === "PENDING");
  const unprocessedInbox = inboxItems.filter((i) => i.status === "UNPROCESSED");
  const activeProjects = projects.filter((p) => p.status === "ACTIVE");

  const goalHeader =
    preset === "DAILY_BRIEFING"
      ? isEn
        ? "Role: Chief of Staff & Founder Operations Advisor. Review my open tasks, overdue risks, and inbox items to propose a sharp daily/weekly action plan."
        : "Vai trò: Cố vấn Điều hành & Chief of Staff. Rà soát các công việc đang mở, rủi ro quá hạn và Inbox để đề xuất kế hoạch hành động sắc nét cho hôm nay/tuần này."
      : preset === "PROJECT_BREAKDOWN"
        ? isEn
          ? "Role: Principal Engineer & Technical PM. Break down my active projects into concrete, verifiable tasks with clear next actions, priorities, and risk gates."
          : "Vai trò: Kiến trúc sư trưởng & PM Kỹ thuật. Chia nhỏ các dự án đang chạy thành các công việc cụ thể, có bước hành động tiếp theo, độ ưu tiên và rào chắn rủi ro rõ ràng."
        : isEn
          ? "Role: Operations & Risk Auditor. Triage my unprocessed inbox items, identify duplicates, and surface any high-impact decisions that require explicit human approval."
          : "Vai trò: Chuyên viên Rà soát Vận hành & Rủi ro. Phân loại toàn bộ mục Inbox chưa xử lý, phát hiện trùng lặp và đề xuất yêu cầu phê duyệt cho mọi hành động tác động cao.";

  const taskLines = openTasks
    .slice(0, 15)
    .map(
      (t) =>
        `- [${t.display_id}] (${t.priority}, ${t.module}, ${t.status}${t.due_at ? `, due ${t.due_at}` : ""}) ${t.title}`,
    );

  const inboxLines = unprocessedInbox
    .slice(0, 10)
    .map((i) => `- [${i.source_type}] ${i.title}${i.content ? `: ${i.content.slice(0, 120)}` : ""}`);

  const projectLines = activeProjects
    .slice(0, 8)
    .map((p) => `- [${p.code}] ${p.name}${p.description ? ` — ${p.description.slice(0, 100)}` : ""}`);

  const approvalLines = pendingApprovals
    .slice(0, 6)
    .map((a) => `- [${a.request_code}] (${a.risk_level}) ${a.requested_action}`);

  const lines: string[] = [
    `# LifeOS Command — Context Briefing (${todayKey}, ${timezone}, ${currency})`,
    "",
    goalHeader,
    "",
    isEn
      ? "Governance Rules: Propose actions ONLY — never claim to execute financial transfers, external emails, or production deploys. Keep employer/client details abstract (BR-014)."
      : "Nguyên tắc quản trị: CHỈ đề xuất hành động — không tự thực thi chuyển tiền, gửi email hay deploy Production. Tuyệt đối giữ trừu tượng thông tin công ty/khách hàng (BR-014).",
    "",
    `## Workspace Snapshot`,
    `- Open tasks: ${openTasks.length} (Overdue: ${overdueTasks.length})`,
    `- Unprocessed inbox: ${unprocessedInbox.length}`,
    `- Pending approvals: ${pendingApprovals.length}`,
    `- Active projects: ${activeProjects.length}`,
  ];

  if (projectLines.length > 0) {
    lines.push("", "### Active Projects", ...projectLines);
  }
  if (taskLines.length > 0) {
    lines.push("", "### Open Tasks (Top 15)", ...taskLines);
  }
  if (inboxLines.length > 0) {
    lines.push("", "### Unprocessed Inbox (Top 10)", ...inboxLines);
  }
  if (approvalLines.length > 0) {
    lines.push("", "### Pending Approvals", ...approvalLines);
  }
  if (userGoalNote && userGoalNote.trim()) {
    lines.push(
      "",
      isEn ? "### Specific Focus / Request" : "### Yêu cầu trọng tâm bổ sung",
      sanitizePlainText(userGoalNote.trim()),
    );
  }

  lines.push(
    "",
    isEn
      ? "## Required Output Format (Paste-Back Contract for LifeOS)"
      : "## Định dạng kết quả trả về (để dán thẳng vào LifeOS Importer)",
    isEn
      ? "Return your concise analysis followed by ONE fenced ```json block using this exact schema:"
      : "Trả lời phân tích ngắn gọn, kèm theo MỘT khối ```json theo đúng cấu trúc sau để LifeOS tự phân tích và trình duyệt:",
    "```json",
    JSON.stringify(
      {
        tasks: [
          {
            title: isEn ? "Concrete task title" : "Tiêu đề công việc cụ thể",
            module: "PROJECTS",
            priority: "P1",
            quadrant: "Q1",
            due_at: todayKey,
            next_action: isEn ? "Smallest next physical step" : "Bước hành động nhỏ nhất tiếp theo",
            description: isEn ? "Brief context" : "Ngữ cảnh ngắn gọn",
          },
        ],
        inbox_items: [
          {
            title: isEn ? "Follow-up idea or note" : "Ghi chú hoặc ý tưởng cần theo dõi",
            content: isEn ? "Context details" : "Chi tiết bổ sung",
          },
        ],
        approvals: [
          {
            requested_action: isEn
              ? "High-impact action requiring owner sign-off"
              : "Hành động tác động cao cần chủ sở hữu phê duyệt",
            risk_level: "HIGH",
            scope: isEn ? "Exact authorized boundary" : "Phạm vi ủy quyền cụ thể",
          },
        ],
      },
      null,
      2,
    ),
    "```",
  );

  return lines.join("\n");
}

function normalizeModule(raw: unknown): TaskModule {
  if (typeof raw !== "string") return "COMMAND";
  const upper = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if ((VALID_MODULES as string[]).includes(upper)) return upper as TaskModule;
  if (upper.includes("FIN")) return "FINANCE";
  if (upper.includes("PRJ") || upper.includes("PROJ")) return "PROJECTS";
  if (upper.includes("AI") || upper.includes("OPS")) return "AI_OPS";
  if (upper.includes("CAR")) return "CAREER";
  if (upper.includes("LRN") || upper.includes("LEARN")) return "LEARNING";
  if (upper.includes("HLT") || upper.includes("HEALTH")) return "HEALTH";
  if (upper.includes("LIF")) return "LIFE";
  if (upper.includes("SYS")) return "SYSTEM";
  return "COMMAND";
}

function normalizePriority(raw: unknown): TaskPriority {
  if (typeof raw !== "string") return "P2";
  const upper = raw.trim().toUpperCase();
  if ((VALID_PRIORITIES as string[]).includes(upper)) return upper as TaskPriority;
  if (upper.includes("CRIT") || upper === "URGENT") return "P0";
  if (upper.includes("HIGH")) return "P1";
  if (upper.includes("LOW")) return "P3";
  return "P2";
}

function normalizeRisk(raw: unknown): ApprovalRiskLevel {
  if (typeof raw !== "string") return "MEDIUM";
  const upper = raw.trim().toUpperCase();
  if ((VALID_RISKS as string[]).includes(upper)) return upper as ApprovalRiskLevel;
  return "MEDIUM";
}

function normalizeIsoDate(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const match = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] ?? null;
}

function resolveQuadrantPair(
  rawQuadrant: unknown,
  rawImportance: unknown,
  rawUrgency: unknown,
): { importance: ImportanceLevel; urgency: UrgencyLevel } {
  if (typeof rawQuadrant === "string") {
    const q = rawQuadrant.trim().toUpperCase() as EisenhowerQuadrant;
    if (q === "Q1" || q === "Q2" || q === "Q3" || q === "Q4") {
      return quadrantToImportanceUrgency(q);
    }
  }
  const importance: ImportanceLevel =
    typeof rawImportance === "string" && rawImportance.trim().toUpperCase() === "LOW"
      ? "LOW"
      : "HIGH";
  const urgency: UrgencyLevel =
    typeof rawUrgency === "string" && rawUrgency.trim().toUpperCase() === "HIGH"
      ? "HIGH"
      : "LOW";
  return { importance, urgency };
}

function findDuplicate(
  title: string,
  existingTasks: Task[],
  existingInbox: InboxItem[],
): { id: string; label: string } | null {
  const needle = title.trim().toLowerCase();
  if (needle.length < 3) return null;

  for (const t of existingTasks) {
    if (t.archived_at !== null) continue;
    const hay = t.title.trim().toLowerCase();
    if (hay === needle || (needle.length >= 8 && (hay.includes(needle) || needle.includes(hay)))) {
      return { id: t.id, label: `${t.display_id} — ${t.title}` };
    }
  }

  for (const item of existingInbox) {
    if (item.status === "ARCHIVED" || item.status === "DUPLICATE") continue;
    const hay = item.title.trim().toLowerCase();
    if (hay === needle) {
      return { id: item.id, label: `Inbox: ${item.title}` };
    }
  }

  return null;
}

function extractJsonCandidates(raw: string): string[] {
  const candidates: string[] = [];
  // 1. Fenced code blocks (```json ... ``` or ``` ... ```)
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(raw)) !== null) {
    if (match[1]?.trim()) candidates.push(match[1].trim());
  }

  // 2. Whole trimmed input if it looks like JSON
  const trimmed = raw.trim();
  if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
    candidates.push(trimmed);
  }
  return candidates;
}

function parseMarkdownFallback(
  raw: string,
  sourceRef: string,
  existingTasks: Task[],
  existingInbox: InboxItem[],
): AiParsedProposal[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  let sectionKind: AiProposalKind = "TASK";
  const proposals: AiParsedProposal[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = (lines[i] ?? "").trim();
    if (!line) continue;

    // Detect section headings
    if (/^#{1,4}\s+/.test(line)) {
      const lower = line.toLowerCase();
      if (lower.includes("approv") || lower.includes("phê duyệt") || lower.includes("risk") || lower.includes("rủi ro")) {
        sectionKind = "APPROVAL";
      } else if (lower.includes("inbox") || lower.includes("idea") || lower.includes("note") || lower.includes("ghi chú") || lower.includes("ý tưởng")) {
        sectionKind = "INBOX";
      } else if (lower.includes("task") || lower.includes("action") || lower.includes("công việc") || lower.includes("ưu tiên") || lower.includes("todo")) {
        sectionKind = "TASK";
      }
      continue;
    }

    // Extract bullet or numbered list lines
    const bulletMatch = line.match(/^(?:[-*•]\s*(?:\[[ xX]?\]\s*)?|\d+[.)]\s+)(.+)$/);
    if (!bulletMatch) continue;

    let text = bulletMatch[1]?.trim() ?? "";
    if (text.length < 3) continue;

    // Parse inline tags: [P0]..[P3], [Q1]..[Q4], [MODULE], due YYYY-MM-DD
    let priority: TaskPriority = "P2";
    const prioMatch = text.match(/\[?(P[0-3])\]?/i);
    if (prioMatch) {
      priority = prioMatch[1]!.toUpperCase() as TaskPriority;
      text = text.replace(prioMatch[0], "").trim();
    }

    let quadrant: EisenhowerQuadrant | undefined;
    const qMatch = text.match(/\[?(Q[1-4])\]?/i);
    if (qMatch) {
      quadrant = qMatch[1]!.toUpperCase() as EisenhowerQuadrant;
      text = text.replace(qMatch[0], "").trim();
    }

    let mod: TaskModule = "COMMAND";
    const modMatch = text.match(/\[(COMMAND|FINANCE|CAREER|LEARNING|HEALTH|LIFE|PROJECTS|AI_OPS|SYSTEM)\]/i);
    if (modMatch) {
      mod = normalizeModule(modMatch[1]);
      text = text.replace(modMatch[0], "").trim();
    }

    let dueAt: string | null = null;
    const dueMatch = text.match(/(?:due[:\s]*|hạn[:\s]*|\()(\d{4}-\d{2}-\d{2})\)?/i);
    if (dueMatch) {
      dueAt = dueMatch[1] ?? null;
      text = text.replace(dueMatch[0], "").trim();
    }

    // Strip markdown bold/code decoration
    const cleaned = sanitizePlainText(
      text.replace(/\*\*(.*?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/^[-–—:]+\s*/, ""),
    );
    if (cleaned.length < 3) continue;

    // Split "Title — Next action / detail" if present
    let title = cleaned;
    let detail: string | null = null;
    const splitMatch = cleaned.match(/^(.{4,120}?)\s*(?:—|->|→)\s*(.+)$/);
    if (splitMatch) {
      title = splitMatch[1]!.trim();
      detail = splitMatch[2]!.trim();
    }

    const { importance, urgency } = resolveQuadrantPair(
      quadrant,
      priority === "P0" || priority === "P1" ? "HIGH" : "HIGH",
      priority === "P0" ? "HIGH" : "LOW",
    );

    const dup = findDuplicate(title, existingTasks, existingInbox);
    proposals.push({
      id: `prop-md-${i + 1}`,
      kind: sectionKind,
      title: title.slice(0, 200),
      detail,
      module: mod,
      priority,
      importance,
      urgency,
      due_at: dueAt,
      next_action: sectionKind === "TASK" ? detail : null,
      risk_level: priority === "P0" ? "HIGH" : "MEDIUM",
      approval_category: "OTHER_HIGH_IMPACT",
      scope: sectionKind === "APPROVAL" ? (detail ?? "Phạm vi cần chủ sở hữu xác nhận") : null,
      source_reference: sourceRef,
      duplicateOf: dup,
    });
  }

  return proposals;
}

/**
 * Parses external AI output (JSON or Markdown) into structured, duplicate-checked
 * human-reviewable proposals. Never auto-writes or executes embedded commands (BR-020).
 */
export function parseAiOutputToProposals(
  rawOutput: string,
  context: {
    existingTasks: Task[];
    existingInbox: InboxItem[];
    sourceTool?: AiSourceTool;
  },
): AiParseResult {
  const trimmed = rawOutput.trim();
  if (!trimmed) {
    return {
      valid: false,
      parserMode: "EMPTY",
      errors: ["Vui lòng dán nội dung phản hồi từ AI trước khi phân tích. / Paste AI output before parsing."],
      proposals: [],
      summary: { tasks: 0, inbox: 0, approvals: 0, duplicates: 0 },
    };
  }

  if (trimmed.length > MAX_AI_OUTPUT_CHARS) {
    return {
      valid: false,
      parserMode: "EMPTY",
      errors: ["Nội dung vượt quá giới hạn 200.000 ký tự. / Input exceeds 200,000 character safety cap."],
      proposals: [],
      summary: { tasks: 0, inbox: 0, approvals: 0, duplicates: 0 },
    };
  }

  const sourceTool = context.sourceTool ?? "ChatGPT";
  const sourceRef = `${sourceTool} Import`;
  const proposals: AiParsedProposal[] = [];
  let parserMode: "JSON" | "MARKDOWN" | "EMPTY" = "EMPTY";

  // Strategy 1: Structured JSON extraction
  const jsonCandidates = extractJsonCandidates(trimmed);
  for (const candidate of jsonCandidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (!parsed || typeof parsed !== "object") continue;

      const root = Array.isArray(parsed)
        ? { tasks: parsed }
        : (parsed as Record<string, unknown>);

      const rawTasks = Array.isArray(root.tasks) ? root.tasks : [];
      const rawInbox = Array.isArray(root.inbox_items)
        ? root.inbox_items
        : Array.isArray(root.inbox)
          ? root.inbox
          : Array.isArray(root.notes)
            ? root.notes
            : [];
      const rawApprovals = Array.isArray(root.approvals) ? root.approvals : [];

      if (rawTasks.length + rawInbox.length + rawApprovals.length === 0) {
        continue;
      }

      parserMode = "JSON";

      rawTasks.forEach((entry, idx) => {
        if (!entry || typeof entry !== "object") return;
        const obj = entry as Record<string, unknown>;
        const title = sanitizePlainText(String(obj.title ?? "")).slice(0, 200);
        if (title.length < 2) return;
        const { importance, urgency } = resolveQuadrantPair(
          obj.quadrant,
          obj.importance,
          obj.urgency,
        );
        const dup = findDuplicate(title, context.existingTasks, context.existingInbox);
        proposals.push({
          id: `prop-task-${idx + 1}`,
          kind: "TASK",
          title,
          detail: obj.description ? sanitizePlainText(String(obj.description)).slice(0, 2000) : null,
          module: normalizeModule(obj.module),
          priority: normalizePriority(obj.priority),
          importance,
          urgency,
          due_at: normalizeIsoDate(obj.due_at),
          next_action: obj.next_action ? sanitizePlainText(String(obj.next_action)).slice(0, 400) : null,
          risk_level: "MEDIUM",
          approval_category: "OTHER_HIGH_IMPACT",
          scope: null,
          source_reference: obj.source_reference
            ? sanitizePlainText(String(obj.source_reference)).slice(0, 200)
            : sourceRef,
          duplicateOf: dup,
        });
      });

      rawInbox.forEach((entry, idx) => {
        if (!entry || typeof entry !== "object") return;
        const obj = entry as Record<string, unknown>;
        const title = sanitizePlainText(String(obj.title ?? "")).slice(0, 200);
        if (title.length < 2) return;
        const dup = findDuplicate(title, context.existingTasks, context.existingInbox);
        proposals.push({
          id: `prop-inbox-${idx + 1}`,
          kind: "INBOX",
          title,
          detail: obj.content
            ? sanitizePlainText(String(obj.content)).slice(0, 2000)
            : obj.detail
              ? sanitizePlainText(String(obj.detail)).slice(0, 2000)
              : null,
          module: normalizeModule(obj.module),
          priority: "P2",
          importance: "HIGH",
          urgency: "LOW",
          due_at: null,
          next_action: null,
          risk_level: "LOW",
          approval_category: "OTHER_HIGH_IMPACT",
          scope: null,
          source_reference: obj.source_reference
            ? sanitizePlainText(String(obj.source_reference)).slice(0, 200)
            : sourceRef,
          duplicateOf: dup,
        });
      });

      rawApprovals.forEach((entry, idx) => {
        if (!entry || typeof entry !== "object") return;
        const obj = entry as Record<string, unknown>;
        const action = sanitizePlainText(
          String(obj.requested_action ?? obj.title ?? ""),
        ).slice(0, 240);
        if (action.length < 3) return;
        const scope = sanitizePlainText(
          String(obj.scope ?? obj.reason ?? "Phạm vi cần xác nhận trước khi thực hiện"),
        ).slice(0, 500);
        proposals.push({
          id: `prop-apr-${idx + 1}`,
          kind: "APPROVAL",
          title: action,
          detail: scope,
          module: "AI_OPS",
          priority: "P1",
          importance: "HIGH",
          urgency: "HIGH",
          due_at: null,
          next_action: null,
          risk_level: normalizeRisk(obj.risk_level),
          approval_category: "OTHER_HIGH_IMPACT",
          scope,
          source_reference: sourceRef,
          duplicateOf: null,
        });
      });

      if (proposals.length > 0) break;
    } catch {
      // Fall through to next candidate or Markdown fallback
    }
  }

  // Strategy 2: Smart Markdown checklist / bullet parser
  if (proposals.length === 0) {
    const mdProposals = parseMarkdownFallback(
      trimmed,
      sourceRef,
      context.existingTasks,
      context.existingInbox,
    );
    if (mdProposals.length > 0) {
      parserMode = "MARKDOWN";
      proposals.push(...mdProposals);
    }
  }

  if (proposals.length === 0) {
    return {
      valid: false,
      parserMode: "EMPTY",
      errors: [
        "Không trích xuất được đề xuất nào. Hãy dán khối JSON chuẩn từ Briefing Prompt hoặc danh sách gạch đầu dòng Markdown (- [ ] ...). / No proposals detected. Paste a JSON block or Markdown checklist.",
      ],
      proposals: [],
      summary: { tasks: 0, inbox: 0, approvals: 0, duplicates: 0 },
    };
  }

  const summary = {
    tasks: proposals.filter((p) => p.kind === "TASK").length,
    inbox: proposals.filter((p) => p.kind === "INBOX").length,
    approvals: proposals.filter((p) => p.kind === "APPROVAL").length,
    duplicates: proposals.filter((p) => p.duplicateOf !== null).length,
  };

  return {
    valid: true,
    parserMode,
    errors: [],
    proposals,
    summary,
  };
}
