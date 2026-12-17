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
  isTaskDueToday,
  isTaskOverdue,
  MODULE_META,
  PRIORITY_META,
  QUADRANT_META,
  STATUS_META,
} from "@/domain/rules/taskRules";
import { DailyFocusRepository, TaskRepository } from "@/lib/repositories";
import { useTasks, useUserProfile } from "@/hooks/usePersonalOS";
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

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);

  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [moduleFilter, setModuleFilter] = useState<string>(searchParams.get("module") ?? "ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [quadrantFilter, setQuadrantFilter] = useState<string>("ALL");
  const [quickFilters, setQuickFilters] = useState<Set<QuickFilterKey>>(new Set());
  const [showArchived, setShowArchived] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([]);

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
    return tasks.filter((t) => {
      if (showArchived ? t.archived_at === null : t.archived_at !== null) return false;
      if (moduleFilter !== "ALL" && t.module !== moduleFilter) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      if (quadrantFilter !== "ALL" && deriveQuadrant(t.importance, t.urgency) !== quadrantFilter) return false;
      if (quickFilters.has("OVERDUE") && !isTaskOverdue(t, todayKey, timezone)) return false;
      if (quickFilters.has("DUE_TODAY") && !isTaskDueToday(t, todayKey, timezone)) return false;
      if (quickFilters.has("HIGH_PRIORITY") && t.priority !== "P0" && t.priority !== "P1") return false;
      if (quickFilters.has("NEEDS_APPROVAL") && !t.requires_approval && t.status !== "APPROVAL_REQUIRED") return false;
      if (quickFilters.has("IN_PROGRESS") && t.status !== "IN_PROGRESS") return false;
      if (q) {
        const hay = `${t.display_id} ${t.title} ${t.description ?? ""} ${t.next_action ?? ""}`.toLowerCase();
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
      setSelectedIds(new Set(filteredTasks.map((t) => t.id)));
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
      toast.warning(`Đã chuyển ${ok} việc; ${blocked} việc bị chặn bởi BR-003/BR-004.`);
    } else {
      toast.success(`Đã cập nhật trạng thái cho ${ok} công việc.`);
    }
  };

  const handleBulkArchive = async () => {
    const count = selectedIds.size;
    for (const id of selectedIds) {
      await TaskRepository.archive(id);
    }
    setSelectedIds(new Set());
    toast.success(`Đã lưu trữ ${count} công việc.`);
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
      toast.success(`Đã tạo nhanh ${created.display_id}: ${created.title}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tạo nhanh.");
    }
  };

  const handleStatusChange = async (task: Task, nextStatus: TaskStatus) => {
    try {
      await TaskRepository.updateStatus(task.id, nextStatus);
      toast.success(`Đã chuyển ${task.display_id} → ${STATUS_META[nextStatus].label}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể đổi trạng thái.");
    }
  };

  const handleAddFocus = async (task: Task) => {
    try {
      await DailyFocusRepository.addFocusTask(todayKey, task.id, true);
      toast.success(`Đã đưa ${task.display_id} vào Trọng tâm hôm nay.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể thêm vào Trọng tâm.");
    }
  };

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "select",
        header: () => (
          <input
            type="checkbox"
            aria-label="Chọn tất cả công việc"
            checked={filteredTasks.length > 0 && selectedIds.size === filteredTasks.length}
            onChange={toggleSelectAll}
            className="h-3.5 w-3.5 rounded accent-[#007AFF] cursor-pointer"
          />
        ),
        cell: (info) => (
          <input
            type="checkbox"
            aria-label={`Chọn ${info.row.original.display_id}`}
            checked={selectedIds.has(info.row.original.id)}
            onChange={() => toggleSelect(info.row.original.id)}
            className="h-3.5 w-3.5 rounded accent-[#007AFF] cursor-pointer"
          />
        ),
      }),
      columnHelper.accessor("display_id", {
        header: "Mã việc",
        cell: (info) => {
          const t = info.row.original;
          return (
            <div className="flex items-center gap-1.5">
              <IssueKeyBadge displayId={t.display_id} onClick={() => setInspectTaskId(t.id)} />
              {t.is_demo && <DemoBadge />}
            </div>
          );
        },
      }),
      columnHelper.accessor("title", {
        header: "Công việc (Issue)",
        cell: (info) => {
          const t = info.row.original;
          return (
            <div className="min-w-[200px] max-w-md">
              <button
                type="button"
                onClick={() => setInspectTaskId(t.id)}
                className="text-left text-[13.5px] font-semibold text-slate-900 hover:text-[#007AFF] dark:text-slate-100 dark:hover:text-[#66B2FF] cursor-pointer"
              >
                {t.title}
              </button>
              {t.next_action && (
                <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">→ {t.next_action}</p>
              )}
              {t.requires_approval && (
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#FF3B30] dark:text-[#FF453A]">
                  <ShieldAlert className="h-3 w-3" />
                  Cần phê duyệt
                </span>
              )}
            </div>
          );
        },
      }),
      columnHelper.accessor("module", {
        header: "Phân hệ",
        cell: (info) => (
          <Badge className={MODULE_META[info.getValue()].colorClass}>
            {MODULE_META[info.getValue()].label}
          </Badge>
        ),
      }),
      columnHelper.accessor("priority", {
        header: "Ưu tiên",
        cell: (info) => (
          <span className="inline-flex items-center gap-1 text-xs font-semibold">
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
        header: "Trạng thái",
        cell: (info) => {
          const t = info.row.original;
          return (
            <Select
              aria-label={`Trạng thái của ${t.display_id}`}
              value={t.status}
              onChange={(e) => void handleStatusChange(t, e.target.value as TaskStatus)}
              className="h-8 w-36 text-xs"
            >
              {(Object.keys(STATUS_META) as TaskStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_META[st].label}
                </option>
              ))}
            </Select>
          );
        },
      }),
      columnHelper.accessor("due_at", {
        header: "Hạn chót",
        cell: (info) => {
          const t = info.row.original;
          const overdue = isTaskOverdue(t, todayKey, timezone);
          return (
            <span
              className={`text-xs tabular-nums ${
                overdue
                  ? "font-semibold text-[#FF3B30] dark:text-[#FF453A]"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {formatDateDisplay(t.due_at, { timezone, dateFormat })}
            </span>
          );
        },
      }),
      columnHelper.display({
        id: "actions",
        header: "Thao tác",
        cell: (info) => {
          const t = info.row.original;
          return (
            <div className="flex items-center gap-0.5">
              {!showArchived && t.status !== "DONE" && t.status !== "CANCELLED" && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7.5 w-7.5"
                  title="Đưa vào Trọng tâm hôm nay"
                  aria-label={`Đưa ${t.display_id} vào Trọng tâm hôm nay`}
                  onClick={() => void handleAddFocus(t)}
                >
                  <Target className="h-3.5 w-3.5 text-[#007AFF]" />
                </Button>
              )}
              <Button
                size="icon"
                variant="ghost"
                className="h-7.5 w-7.5"
                title="Chỉnh sửa đầy đủ"
                aria-label={`Chỉnh sửa ${t.display_id}`}
                onClick={() => {
                  setEditingTask(t);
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
                  title="Khôi phục"
                  aria-label={`Khôi phục ${t.display_id}`}
                  onClick={async () => {
                    await TaskRepository.restore(t.id);
                    toast.success(`Đã khôi phục ${t.display_id}.`);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#34C759]" />
                </Button>
              ) : (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7.5 w-7.5"
                  title="Lưu trữ (Xóa mềm)"
                  aria-label={`Lưu trữ ${t.display_id}`}
                  onClick={async () => {
                    await TaskRepository.archive(t.id);
                    toast.success(`Đã lưu trữ ${t.display_id}.`);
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
    [showArchived, todayKey, timezone, dateFormat, selectedIds, filteredTasks.length],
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
    { key: "OVERDUE", label: "Quá hạn" },
    { key: "DUE_TODAY", label: "Đến hạn hôm nay" },
    { key: "HIGH_PRIORITY", label: "Ưu tiên P0 / P1" },
    { key: "IN_PROGRESS", label: "Đang thực hiện" },
    { key: "NEEDS_APPROVAL", label: "Cần phê duyệt" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-50">
            Sổ Công việc — Master Task Registry
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Nhấn mã hoặc tiêu đề để mở <strong>Jira Issue Inspector</strong> • Chọn nhiều dòng để thao tác hàng loạt • Nhấn <kbd className="font-mono">C</kbd> tạo nhanh.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingTask(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Tạo công việc mới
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
                placeholder="Tìm mã việc (FIN-...), tiêu đề, bước tiếp theo..."
                className="pl-9"
              />
            </div>

            <Select aria-label="Lọc theo phân hệ" value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}>
              <option value="ALL">Tất cả phân hệ</option>
              {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
                <option key={m} value={m}>{MODULE_META[m].label}</option>
              ))}
            </Select>

            <Select aria-label="Lọc theo trạng thái" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">Tất cả trạng thái</option>
              {(Object.keys(STATUS_META) as TaskStatus[]).map((s) => (
                <option key={s} value={s}>{STATUS_META[s].label}</option>
              ))}
            </Select>

            <Select aria-label="Lọc theo ưu tiên" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
              <option value="ALL">Tất cả ưu tiên</option>
              {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </Select>

            <Select aria-label="Lọc theo góc phần tư Eisenhower" value={quadrantFilter} onChange={(e) => setQuadrantFilter(e.target.value)}>
              <option value="ALL">Mọi góc phần tư</option>
              {(["Q1", "Q2", "Q3", "Q4"] as EisenhowerQuadrant[]).map((q) => (
                <option key={q} value={q}>{q} — {QUADRANT_META[q].actionLabel}</option>
              ))}
            </Select>
          </div>

          {/* Jira Quick Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                Lọc nhanh:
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
                  Bỏ lọc nhanh
                </Button>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="tabular-nums">
                <strong>{filteredTasks.length}</strong> công việc
              </span>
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
                <span>Xem đã lưu trữ (BR-012)</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Jira Floating Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="tahoe-glass-strong flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#007AFF] dark:text-[#66B2FF]">
            Đã chọn {selectedIds.size} công việc
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={() => void handleBulkStatus("IN_PROGRESS")}>
              Chuyển Đang làm
            </Button>
            <Button size="sm" variant="outline" onClick={() => void handleBulkStatus("WAITING")}>
              Chuyển Đang chờ
            </Button>
            <Button size="sm" variant="outline" onClick={() => void handleBulkArchive()}>
              <Archive className="h-3.5 w-3.5" />
              Lưu trữ hàng loạt
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              Bỏ chọn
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
                title={showArchived ? "Không có công việc nào đã lưu trữ" : "Không tìm thấy công việc phù hợp"}
                description="Thử thay đổi bộ lọc hoặc nhập nhanh công việc bên dưới."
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
                      Tạo công việc mới
                    </Button>
                  )
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr
                      key={headerGroup.id}
                      className="border-b border-slate-900/[0.07] bg-slate-900/[0.025] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-400"
                    >
                      {headerGroup.headers.map((header) => (
                        <th key={header.id} className="px-3.5 py-3 whitespace-nowrap">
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
                        <td key={cell.id} className="px-3.5 py-2.5 align-middle">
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
                placeholder="Tạo nhanh kiểu Jira: nhập tiêu đề công việc rồi nhấn Enter..."
                className="flex-1 min-w-[200px] h-8 text-xs"
              />
              {moduleFilter === "ALL" && (
                <Select
                  aria-label="Phân hệ tạo nhanh"
                  value={effectiveInlineModule}
                  onChange={(e) => setInlineModuleOverride(e.target.value as TaskModule)}
                  className="w-36 h-8 text-xs"
                >
                  {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
                    <option key={m} value={m}>{MODULE_META[m].label}</option>
                  ))}
                </Select>
              )}
              <Button type="submit" size="sm" variant="secondary" disabled={inlineTitle.trim().length < 2}>
                Thêm nhanh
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
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Đang tải Sổ công việc...</div>}>
      <TasksContent />
    </Suspense>
  );
}
