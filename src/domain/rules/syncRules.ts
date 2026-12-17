import type {
  Account,
  Agent,
  Approval,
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
  SyncExportPayload,
  Task,
  TaskDependency,
  Transaction,
  UserProfile,
  WeeklyReview,
} from "@/domain/entities/types";
import {
  MAX_IMPORT_BYTES,
  syncExportPayloadSchema,
} from "@/domain/schemas";

export type SyncEntityTable =
  | "tasks"
  | "task_dependencies"
  | "daily_focus"
  | "inbox_items"
  | "accounts"
  | "categories"
  | "transactions"
  | "budgets"
  | "debts"
  | "goals"
  | "approvals"
  | "weekly_reviews"
  | "agents"
  | "sources"
  | "knowledge_notes"
  | "module_entries"
  | "project_spaces"
  | "user_profiles";

export type SyncItemDecision = "CREATE" | "DUPLICATE_IDENTICAL" | "CONFLICT";

export interface SyncDiffItem {
  table: SyncEntityTable;
  id: string;
  label: string;
  decision: SyncItemDecision;
  reason: string;
  existingRecord?: Record<string, unknown>;
  incomingRecord: Record<string, unknown>;
  isLocalNewer?: boolean;
}

export interface SyncImportPreview {
  valid: boolean;
  errors: string[];
  schemaVersion: string | null;
  protocolVersion: string | null;
  sourceSystem: string | null;
  exportedAt: string | null;
  payload: SyncExportPayload | null;
  items: SyncDiffItem[];
  counts: {
    create: number;
    duplicateIdentical: number;
    conflict: number;
    totalIncoming: number;
  };
}

export interface LocalSnapshot {
  user_profiles: UserProfile[];
  tasks: Task[];
  task_dependencies: TaskDependency[];
  daily_focus: DailyFocusEntry[];
  inbox_items: InboxItem[];
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  debts: Debt[];
  goals: Goal[];
  approvals: Approval[];
  weekly_reviews: WeeklyReview[];
  agents: Agent[];
  sources: Source[];
  knowledge_notes: KnowledgeNote[];
  module_entries: ModuleEntry[];
  project_spaces: ProjectSpace[];
}

function stableStringify(obj: unknown): string {
  if (obj === undefined) {
    return "null";
  }
  if (obj === null || typeof obj !== "object") {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return `[${obj.map(stableStringify).join(",")}]`;
  }
  const rec = obj as Record<string, unknown>;
  const keys = Object.keys(rec)
    .filter((k) => rec[k] !== undefined)
    .sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${stableStringify(rec[k])}`)
    .join(",")}}`;
}

function extractLabel(table: SyncEntityTable, rec: Record<string, unknown>): string {
  if (table === "tasks") {
    return `${String(rec.display_id ?? "")} — ${String(rec.title ?? "")}`;
  }
  if (table === "approvals") {
    return `${String(rec.request_code ?? "")} — ${String(rec.requested_action ?? "")}`;
  }
  if (table === "accounts" || table === "categories" || table === "agents" || table === "sources" || table === "project_spaces") {
    return String(rec.name ?? rec.id ?? "");
  }
  if (table === "transactions") {
    return `${String(rec.transaction_date ?? "")} — ${String(rec.description ?? "")}`;
  }
  if (table === "debts") {
    return String(rec.creditor ?? rec.id ?? "");
  }
  if (table === "weekly_reviews") {
    return `Tuần ${String(rec.week_start ?? "")} → ${String(rec.week_end ?? "")}`;
  }
  if (table === "user_profiles") {
    return String(rec.display_name ?? rec.id ?? "");
  }
  return String(rec.title ?? rec.id ?? "");
}

function compareTable<T extends { id: string }>(
  table: SyncEntityTable,
  existingList: T[],
  incomingList: T[] | undefined,
): SyncDiffItem[] {
  if (!incomingList || incomingList.length === 0) return [];
  const existingById = new Map(existingList.map((r) => [r.id, r]));
  const existingTaskByDisplayId =
    table === "tasks"
      ? new Map(
          existingList.map((r) => [
            String((r as unknown as Task).display_id).toUpperCase(),
            r,
          ]),
        )
      : null;

  const diffs: SyncDiffItem[] = [];

  for (const incoming of incomingList) {
    const incomingRec = incoming as unknown as Record<string, unknown>;
    const existing = existingById.get(incoming.id);

    if (!existing) {
      // Check display_id collision for tasks (BR-002)
      if (table === "tasks" && existingTaskByDisplayId) {
        const displayIdKey = String(incomingRec.display_id ?? "").toUpperCase();
        const colliding = existingTaskByDisplayId.get(displayIdKey);
        if (colliding) {
          diffs.push({
            table,
            id: incoming.id,
            label: extractLabel(table, incomingRec),
            decision: "CONFLICT",
            reason: `Trùng mã hiển thị "${String(incomingRec.display_id)}" với công việc khác hiện có (ID nội bộ khác nhau).`,
            existingRecord: colliding as unknown as Record<string, unknown>,
            incomingRecord: incomingRec,
            isLocalNewer: true,
          });
          continue;
        }
      }

      diffs.push({
        table,
        id: incoming.id,
        label: extractLabel(table, incomingRec),
        decision: "CREATE",
        reason: "Bản ghi mới — chưa tồn tại cục bộ.",
        incomingRecord: incomingRec,
      });
      continue;
    }

    const existingRec = existing as unknown as Record<string, unknown>;
    if (stableStringify(existingRec) === stableStringify(incomingRec)) {
      // BR-023: Identical payload must not duplicate or overwrite
      diffs.push({
        table,
        id: incoming.id,
        label: extractLabel(table, incomingRec),
        decision: "DUPLICATE_IDENTICAL",
        reason: "Bản ghi trùng khớp hoàn toàn — sẽ bỏ qua (không tạo trùng).",
        existingRecord: existingRec,
        incomingRecord: incomingRec,
      });
      continue;
    }

    const existingUpdated = String(existingRec.updated_at ?? "");
    const incomingUpdated = String(incomingRec.updated_at ?? "");
    const isLocalNewer = Boolean(
      existingUpdated && incomingUpdated && existingUpdated > incomingUpdated,
    );

    diffs.push({
      table,
      id: incoming.id,
      label: extractLabel(table, incomingRec),
      decision: "CONFLICT",
      reason: isLocalNewer
        ? "Bản ghi cục bộ mới hơn bản nhập — cần xác nhận trước khi ghi đè (BR-011)."
        : "Nội dung khác với bản ghi cục bộ hiện có — cần xác nhận áp dụng.",
      existingRecord: existingRec,
      incomingRecord: incomingRec,
      isLocalNewer,
    });
  }

  return diffs;
}

/**
 * FR-011 / BR-010 / BR-011 / BR-023 / AC-025–AC-027:
 * Pure preview validator & diff engine. Never mutates local storage!
 */
export function buildSyncImportPreview(
  rawJson: string,
  localSnapshot: LocalSnapshot,
): SyncImportPreview {
  const byteSize = new TextEncoder().encode(rawJson).length;
  if (byteSize > MAX_IMPORT_BYTES) {
    return {
      valid: false,
      errors: [
        `Tệp nhập vượt quá giới hạn an toàn ${Math.round(MAX_IMPORT_BYTES / (1024 * 1024))} MB.`,
      ],
      schemaVersion: null,
      protocolVersion: null,
      sourceSystem: null,
      exportedAt: null,
      payload: null,
      items: [],
      counts: { create: 0, duplicateIdentical: 0, conflict: 0, totalIncoming: 0 },
    };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawJson);
  } catch {
    return {
      valid: false,
      errors: ["Dữ liệu JSON không hợp lệ. Không có bản ghi nào bị thay đổi."],
      schemaVersion: null,
      protocolVersion: null,
      sourceSystem: null,
      exportedAt: null,
      payload: null,
      items: [],
      counts: { create: 0, duplicateIdentical: 0, conflict: 0, totalIncoming: 0 },
    };
  }

  const parsed = syncExportPayloadSchema.safeParse(parsedRaw);
  if (!parsed.success) {
    const errors = parsed.error.issues.slice(0, 8).map((issue) => {
      const path = issue.path.join(".");
      return path ? `${path}: ${issue.message}` : issue.message;
    });
    return {
      valid: false,
      errors: [
        "Schema dữ liệu nhập không hợp lệ. Dữ liệu hiện tại được giữ nguyên.",
        ...errors,
      ],
      schemaVersion: null,
      protocolVersion: null,
      sourceSystem: null,
      exportedAt: null,
      payload: null,
      items: [],
      counts: { create: 0, duplicateIdentical: 0, conflict: 0, totalIncoming: 0 },
    };
  }

  const payload = parsed.data as unknown as SyncExportPayload;
  const items: SyncDiffItem[] = (
    Object.keys(localSnapshot) as SyncEntityTable[]
  ).flatMap((table) =>
    compareTable(
      table,
      localSnapshot[table] as Array<{ id: string }>,
      payload.data[table] as Array<{ id: string }> | undefined,
    ),
  );

  const counts = {
    create: items.filter((i) => i.decision === "CREATE").length,
    duplicateIdentical: items.filter((i) => i.decision === "DUPLICATE_IDENTICAL").length,
    conflict: items.filter((i) => i.decision === "CONFLICT").length,
    totalIncoming: items.length,
  };

  return {
    valid: true,
    errors: [],
    schemaVersion: payload.schema_version,
    protocolVersion: payload.protocol_version,
    sourceSystem: payload.source_system,
    exportedAt: payload.exported_at,
    payload,
    items,
    counts,
  };
}
