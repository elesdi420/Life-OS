"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from "@tanstack/react-table";
import {
  Archive,
  ArrowUpDown,
  Edit3,
  Plus,
  RotateCcw,
  Rows3,
  Search,
  ShieldAlert,
  Target,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EisenhowerQuadrant,
  Task,
  TaskModule,
  TaskPriority,
  TaskStatus,
} from "@/domain/entities/types";
import {
  deriveQuadrant,
  getModuleLabel,
  getQuadrantText,
  getStatusLabel,
  isTaskDueToday,
  isTaskOverdue,
  MODULE_META,
  PRIORITY_META,
  QUADRANT_META,
  STATUS_META,
} from "@/domain/rules/taskRules";
import { resolveAppLocale, tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DailyFocusRepository, TaskRepository } from "@/lib/repositories";
import { useTasks, useUserProfile } from "@/hooks/usePersonalOS";
import { useLocalStorageValue } from "@/hooks/useLocalStorageState";
import {
  DEFAULT_TIMEZONE,
  formatDateDisplay,
  getDateKeyInTimezone,
} from "@/lib/dates";
import {
  Badge,
  Button,
  Card,
  CardContent,
  DemoBadge,
  EmptyState,
  Input,
  Select,
} from "@/components/ui/primitives";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import {
  IssueKeyBadge,
  JiraIssueDrawer,
  PriorityIcon,
} from "@/components/tasks/JiraIssueDrawer";

const columnHelper = createColumnHelper<Task>();

type QuickFilterKey = "OVERDUE" | "DUE_TODAY" | "HIGH_PRIORITY" | "NEEDS_APPROVAL" | "IN_PROGRESS";

function TasksContent() {
  "use no memo";
  const searchParams = useSearchParams();
  const profile = useUserProfile();
  const tasks = useTasks();

  const locale = resolveAppLocale(profile?.locale);
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);

  const initialQuickParam = searchParams.get("quick") as QuickFilterKey | null;
  const initialStatusParam = searchParams.get("status");
  const validQuickKeys: QuickFilterKey[] = [
    "OVERDUE",
    "DUE_TODAY",
    "HIGH_PRIORITY",
    "NEEDS_APPROVAL",
    "IN_PROGRESS",
  ];

  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [moduleFilter, setModuleFilter] = useState<string>(searchParams.get("module") ?? "ALL");
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusParam ?? "ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [quadrantFilter, setQuadrantFilter] = useState<string>("ALL");
  const [quickFilters, setQuickFilters] = useState<Set<QuickFilterKey>>(
    () => new Set(initialQuickParam && validQuickKeys.includes(initialQuickParam) ? [initialQuickParam] : []),
  );
  const [showArchived, setShowArchived] = useState(false);
  const [densityVal, setDensityVal] = useLocalStorageValue("pos-tasks-density", "comfortable");
  const density: "comfortable" | "compact" = densityVal === "compact" ? "compact" : "comfortable";
  const [sorting, setSorting] = useState<SortingState>([]);

  const toggleDensity = () => {
    setDensityVal(density === "comfortable" ? "compact" : "comfortable");
  };

  // Jira Multi-select Bulk Actions & Inline Quick-Create
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [inlineTitle, setInlineTitle] = useState("");
  const [inlineModuleOverride, setInlineModuleOverride] = useState<TaskModule | null>(null);
  const effectiveInlineModule =
    inlineModuleOverride ?? profile?.preferences.default_task_module ?? "COMMAND";
  const defaultPriority = profile?.preferences.default_task_priority ?? "P2";

  // Modals & Jira Slide-Over Drawer
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [inspectTaskId, setInspectTaskId] = useState<string | null>(null);

  const toggleQuickFilter = (key: QuickFilterKey) => {
    setQuickFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (showArchived ? task.archived_at === null : task.archived_at !== null) return false;
      if (moduleFilter !== "ALL" && task.module !== moduleFilter) return false;
      if (statusFilter !== "ALL" && task.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && task.priority !== priorityFilter) return false;
      if (quadrantFilter !== "ALL" && deriveQuadrant(task.importance, task.urgency) !== quadrantFilter) return false;
      if (quickFilters.has("OVERDUE") && !isTaskOverdue(task, todayKey, timezone)) return false;
      if (quickFilters.has("DUE_TODAY") && !isTaskDueToday(task, todayKey, timezone)) return false;
      if (quickFilters.has("HIGH_PRIORITY") && task.priority !== "P0" && task.priority !== "P1") return false;
      if (quickFilters.has("NEEDS_APPROVAL") && !task.requires_approval && task.status !== "APPROVAL_REQUIRED") return false;
      if (quickFilters.has("IN_PROGRESS") && task.status !== "IN_PROGRESS") return false;
      if (q) {
        const hay = `${task.display_id} ${task.title} ${task.description ?? ""} ${task.next_action ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    tasks,
    showArchived,
    moduleFilter,
    statusFilter,
    priorityFilter,
    quadrantFilter,
    quickFilters,
    search,
    todayKey,
    timezone,
  ]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredTasks.length && filteredTasks.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredTasks.map((task) => task.id)));
    }
  };

  const handleBulkStatus = async (status: TaskStatus) => {
    let ok = 0;
    let blocked = 0;
    for (const id of selectedIds) {
      try {
        await TaskRepository.updateStatus(id, status);
        ok += 1;
      } catch {
        blocked += 1;
      }
    }
    setSelectedIds(new Set());
    if (blocked > 0) {
      toast.warning(
        t(
          `Đã chuyển ${ok} việc; ${blocked} việc bị chặn bởi BR-003/BR-004.`,
          `Updated ${ok} task(s); ${blocked} blocked by BR-003/BR-004.`,
        ),
      );
    } else {
      toast.success(t(`Đã cập nhật trạng thái cho ${ok} công việc.`, `Updated status for ${ok} task(s).`));
    }
  };

  const handleBulkArchive = async () => {
    const ids = Array.from(selectedIds);
    const count = ids.length;
    for (const id of ids) {
      await TaskRepository.archive(id);
    }
    setSelectedIds(new Set());
    toast.success(t(`Đã lưu trữ ${count} công việc.`, `Archived ${count} task(s).`), {
      action: {
        label: t("Hoàn tác", "Undo"),
        onClick: () => {
          void Promise.all(ids.map((id) => TaskRepository.restore(id))).then(() =>
            toast.success(t(`Đã khôi phục ${count} công việc.`, `Restored ${count} task(s).`)),
          );
        },
      },
    });
  };

  const handleInlineCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = inlineTitle.trim();
    if (title.length < 2) return;
    try {
      const created = await TaskRepository.create({
        title,
        module: moduleFilter !== "ALL" ? (moduleFilter as TaskModule) : effectiveInlineModule,
        priority: defaultPriority,
      });
      setInlineTitle("");
      toast.success(t(`Đã tạo nhanh ${created.display_id}: ${created.title}`, `Quick-created ${created.display_id}: ${created.title}`));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể tạo nhanh.", "Could not quick-create task."));
    }
  };

  const handleStatusChange = async (task: Task, nextStatus: TaskStatus) => {
    try {
      await TaskRepository.updateStatus(task.id, nextStatus);
      toast.success(
        t(
          `Đã chuyển ${task.display_id} → ${getStatusLabel(nextStatus, locale)}`,
          `Moved ${task.display_id} → ${getStatusLabel(nextStatus, locale)}`,
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể đổi trạng thái.", "Could not change status."));
    }
  };

  const handleAddFocus = async (task: Task) => {
    try {
      await DailyFocusRepository.addFocusTask(todayKey, task.id, true);
      toast.success(t(`Đã đưa ${task.display_id} vào Trọng tâm hôm nay.`, `Added ${task.display_id} to Daily Focus.`));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể thêm vào Trọng tâm.", "Could not add to focus."));
    }
  };

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "select",
        header: () => (
          <input
            type="checkbox"
            aria-label={t("Chọn tất cả công việc", "Select all tasks")}
            checked={filteredTasks.length > 0 && selectedIds.size === filteredTasks.length}
            onChange={toggleSelectAll}
            className="h-3.5 w-3.5 rounded accent-[#007AFF] cursor-pointer"
          />
        ),
        cell: (info) => (
          <input
            type="checkbox"
            aria-label={t(`Chọn ${info.row.original.display_id}`, `Select ${info.row.original.display_id}`)}
            checked={selectedIds.has(info.row.original.id)}
            onChange={() => toggleSelect(info.row.original.id)}
            className="h-3.5 w-3.5 rounded accent-[#007AFF] cursor-pointer"
          />
        ),
      }),
      columnHelper.accessor("display_id", {
        header: t("Mã việc", "Issue Key"),
        cell: (info) => {
          const item = info.row.original;
          return (
            <div className="flex items-center gap-1.5">
              <IssueKeyBadge displayId={item.display_id} onClick={() => setInspectTaskId(item.id)} />
              {item.is_demo && <DemoBadge />}
            </div>
          );
        },
      }),
      columnHelper.accessor("title", {
        header: t("Công việc (Issue)", "Task (Issue)"),
        cell: (info) => {
          const item = info.row.original;
          return (
            <div className="min-w-[200px] max-w-md">
              <button
                type="button"
                onClick={() => setInspectTaskId(item.id)}
                className="text-left text-[13.5px] font-semibold text-slate-900 hover:text-[#007AFF] dark:text-slate-100 dark:hover:text-[#66B2FF] cursor-pointer"
              >
                {item.title}
              </button>
              {item.next_action && (
                <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">→ {item.next_action}</p>
              )}
              {item.requires_approval && (
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#FF3B30] dark:text-[#FF453A]">
                  <ShieldAlert className="h-3 w-3" />
                  {t("Cần phê duyệt", "Approval Required")}
                </span>
              )}
            </div>
          );
        },
      }),
      columnHelper.accessor("module", {
        header: t("Phân hệ", "Module"),
        cell: (info) => (
          <Badge className={MODULE_META[info.getValue()].colorClass}>
            {getModuleLabel(info.getValue(), locale)}
          </Badge>
        ),
      }),
      columnHelper.accessor("priority", {
        header: t("Ưu tiên", "Priority"),
        cell: (info) => (
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold">
            <PriorityIcon priority={info.getValue()} />
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.display({
        id: "quadrant",
        header: "Eisenhower",
        cell: (info) => {
          const q = deriveQuadrant(info.row.original.importance, info.row.original.urgency);
          return <Badge className={QUADRANT_META[q].badgeClass}>{q}</Badge>;
        },
      }),
      columnHelper.accessor("status", {
        header: t("Trạng thái", "Status"),
        cell: (info) => {
          const item = info.row.original;
          return (
            <Select
              aria-label={t(`Trạng thái của ${item.display_id}`, `Status of ${item.display_id}`)}
              value={item.status}
              onChange={(e) => void handleStatusChange(item, e.target.value as TaskStatus)}
              className="h-8 w-36 text-xs"
            >
              {(Object.keys(STATUS_META) as TaskStatus[]).map((st) => (
                <option key={st} value={st}>
                  {getStatusLabel(st, locale)}
                </option>
              ))}
            </Select>
          );
        },
      }),
      columnHelper.accessor("due_at", {
        header: t("Hạn chót", "Due Date"),
        cell: (info) => {
          const item = info.row.original;
          const overdue = isTaskOverdue(item, todayKey, timezone);
          return (
            <span
              className={`whitespace-nowrap text-xs tabular-nums ${
                overdue
                  ? "font-semibold text-[#FF3B30] dark:text-[#FF453A]"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {formatDateDisplay(item.due_at, { timezone, dateFormat, locale: profile?.locale })}
            </span>
          );
        },
      }),
      columnHelper.display({
        id: "actions",
        header: t("Thao tác", "Actions"),
        cell: (info) => {
          const item = info.row.original;
          return (
            <div className="flex items-center gap-0.5">
              {!showArchived && item.status !== "DONE" && item.status !== "CANCELLED" && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7.5 w-7.5"
                  title={t("Đưa vào Trọng tâm hôm nay", "Add to Daily Focus")}
                  aria-label={t(`Đưa ${item.display_id} vào Trọng tâm hôm nay`, `Add ${item.display_id} to Daily Focus`)}
                  onClick={() => void handleAddFocus(item)}
                >
                  <Target className="h-3.5 w-3.5 text-[#007AFF]" />
                </Button>
              )}
              <Button
                size="icon"
                variant="ghost"
                className="h-7.5 w-7.5"
                title={t("Chỉnh sửa đầy đủ", "Full Edit")}
                aria-label={t(`Chỉnh sửa ${item.display_id}`, `Edit ${item.display_id}`)}
                onClick={() => {
                  setEditingTask(item);
                  setModalOpen(true);
                }}
              >
                <Edit3 className="h-3.5 w-3.5" />
              </Button>
              {showArchived ? (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7.5 w-7.5"
                  title={t("Khôi phục", "Restore")}
                  aria-label={t(`Khôi phục ${item.display_id}`, `Restore ${item.display_id}`)}
                  onClick={async () => {
                    await TaskRepository.restore(item.id);
                    toast.success(t(`Đã khôi phục ${item.display_id}.`, `Restored ${item.display_id}.`));
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#34C759]" />
                </Button>
              ) : (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7.5 w-7.5"
                  title={t("Lưu trữ (Xóa mềm)", "Archive (Soft Delete)")}
                  aria-label={t(`Lưu trữ ${item.display_id}`, `Archive ${item.display_id}`)}
                  onClick={async () => {
                    const archivedId = item.id;
                    const archivedCode = item.display_id;
                    await TaskRepository.archive(archivedId);
                    toast.success(t(`Đã lưu trữ ${archivedCode}.`, `Archived ${archivedCode}.`), {
                      action: {
                        label: t("Hoàn tác", "Undo"),
                        onClick: () => {
                          void TaskRepository.restore(archivedId).then(() =>
                            toast.success(t(`Đã khôi phục ${archivedCode}.`, `Restored ${archivedCode}.`)),
                          );
                        },
                      },
                    });
                  }}
                >
                  <Archive className="h-3.5 w-3.5 text-slate-500" />
                </Button>
              )}
            </div>
          );
        },
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [showArchived, todayKey, timezone, dateFormat, selectedIds, filteredTasks.length, locale, profile?.locale],
  );

  const table = useReactTable({
    data: filteredTasks,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const QUICK_FILTER_PILLS: Array<{ key: QuickFilterKey; label: string }> = [
    { key: "OVERDUE", label: t("Quá hạn", "Overdue") },
    { key: "DUE_TODAY", label: t("Đến hạn hôm nay", "Due Today") },
    { key: "HIGH_PRIORITY", label: t("Ưu tiên P0 / P1", "Priority P0 / P1") },
    { key: "IN_PROGRESS", label: t("Đang thực hiện", "In Progress") },
    { key: "NEEDS_APPROVAL", label: t("Cần phê duyệt", "Needs Approval") },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-50">
            {t("Sổ Công việc — Master Task Registry", "Master Task Registry")}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {locale === "en" ? (
              <>
                Click an issue key or title to open <strong>Jira Issue Inspector</strong> • Select multiple rows for bulk actions • Press <kbd className="font-mono">C</kbd> to quick-create.
              </>
            ) : (
              <>
                Nhấn mã hoặc tiêu đề để mở <strong>Jira Issue Inspector</strong> • Chọn nhiều dòng để thao tác hàng loạt • Nhấn <kbd className="font-mono">C</kbd> tạo nhanh.
              </>
            )}
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingTask(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          {t("Tạo công việc mới", "New Task")}
        </Button>
      </div>

      {/* Jira Filter Bar + Quick Filter Pills */}
      <Card>
        <CardContent className="pt-4 pb-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  "Tìm mã việc (FIN-...), tiêu đề, bước tiếp theo...",
                  "Search issue key (FIN-...), title, next action...",
                )}
                className="pl-9"
              />
            </div>

            <Select aria-label={t("Lọc theo phân hệ", "Filter by module")} value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}>
              <option value="ALL">{t("Tất cả phân hệ", "All modules")}</option>
              {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
                <option key={m} value={m}>{getModuleLabel(m, locale)}</option>
              ))}
            </Select>

            <Select aria-label={t("Lọc theo trạng thái", "Filter by status")} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">{t("Tất cả trạng thái", "All statuses")}</option>
              {(Object.keys(STATUS_META) as TaskStatus[]).map((s) => (
                <option key={s} value={s}>{getStatusLabel(s, locale)}</option>
              ))}
            </Select>

            <Select aria-label={t("Lọc theo ưu tiên", "Filter by priority")} value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
              <option value="ALL">{t("Tất cả ưu tiên", "All priorities")}</option>
              {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </Select>

            <Select aria-label={t("Lọc theo góc phần tư Eisenhower", "Filter by Eisenhower quadrant")} value={quadrantFilter} onChange={(e) => setQuadrantFilter(e.target.value)}>
              <option value="ALL">{t("Mọi góc phần tư", "All quadrants")}</option>
              {(["Q1", "Q2", "Q3", "Q4"] as EisenhowerQuadrant[]).map((q) => (
                <option key={q} value={q}>{q} — {getQuadrantText(q, locale).actionLabel}</option>
              ))}
            </Select>
          </div>

          {/* Jira Quick Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                {t("Lọc nhanh:", "Quick filters:")}
              </span>
              {QUICK_FILTER_PILLS.map((pill) => {
                const active = quickFilters.has(pill.key);
                return (
                  <Button
                    key={pill.key}
                    size="sm"
                    variant={active ? "primary" : "outline"}
                    onClick={() => toggleQuickFilter(pill.key)}
                  >
                    {pill.label}
                  </Button>
                );
              })}
              {quickFilters.size > 0 && (
                <Button size="sm" variant="ghost" onClick={() => setQuickFilters(new Set())}>
                  <X className="h-3 w-3" />
                  {t("Bỏ lọc nhanh", "Clear filters")}
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="tabular-nums">
                <strong>{filteredTasks.length}</strong> {t("công việc", "tasks")}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={toggleDensity}
                aria-label={t("Chuyển mật độ hiển thị bảng", "Toggle table density")}
                title={t("Chuyển giữa chế độ Gọn / Thoáng", "Switch between Compact & Comfortable rows")}
              >
                <Rows3 className="h-3.5 w-3.5 text-[#007AFF]" />
                {density === "compact" ? t("Gọn", "Compact") : t("Thoáng", "Comfy")}
              </Button>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => {
                    setShowArchived(e.target.checked);
                    setSelectedIds(new Set());
                  }}
                  className="h-3.5 w-3.5 rounded accent-[#007AFF]"
                />
                <span>{t("Xem đã lưu trữ (BR-012)", "Show archived (BR-012)")}</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Jira Floating Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="tahoe-glass-strong flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#007AFF] dark:text-[#66B2FF]">
            {t(`Đã chọn ${selectedIds.size} công việc`, `${selectedIds.size} task(s) selected`)}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={() => void handleBulkStatus("IN_PROGRESS")}>
              {t("Chuyển Đang làm", "Set In Progress")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => void handleBulkStatus("WAITING")}>
              {t("Chuyển Đang chờ", "Set Waiting")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => void handleBulkArchive()}>
              <Archive className="h-3.5 w-3.5" />
              {t("Lưu trữ hàng loạt", "Bulk Archive")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              {t("Bỏ chọn", "Deselect")}
            </Button>
          </div>
        </div>
      )}

      {/* Data Table */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {filteredTasks.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title={
                  showArchived
                    ? t("Không có công việc nào đã lưu trữ", "No archived tasks")
                    : t("Không tìm thấy công việc phù hợp", "No matching tasks")
                }
                description={t(
                  "Thử thay đổi bộ lọc hoặc nhập nhanh công việc bên dưới.",
                  "Try adjusting your filters or quick-create a task below.",
                )}
                action={
                  !showArchived && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setEditingTask(null);
                        setModalOpen(true);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      {t("Tạo công việc mới", "New Task")}
                    </Button>
                  )
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[68vh]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 backdrop-blur-md">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr
                      key={headerGroup.id}
                      className="border-b border-slate-900/[0.07] bg-white/85 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.08] dark:bg-slate-900/90 dark:text-slate-400"
                    >
                      {headerGroup.headers.map((header) => (
                        <th key={header.id} className="px-3 py-2.5 whitespace-nowrap">
                          {header.isPlaceholder ? null : header.column.getCanSort() ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              <ArrowUpDown className="h-3 w-3 opacity-60" />
                            </button>
                          ) : (
                            flexRender(header.column.columnDef.header, header.getContext())
                          )}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                  {table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      className={`transition-colors ${
                        selectedIds.has(row.original.id)
                          ? "bg-[#007AFF]/[0.07]"
                          : "hover:bg-white/60 dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td
                          key={cell.id}
                          className={cn(
                            "px-3 align-middle",
                            density === "compact" ? "py-1.5" : "py-2.5",
                          )}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Jira Inline Backlog Quick-Create Row */}
          {!showArchived && (
            <form
              onSubmit={handleInlineCreate}
              className="flex flex-wrap items-center gap-2 border-t border-slate-900/[0.07] bg-slate-900/[0.02] px-4 py-2.5 dark:border-white/[0.08] dark:bg-white/[0.02]"
            >
              <Plus className="h-4 w-4 text-[#007AFF] shrink-0" />
              <Input
                value={inlineTitle}
                onChange={(e) => setInlineTitle(e.target.value)}
                placeholder={t(
                  "Tạo nhanh kiểu Jira: nhập tiêu đề công việc rồi nhấn Enter...",
                  "Jira-style quick create: enter task title and press Enter...",
                )}
                className="flex-1 min-w-[200px] h-8 text-xs"
              />
              {moduleFilter === "ALL" && (
                <Select
                  aria-label={t("Phân hệ tạo nhanh", "Quick-create module")}
                  value={effectiveInlineModule}
                  onChange={(e) => setInlineModuleOverride(e.target.value as TaskModule)}
                  className="w-36 h-8 text-xs"
                >
                  {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
                    <option key={m} value={m}>{getModuleLabel(m, locale)}</option>
                  ))}
                </Select>
              )}
              <Button type="submit" size="sm" variant="secondary" disabled={inlineTitle.trim().length < 2}>
                {t("Thêm nhanh", "Quick Add")}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <JiraIssueDrawer
        taskId={inspectTaskId}
        onClose={() => setInspectTaskId(null)}
        onOpenFullEdit={(task) => {
          setInspectTaskId(null);
          setEditingTask(task);
          setModalOpen(true);
        }}
      />

      <TaskFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(null);
        }}
        task={editingTask}
      />
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading tasks...</div>}>
      <TasksContent />
    </Suspense>
  );
}
