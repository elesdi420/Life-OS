"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Edit3,
  FolderKanban,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { ModuleEntry, ProjectSpace, Task } from "@/domain/entities/types";
import {
  getStatusLabel,
  isTaskActive,
  isTaskOpen,
  STATUS_META,
} from "@/domain/rules/taskRules";
import {
  FinanceRepository,
  ModuleEntryRepository,
  ProjectRepository,
  TaskRepository,
} from "@/lib/repositories";
import {
  useFinanceData,
  useModuleEntries,
  useProjectSpaces,
  useTasks,
  useUserProfile,
} from "@/hooks/usePersonalOS";
import {
  DEFAULT_TIMEZONE,
  formatDateDisplay,
  getDateKeyInTimezone,
} from "@/lib/dates";
import { resolveAppLocale, tr } from "@/lib/i18n";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DemoBadge,
  EmptyState,
  Input,
  Label,
  Modal,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import {
  IssueKeyBadge,
  JiraIssueDrawer,
  PriorityIcon,
} from "@/components/tasks/JiraIssueDrawer";

const PROJECT_COLORS = [
  "#007AFF",
  "#34C759",
  "#5856D6",
  "#FF9500",
  "#FF3B30",
  "#30B0C7",
  "#AF52DE",
];

export default function ProjectsHubPage() {
  const profile = useUserProfile();
  const projects = useProjectSpaces();
  const tasks = useTasks();
  const { goals } = useFinanceData();
  const allEntries = useModuleEntries();

  const locale = resolveAppLocale(profile?.locale);
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);

  const [selectedProjectId, setSelectedProjectId] = useState<string>("ALL");
  const [showArchived, setShowArchived] = useState(false);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectSpace | null>(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [inspectTaskId, setInspectTaskId] = useState<string | null>(null);

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ModuleEntry | null>(null);

  const visibleProjects = useMemo(
    () =>
      projects.filter((p) =>
        showArchived ? p.status === "ARCHIVED" : p.status !== "ARCHIVED",
      ),
    [projects, showArchived],
  );

  const activeProject = useMemo(
    () =>
      selectedProjectId === "ALL"
        ? null
        : projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const projectTasks = useMemo(
    () =>
      tasks.filter((t) => {
        if (!isTaskActive(t)) return false;
        if (activeProject) return t.project_id === activeProject.id;
        return t.project_id != null || t.module === "PROJECTS" || t.module === "GOLDCAR12";
      }),
    [tasks, activeProject],
  );

  const projectEntries = useMemo(
    () =>
      allEntries.filter((e) => {
        if (activeProject) return e.project_id === activeProject.id;
        return e.project_id != null || e.module === "PROJECTS" || e.module === "GOLDCAR12";
      }),
    [allEntries, activeProject],
  );

  const projectGoals = useMemo(
    () =>
      goals.filter((g) => {
        if (activeProject) return g.project_id === activeProject.id;
        return g.project_id != null || g.module === "PROJECTS" || g.module === "GOLDCAR12";
      }),
    [goals, activeProject],
  );

  const handleSaveProject = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      code: String(fd.get("code") ?? "").toUpperCase(),
      name: String(fd.get("name") ?? ""),
      description: String(fd.get("description") ?? "").trim() || null,
      color: String(fd.get("color") ?? "#007AFF"),
      status: String(fd.get("status") ?? "ACTIVE") as ProjectSpace["status"],
      target_date: String(fd.get("target_date") ?? "").trim() || null,
      is_demo: editingProject?.is_demo ?? false,
    };
    try {
      if (editingProject) {
        await ProjectRepository.update(editingProject.id, payload);
        toast.success(tr(locale, "Đã cập nhật dự án.", "Project updated."));
      } else {
        const created = await ProjectRepository.create(payload);
        setSelectedProjectId(created.id);
        toast.success(
          tr(
            locale,
            `Đã tạo không gian dự án ${created.code}.`,
            `Project space ${created.code} created.`,
          ),
        );
      }
      setEditingProject(null);
      setProjectModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save project.");
    }
  };

  const handleSaveEntry = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const rawMetric = String(fd.get("metric_value") ?? "").trim();
    const metricValue = rawMetric ? Number(rawMetric) : null;
    if (rawMetric && (metricValue === null || Number.isNaN(metricValue))) {
      toast.error(tr(locale, "Giá trị phải là số hợp lệ.", "Metric value must be numeric."));
      return;
    }
    const payload = {
      module: "PROJECTS" as const,
      project_id: activeProject?.id ?? (String(fd.get("project_id") ?? "").trim() || null),
      entry_type: String(fd.get("entry_type") ?? "Milestone"),
      title: String(fd.get("title") ?? ""),
      detail: String(fd.get("detail") ?? "").trim() || null,
      entry_date: String(fd.get("entry_date") ?? todayKey),
      metric_value: metricValue,
      metric_unit: String(fd.get("metric_unit") ?? "%").trim() || null,
      status: String(fd.get("status") ?? "ACTIVE") as ModuleEntry["status"],
      is_demo: editingEntry?.is_demo ?? false,
    };
    try {
      if (editingEntry) {
        await ModuleEntryRepository.update(editingEntry.id, payload);
        toast.success(tr(locale, "Đã cập nhật cột mốc.", "Milestone updated."));
      } else {
        await ModuleEntryRepository.create(payload);
        toast.success(tr(locale, "Đã ghi nhận cột mốc mới.", "Milestone added."));
      }
      setEditingEntry(null);
      setEntryModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save milestone.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {tr(locale, "Không gian Dự án — Projects Hub", "Projects Hub")}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {tr(
              locale,
              "Tạo và điều phối không giới hạn các dự án sản phẩm, dịch vụ hoặc nguồn thu nhập bổ sung.",
              "Create and manage custom project spaces, release milestones, tasks, and targets.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={showArchived ? "secondary" : "outline"}
            onClick={() => setShowArchived((v) => !v)}
          >
            {showArchived
              ? tr(locale, "Đang xem lưu trữ", "Viewing Archived")
              : tr(locale, "Xem lưu trữ", "Archived")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {tr(locale, "Việc dự án", "New Project Task")}
          </Button>
          <Button
            onClick={() => {
              setEditingProject(null);
              setProjectModalOpen(true);
            }}
          >
            <FolderKanban className="h-4 w-4" />
            {tr(locale, "Tạo dự án mới", "New Project")}
          </Button>
        </div>
      </div>

      {/* Dynamic Project Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setSelectedProjectId("ALL")}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            selectedProjectId === "ALL"
              ? "border-[#007AFF] bg-[#007AFF]/[0.08] ring-2 ring-[#007AFF]/20"
              : "tahoe-glass border-slate-900/10 dark:border-white/10 hover:border-[#007AFF]/40"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {tr(locale, "Tổng quan", "All Spaces")}
          </p>
          <p className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
            {tr(locale, "Tất cả dự án", "All Projects")} ({visibleProjects.length})
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {projectTasks.filter(isTaskOpen).length} {tr(locale, "việc mở", "open tasks")}
          </p>
        </button>

        {visibleProjects.map((proj) => {
          const pTasks = tasks.filter((t) => isTaskActive(t) && t.project_id === proj.id);
          const doneCount = pTasks.filter((t) => t.status === "DONE").length;
          const pct = pTasks.length > 0 ? Math.round((doneCount / pTasks.length) * 100) : 0;
          const selected = selectedProjectId === proj.id;

          return (
            <div
              key={proj.id}
              onClick={() => setSelectedProjectId(proj.id)}
              className={`rounded-2xl border p-4 transition-all cursor-pointer ${
                selected
                  ? "border-[#007AFF] bg-[#007AFF]/[0.08] ring-2 ring-[#007AFF]/20"
                  : "tahoe-glass border-slate-900/10 dark:border-white/10 hover:border-[#007AFF]/40"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: proj.color }}
                  />
                  <Badge className="bg-slate-900/[0.06] text-slate-700 dark:bg-white/[0.1] dark:text-slate-200 font-mono text-[10px]">
                    {proj.code}
                  </Badge>
                  {proj.is_demo && <DemoBadge />}
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingProject(proj);
                    setProjectModalOpen(true);
                  }}
                  aria-label={`Edit ${proj.name}`}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {proj.name}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                {proj.description ?? tr(locale, "Chưa có mô tả", "No description")}
              </p>
              <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                <span>
                  {doneCount}/{pTasks.length} {tr(locale, "việc", "tasks")}
                </span>
                <span>{pct}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${pct}%`, backgroundColor: proj.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Split: Tasks & Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Milestones & Log */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>
                {activeProject
                  ? `${activeProject.code} — ${tr(locale, "Cột mốc & Nhật ký", "Milestones")}`
                  : tr(locale, "Cột mốc dự án", "Project Milestones")}
              </CardTitle>
              <CardDescription>
                {tr(locale, "Theo dõi tiến độ phát hành, QA và thử nghiệm.", "Release gates, QA, and sprint logs.")}
              </CardDescription>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditingEntry(null);
                setEntryModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {tr(locale, "Thêm cột mốc", "Add Milestone")}
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {projectEntries.length === 0 ? (
              <EmptyState
                icon={<FolderKanban className="h-5 w-5" />}
                title={tr(locale, "Chưa có cột mốc", "No milestones yet")}
                description={tr(
                  locale,
                  "Thêm cột mốc phát hành hoặc hạng mục kiểm thử đầu tiên cho dự án.",
                  "Add a release milestone or QA checkpoint to start tracking momentum.",
                )}
              />
            ) : (
              projectEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                          {entry.entry_type}
                        </Badge>
                        {entry.is_demo && <DemoBadge />}
                      </div>
                      <p className="mt-1 text-sm font-medium">{entry.title}</p>
                      {entry.detail && (
                        <p className="mt-0.5 text-xs text-slate-500">{entry.detail}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEditingEntry(entry);
                          setEntryModalOpen(true);
                        }}
                        aria-label="Edit milestone"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          await ModuleEntryRepository.updateStatus(
                            entry.id,
                            entry.status === "COMPLETED" ? "ACTIVE" : "COMPLETED",
                          );
                        }}
                        aria-label="Toggle milestone status"
                      >
                        <CheckCircle2
                          className={`h-4 w-4 ${entry.status === "COMPLETED" ? "text-emerald-600" : "text-slate-400"}`}
                        />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          await ModuleEntryRepository.remove(entry.id);
                          toast.success(tr(locale, "Đã xóa cột mốc.", "Milestone removed."));
                        }}
                        aria-label="Delete milestone"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>
                      {formatDateDisplay(entry.entry_date, { timezone, dateFormat, locale })}
                    </span>
                    {entry.metric_value !== null && (
                      <span className="font-semibold">
                        {entry.metric_value} {entry.metric_unit ?? ""}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Linked Tasks + Goals */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>
                {tr(locale, "Công việc dự án", "Project Tasks")} ({projectTasks.length})
              </CardTitle>
              <CardDescription>
                {tr(
                  locale,
                  "Nhấn vào công việc để mở bảng chi tiết Jira Drawer.",
                  "Click any item to open the Jira Slide-Over Issue Drawer.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {projectTasks.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  {tr(locale, "Chưa có công việc nào được gán vào dự án này.", "No tasks assigned to this project yet.")}
                </p>
              ) : (
                projectTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-900/[0.08] bg-white/60 p-3 hover:border-[#007AFF]/40 dark:border-white/[0.09] dark:bg-white/[0.03] transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PriorityIcon priority={t.priority} />
                        <IssueKeyBadge displayId={t.display_id} onClick={() => setInspectTaskId(t.id)} />
                        <Badge className={STATUS_META[t.status].colorClass}>
                          {getStatusLabel(t.status, locale)}
                        </Badge>
                        {t.is_demo && <DemoBadge />}
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectTaskId(t.id)}
                        className="text-left text-sm font-medium hover:text-[#007AFF] cursor-pointer"
                      >
                        {t.title}
                      </button>
                    </div>
                    {t.status !== "DONE" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          try {
                            await TaskRepository.updateStatus(t.id, "DONE");
                            toast.success(`${t.display_id} → DONE`);
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "Failed.");
                          }
                        }}
                      >
                        DONE
                      </Button>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-4 w-4 text-emerald-500" />
                {tr(locale, "Mục tiêu dự án", "Project Targets")} ({projectGoals.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {projectGoals.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {tr(locale, "Chưa có mục tiêu định lượng nào cho dự án này.", "No quantitative goals linked to this project yet.")}
                </p>
              ) : (
                projectGoals.map((goal) => {
                  const pct = Math.min(100, Math.round((goal.current_value / goal.target_value) * 100));
                  return (
                    <div
                      key={goal.id}
                      className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{goal.title}</span>
                        <span className="text-xs font-bold tabular-nums">{pct}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between items-center text-[11px] text-slate-500 tabular-nums">
                        <span>
                          {goal.current_value} / {goal.target_value} {goal.unit}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            await FinanceRepository.updateGoalProgress(
                              goal.id,
                              Math.min(goal.target_value, goal.current_value + Math.max(1, Math.round(goal.target_value * 0.1))),
                            );
                          }}
                        >
                          +10%
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Create / Edit Project Modal */}
      <Modal
        open={projectModalOpen}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
        }}
        title={
          editingProject
            ? tr(locale, `Sửa dự án ${editingProject.code}`, `Edit Project ${editingProject.code}`)
            : tr(locale, "Tạo Không gian Dự án mới", "Create Project Space")
        }
      >
        <form onSubmit={handleSaveProject} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label htmlFor="proj-code">{tr(locale, "Mã viết tắt *", "Code *")}</Label>
              <Input
                id="proj-code"
                name="code"
                required
                defaultValue={editingProject?.code ?? ""}
                placeholder="SAAS"
                maxLength={12}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="proj-name">{tr(locale, "Tên dự án *", "Project Name *")}</Label>
              <Input
                id="proj-name"
                name="name"
                required
                defaultValue={editingProject?.name ?? ""}
                placeholder={tr(locale, "VD: SaaS MVP v1.0", "e.g., Flagship SaaS MVP")}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="proj-desc">{tr(locale, "Mô tả mục tiêu", "Description")}</Label>
            <Textarea
              id="proj-desc"
              name="description"
              defaultValue={editingProject?.description ?? ""}
              placeholder={tr(locale, "Phạm vi và mục tiêu đầu ra...", "Scope, deliverables, and revenue target...")}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label htmlFor="proj-color">{tr(locale, "Màu nhận diện", "Color")}</Label>
              <Select id="proj-color" name="color" defaultValue={editingProject?.color ?? PROJECT_COLORS[0]}>
                {PROJECT_COLORS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="proj-status">{tr(locale, "Trạng thái", "Status")}</Label>
              <Select id="proj-status" name="status" defaultValue={editingProject?.status ?? "ACTIVE"}>
                <option value="ACTIVE">ACTIVE</option>
                <option value="PAUSED">PAUSED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="proj-target">{tr(locale, "Hạn mục tiêu", "Target Date")}</Label>
              <Input id="proj-target" name="target_date" type="date" defaultValue={editingProject?.target_date ?? ""} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setProjectModalOpen(false)}>
              {tr(locale, "Hủy", "Cancel")}
            </Button>
            <Button type="submit">
              {editingProject ? tr(locale, "Lưu thay đổi", "Save Changes") : tr(locale, "Tạo dự án", "Create Project")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Milestone Entry Modal */}
      <Modal
        open={entryModalOpen}
        onClose={() => {
          setEntryModalOpen(false);
          setEditingEntry(null);
        }}
        title={
          editingEntry
            ? tr(locale, "Chỉnh sửa cột mốc", "Edit Milestone")
            : tr(locale, "Thêm cột mốc dự án", "Add Project Milestone")
        }
      >
        <form onSubmit={handleSaveEntry} className="space-y-3">
          {!activeProject && visibleProjects.length > 0 && (
            <div>
              <Label htmlFor="ms-proj">{tr(locale, "Thuộc dự án", "Project Space")}</Label>
              <Select id="ms-proj" name="project_id" defaultValue={editingEntry?.project_id ?? ""}>
                <option value="">{tr(locale, "Chung", "General")}</option>
                {visibleProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.code}] {p.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ms-type">{tr(locale, "Loại", "Type")}</Label>
              <Input
                id="ms-type"
                name="entry_type"
                required
                defaultValue={editingEntry?.entry_type ?? tr(locale, "Cột mốc phát hành", "Release Milestone")}
              />
            </div>
            <div>
              <Label htmlFor="ms-date">{tr(locale, "Ngày", "Date")}</Label>
              <Input id="ms-date" name="entry_date" type="date" required defaultValue={editingEntry?.entry_date ?? todayKey} />
            </div>
          </div>
          <div>
            <Label htmlFor="ms-title">{tr(locale, "Tiêu đề *", "Title *")}</Label>
            <Input id="ms-title" name="title" required defaultValue={editingEntry?.title ?? ""} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ms-val">{tr(locale, "Tiến độ", "Progress")}</Label>
              <Input id="ms-val" name="metric_value" type="number" step="any" defaultValue={editingEntry?.metric_value ?? ""} />
            </div>
            <div>
              <Label htmlFor="ms-unit">{tr(locale, "Đơn vị", "Unit")}</Label>
              <Input id="ms-unit" name="metric_unit" defaultValue={editingEntry?.metric_unit ?? "%"} />
            </div>
          </div>
          <div>
            <Label htmlFor="ms-detail">{tr(locale, "Chi tiết", "Details")}</Label>
            <Textarea id="ms-detail" name="detail" defaultValue={editingEntry?.detail ?? ""} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEntryModalOpen(false)}>
              {tr(locale, "Hủy", "Cancel")}
            </Button>
            <Button type="submit">{tr(locale, "Lưu cột mốc", "Save Milestone")}</Button>
          </div>
        </form>
      </Modal>

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        task={editingTask}
        defaultModule="PROJECTS"
        defaultProjectId={activeProject?.id ?? null}
      />

      <JiraIssueDrawer
        taskId={inspectTaskId}
        onClose={() => setInspectTaskId(null)}
        onOpenFullEdit={(task) => {
          setEditingTask(task);
          setTaskModalOpen(true);
        }}
      />
    </div>
  );
}
