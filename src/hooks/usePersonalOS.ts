"use client";

import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db";
import { WorkspaceRepository } from "@/lib/repositories";
import { DEFAULT_OWNER_ID } from "@/lib/repositories/seed";

let initPromise: Promise<unknown> | null = null;

export function useWorkspaceBootstrap() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!initPromise) {
      initPromise = WorkspaceRepository.ensureInitialized();
    }
    initPromise
      .then(() => setReady(true))
      .catch(() => setReady(true));
  }, []);

  const profile = useLiveQuery(
    async () =>
      (await db.user_profiles.get(DEFAULT_OWNER_ID)) ??
      (await db.user_profiles.toCollection().first()),
    [],
  );

  return { ready: ready && profile !== undefined, profile };
}

export function useUserProfile() {
  return useLiveQuery(
    async () =>
      (await db.user_profiles.get(DEFAULT_OWNER_ID)) ??
      (await db.user_profiles.toCollection().first()),
    [],
  );
}

export function useProjectSpaces() {
  return (
    useLiveQuery(
      () => db.project_spaces.orderBy("updated_at").reverse().toArray(),
      [],
    ) ?? []
  );
}

export function useTasks() {
  return useLiveQuery(() => db.tasks.toArray(), []) ?? [];
}

export function useTaskDependencies() {
  return useLiveQuery(() => db.task_dependencies.toArray(), []) ?? [];
}

export function useDailyFocus(focusDate: string) {
  return (
    useLiveQuery(
      () => db.daily_focus.where("focus_date").equals(focusDate).sortBy("rank"),
      [focusDate],
    ) ?? []
  );
}

export function useInboxItems() {
  return (
    useLiveQuery(
      () => db.inbox_items.orderBy("received_at").reverse().toArray(),
      [],
    ) ?? []
  );
}

export function useFinanceData() {
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) ?? [];
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? [];
  const transactions =
    useLiveQuery(
      () => db.transactions.orderBy("transaction_date").reverse().toArray(),
      [],
    ) ?? [];
  const budgets = useLiveQuery(() => db.budgets.toArray(), []) ?? [];
  const debts = useLiveQuery(() => db.debts.toArray(), []) ?? [];
  const goals = useLiveQuery(() => db.goals.toArray(), []) ?? [];

  return { accounts, categories, transactions, budgets, debts, goals };
}

export function useApprovals() {
  return (
    useLiveQuery(
      () => db.approvals.orderBy("created_at").reverse().toArray(),
      [],
    ) ?? []
  );
}

export function useWeeklyReviews() {
  return (
    useLiveQuery(
      () => db.weekly_reviews.orderBy("week_start").reverse().toArray(),
      [],
    ) ?? []
  );
}

export function useAgents() {
  return useLiveQuery(() => db.agents.toArray(), []) ?? [];
}

export function useAuditLogs(limit = 200) {
  return (
    useLiveQuery(
      () => db.audit_logs.orderBy("timestamp").reverse().limit(limit).toArray(),
      [limit],
    ) ?? []
  );
}

export function useKnowledgeNotes() {
  return (
    useLiveQuery(
      () => db.knowledge_notes.orderBy("updated_at").reverse().toArray(),
      [],
    ) ?? []
  );
}

export function useModuleEntries(
  mod?: "CAREER" | "LEARNING" | "HEALTH" | "LIFE" | "GOLDCAR12" | "PROJECTS",
) {
  return (
    useLiveQuery(
      () =>
        mod
          ? db.module_entries.where("module").equals(mod).reverse().sortBy("entry_date")
          : db.module_entries.orderBy("entry_date").reverse().toArray(),
      [mod],
    ) ?? []
  );
}

export function useHasDemoRecords() {
  const count = useLiveQuery(async () => {
    const [p, t, a, tx, i, n, m] = await Promise.all([
      db.project_spaces.filter((x) => x.is_demo).count(),
      db.tasks.filter((x) => x.is_demo).count(),
      db.accounts.filter((x) => x.is_demo).count(),
      db.transactions.filter((x) => x.is_demo).count(),
      db.inbox_items.filter((x) => x.is_demo).count(),
      db.knowledge_notes.filter((x) => x.is_demo).count(),
      db.module_entries.filter((x) => x.is_demo).count(),
    ]);
    return p + t + a + tx + i + n + m;
  }, []);
  return (count ?? 0) > 0;
}
