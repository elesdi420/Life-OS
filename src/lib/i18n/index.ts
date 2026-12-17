import type {
  EisenhowerQuadrant,
  TaskModule,
  TaskPriority,
  TaskStatus,
} from "@/domain/entities/types";

export type AppLocale = "vi" | "en";

export function resolveAppLocale(localeString?: string | null): AppLocale {
  if (localeString && localeString.toLowerCase().startsWith("en")) {
    return "en";
  }
  return "vi";
}

export function tr(locale: AppLocale, vi: string, en: string): string {
  return locale === "en" ? en : vi;
}

export const MODULE_LABELS_EN: Record<TaskModule, string> = {
  COMMAND: "Command",
  FINANCE: "Finance",
  CAREER: "Career",
  LEARNING: "Learning",
  HEALTH: "Health",
  LIFE: "Life",
  GOLDCAR12: "Flagship Project",
  PROJECTS: "Projects",
  AI_OPS: "AI Operations",
  SYSTEM: "System",
};

export const STATUS_LABELS_EN: Record<TaskStatus, string> = {
  NEW: "New",
  IN_PROGRESS: "In Progress",
  WAITING: "Waiting",
  APPROVAL_REQUIRED: "Approval Required",
  DONE: "Done",
  CANCELLED: "Cancelled",
};

export const PRIORITY_LABELS_EN: Record<TaskPriority, string> = {
  P0: "P0 — Critical",
  P1: "P1 — High",
  P2: "P2 — Normal",
  P3: "P3 — Low",
};

export const QUADRANT_LABELS_EN: Record<
  EisenhowerQuadrant,
  { actionLabel: string; title: string; subtitle: string }
> = {
  Q1: {
    actionLabel: "DO NOW",
    title: "Important & Urgent",
    subtitle: "Handle immediately to prevent risk or missed deadlines.",
  },
  Q2: {
    actionLabel: "SCHEDULE",
    title: "Important & Not Urgent",
    subtitle: "Strategic long-term growth — schedule dedicated deep-work blocks.",
  },
  Q3: {
    actionLabel: "DELEGATE",
    title: "Not Important & Urgent",
    subtitle: "Prepare structured handoff or coordinate (never auto-delegated).",
  },
  Q4: {
    actionLabel: "ELIMINATE",
    title: "Not Important & Not Urgent",
    subtitle: "Review, deprioritize, or archive (never auto-deleted).",
  },
};

export const NAV_LABELS_EN: Record<string, string> = {
  "/dashboard": "Overview",
  "/focus": "Daily Focus",
  "/inbox": "Universal Inbox",
  "/tasks": "Tasks",
  "/matrix": "Eisenhower Matrix",
  "/kanban": "Kanban Board",
  "/calendar": "Calendar",
  "/finance": "Finance",
  "/career": "Career",
  "/learning": "Learning",
  "/health": "Health",
  "/life": "Life",
  "/projects": "Projects",
  "/agents": "AI Operations",
  "/approvals": "Approvals",
  "/reviews": "Weekly Review",
  "/knowledge": "Knowledge Base",
  "/activity": "Activity Log",
  "/integrations": "Integrations",
  "/data": "Sync & Data",
  "/settings": "Settings",
  "/pricing": "Plans & Pro",
};
