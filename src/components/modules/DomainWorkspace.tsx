"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Edit3, Plus, Target, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ModuleEntry, Task } from "@/domain/entities/types";
import {
  isTaskActive,
  isTaskOpen,
  STATUS_META,
} from "@/domain/rules/taskRules";
import {
  FinanceRepository,
  ModuleEntryRepository,
  TaskRepository,
} from "@/lib/repositories";
import {
  useFinanceData,
  useKnowledgeNotes,
  useModuleEntries,
  useTasks,
  useUserProfile,
} from "@/hooks/usePersonalOS";
import {
  DEFAULT_TIMEZONE,
  formatDateDisplay,
  getDateKeyInTimezone,
} from "@/lib/dates";
import { formatMoney } from "@/lib/currency";
import { resolveAppLocale } from "@/lib/i18n";
import {
  AlertBanner,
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

export type DomainModuleKey = ModuleEntry["module"];

const DOMAIN_CONFIG: Record<
  DomainModuleKey,
  {
    title: string;
    subtitle: string;
    warning?: string;
    entryTypes: string[];
    defaultUnit: string;
    metricLabel: string;
    summaryLabel: (entries: ModuleEntry[]) => { label: string; value: string };
  }
> = {
  CAREER: {
    title: "Sự nghiệp — Career OS",
    subtitle: "Theo dõi kỹ năng IT Sales, chứng chỉ công nghệ & bảo mật, và cột mốc phát triển nghề nghiệp.",
    warning:
      "Quy tắc tách biệt dữ liệu công ty (BR-014): Chỉ ghi mục tiêu phát triển cá nhân và mô tả trừu tượng. Không lưu thông tin khách hàng, hợp đồng, giá thương mại hay tài liệu nội bộ công ty.",
    entryTypes: ["Kỹ năng / Chứng chỉ", "Cột mốc nghề nghiệp", "Phản hồi / Bài học"],
    defaultUnit: "%",
    metricLabel: "Tiến độ / Chỉ số",
    summaryLabel: (entries) => ({
      label: "Mục năng lực đang theo dõi",
      value: `${entries.filter((e) => e.status === "ACTIVE").length} mục`,
    }),
  },
  LEARNING: {
    title: "Học tập — Learning OS",
    subtitle: "Quản lý lộ trình an ninh mạng, khóa học, phiên tự học và tổng thời lượng học thực tế.",
    entryTypes: ["Phiên tự học", "Khóa học / Chuyên đề", "Chứng chỉ mục tiêu"],
    defaultUnit: "giờ",
    metricLabel: "Thời lượng (giờ)",
    summaryLabel: (entries) => {
      const hours = entries
        .filter((e) => (e.metric_unit ?? "").includes("giờ") && e.metric_value !== null)
        .reduce((s, e) => s + (e.metric_value ?? 0), 0);
      return { label: "Tổng giờ tự học đã ghi", value: `${Math.round(hours * 10) / 10} giờ` };
    },
  },
  HEALTH: {
    title: "Sức khỏe — Health OS",
    subtitle: "Nhật ký tập Gym, giấc ngủ và thể trạng (tự động tổng hợp sang Weekly Review).",
    entryTypes: ["Tập Gym", "Giấc ngủ", "Vận động khác", "Sức khỏe tinh thần"],
    defaultUnit: "buổi",
    metricLabel: "Giá trị (giờ ngủ / số buổi)",
    summaryLabel: (entries) => {
      const gyms = entries
        .filter((e) => e.entry_type.toLowerCase().includes("gym"))
        .reduce((s, e) => s + (e.metric_value ?? 1), 0);
      const sleeps = entries.filter(
        (e) => e.entry_type.toLowerCase().includes("ngủ") && e.metric_value !== null,
      );
      const avgSleep =
        sleeps.length > 0
          ? `${Math.round((sleeps.reduce((s, e) => s + (e.metric_value ?? 0), 0) / sleeps.length) * 10) / 10}h`
          : "Chưa có dữ liệu";
      return { label: "Gym đã ghi / Ngủ TB", value: `${gyms} buổi • ${avgSleep}` };
    },
  },
  LIFE: {
    title: "Cuộc sống — Life OS",
    subtitle: "Quản lý hành chính cá nhân & thói quen di chuyển (Chi phí đăng ký định kỳ đã được gộp đồng bộ trong Tài chính / Subscriptions).",
    entryTypes: ["Đăng ký định kỳ", "Hành chính cá nhân", "Thói quen / Di chuyển"],
    defaultUnit: "VND/tháng",
    metricLabel: "Chi phí ước tính (VND)",
    summaryLabel: (entries) => {
      const subTotal = entries
        .filter(
          (e) =>
            e.status === "ACTIVE" &&
            e.entry_type === "Đăng ký định kỳ" &&
            e.metric_value !== null,
        )
        .reduce((s, e) => s + Math.trunc(e.metric_value ?? 0), 0);
      return {
        label: "Đăng ký định kỳ đang hoạt động",
        value: subTotal > 0 ? `${formatMoney(subTotal)}/tháng` : "Chưa có dữ liệu",
      };
    },
  },
  GOLDCAR12: {
    title: "Dự án Trọng điểm — Flagship Project",
    subtitle: "Điều phối cột mốc phát hành, kiểm thử QA và đầu việc dự án trọng điểm.",
    entryTypes: ["Cột mốc phát hành", "Hạng mục QA / Kiểm thử", "Tính năng / Cải tiến"],
    defaultUnit: "%",
    metricLabel: "Hoàn thiện (%)",
    summaryLabel: (entries) => ({
      label: "Cột mốc đang chạy",
      value: `${entries.filter((e) => e.status === "ACTIVE").length} mục`,
    }),
  },
  PROJECTS: {
    title: "Không gian Dự án — Projects Hub",
    subtitle: "Quản lý các sáng kiến phụ, sản phẩm thương mại và nguồn thu nhập bổ sung.",
    entryTypes: ["Sáng kiến thu nhập phụ", "Thử nghiệm / MVP", "Cột mốc dự án"],
    defaultUnit: "%",
    metricLabel: "Tiến độ (%)",
    summaryLabel: (entries) => ({
      label: "Sáng kiến đang theo dõi",
      value: `${entries.filter((e) => e.status === "ACTIVE").length} mục`,
    }),
  },
};

export function DomainWorkspace({ module }: { module: DomainModuleKey }) {
  const cfg = DOMAIN_CONFIG[module];
  const profile = useUserProfile();
  const tasks = useTasks();
  const { goals } = useFinanceData();
  const notes = useKnowledgeNotes();
  const entries = useModuleEntries(module);

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const currency = profile?.currency ?? "VND";
  const appLocale = resolveAppLocale(profile?.locale);
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ModuleEntry | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [inspectTaskId, setInspectTaskId] = useState<string | null>(null);

  const moduleTasks = useMemo(
    () => tasks.filter((t) => isTaskActive(t) && t.module === module),
    [tasks, module],
  );
  const openTasks = moduleTasks.filter(isTaskOpen);
  const doneTasks = moduleTasks.filter((t) => t.status === "DONE");
  const moduleGoals = useMemo(() => goals.filter((g) => g.module === module), [goals, module]);
  const moduleNotes = useMemo(() => notes.filter((n) => n.module === module), [notes, module]);
  const metricSummary = cfg.summaryLabel(entries);

  const handleEntrySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const rawMetric = String(fd.get("metric_value") ?? "").trim();
    const metricValue = rawMetric ? Number(rawMetric) : null;
    if (rawMetric && (metricValue === null || Number.isNaN(metricValue))) {
      toast.error("Giá trị chỉ số phải là số hợp lệ.");
      return;
    }
    const payload = {
      module,
      entry_type: String(fd.get("entry_type") ?? cfg.entryTypes[0]),
      title: String(fd.get("title") ?? ""),
      detail: String(fd.get("detail") ?? "").trim() || null,
      entry_date: String(fd.get("entry_date") ?? todayKey),
      metric_value: metricValue,
      metric_unit: String(fd.get("metric_unit") ?? "").trim() || null,
      status: String(fd.get("status") ?? "ACTIVE") as ModuleEntry["status"],
      is_demo: editingEntry?.is_demo ?? false,
    };
    try {
      if (editingEntry) {
        await ModuleEntryRepository.update(editingEntry.id, payload);
        toast.success("Đã cập nhật bản ghi.");
      } else {
        await ModuleEntryRepository.create(payload);
        toast.success("Đã ghi nhận mục mới.");
      }
      setEditingEntry(null);
      setEntryModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể lưu bản ghi.");
    }
  };

  const handleGoalSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const target = Number(fd.get("target_value"));
    const current = Number(fd.get("current_value") || 0);
    if (!Number.isInteger(target) || target <= 0 || !Number.isInteger(current) || current < 0) {
      toast.error("Mục tiêu và hiện đạt phải là số nguyên hợp lệ.");
      return;
    }
    try {
      await FinanceRepository.createGoal({
        module,
        title: String(fd.get("title") ?? ""),
        target_value: target,
        current_value: current,
        unit: String(fd.get("unit") ?? cfg.defaultUnit),
        target_date: String(fd.get("target_date") ?? "").trim() || null,
        status: "ACTIVE",
        is_demo: false,
      });
      toast.success("Đã thêm mục tiêu phân hệ.");
      setGoalModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tạo mục tiêu.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {cfg.title}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {cfg.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setGoalModalOpen(true)}>
            <Target className="h-4 w-4" />
            Thêm mục tiêu
          </Button>
          <Button variant="outline" onClick={() => setEntryModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Ghi nhận mới
          </Button>
          <Button
            onClick={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Thêm công việc
          </Button>
        </div>
      </div>

      {cfg.warning && <AlertBanner tone="warning">{cfg.warning}</AlertBanner>}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-4 pb-4">
            <span className="text-xs text-slate-500">Công việc đang mở</span>
            <p className="mt-1 text-2xl font-bold tabular-nums">{openTasks.length}</p>
            <p className="text-[11px] text-slate-500">Đã xong: {doneTasks.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <span className="text-xs text-slate-500">{metricSummary.label}</span>
            <p className="mt-1 text-lg font-bold tabular-nums">{metricSummary.value}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <span className="text-xs text-slate-500">Mục tiêu phân hệ</span>
            <p className="mt-1 text-2xl font-bold tabular-nums">{moduleGoals.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <span className="text-xs text-slate-500">Ghi chú Kho tri thức</span>
            <p className="mt-1 text-2xl font-bold tabular-nums">{moduleNotes.length}</p>
            <Link href="/knowledge" className="text-[11px] text-indigo-600 hover:underline dark:text-indigo-400">
              Mở Kho tri thức →
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Domain Entries Tracker */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Nhật ký & Theo dõi chuyên biệt ({entries.length})</CardTitle>
              <CardDescription>Lưu bền vững cục bộ, tự động đồng bộ trong /sync FULL.</CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={() => setEntryModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Thêm
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {entries.length === 0 ? (
              <EmptyState
                title="Chưa có bản ghi nào"
                description="Ghi nhận tiến độ, phiên học, buổi tập, gói đăng ký hoặc cột mốc của phân hệ này."
              />
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-slate-900/[0.07] bg-white/60 p-3 backdrop-blur-md dark:border-white/[0.08] dark:bg-white/[0.04] space-y-1.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                          {entry.entry_type}
                        </Badge>
                        <Badge
                          className={
                            entry.status === "COMPLETED"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                              : entry.status === "CANCELLED"
                                ? "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                          }
                        >
                          {entry.status}
                        </Badge>
                        {entry.is_demo && <DemoBadge />}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {entry.title}
                      </p>
                      {entry.detail && <p className="text-slate-600 dark:text-slate-400">{entry.detail}</p>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => {
                          setEditingEntry(entry);
                          setEntryModalOpen(true);
                        }}
                        aria-label="Sửa bản ghi"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      {entry.status !== "COMPLETED" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={async () => {
                            await ModuleEntryRepository.updateStatus(entry.id, "COMPLETED");
                            toast.success("Đã đánh dấu hoàn thành.");
                          }}
                          aria-label="Đánh dấu hoàn thành"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={async () => {
                          await ModuleEntryRepository.remove(entry.id);
                          toast.success("Đã xóa bản ghi.");
                        }}
                        aria-label="Xóa bản ghi"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>Ngày: {formatDateDisplay(entry.entry_date, { timezone, dateFormat })}</span>
                    {entry.metric_value !== null && (
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {entry.metric_unit?.includes("VND") || entry.metric_unit?.includes("USD")
                          ? `${formatMoney(entry.metric_value, { currency: entry.metric_unit.includes("USD") ? "USD" : currency, locale: appLocale === "en" ? "en-US" : "vi-VN" })} (${entry.metric_unit})`
                          : `${entry.metric_value} ${entry.metric_unit ?? ""}`}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Linked Tasks & Goals */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Công việc thuộc phân hệ ({moduleTasks.length})</CardTitle>
                <CardDescription>Đồng bộ trực tiếp với Master Task Registry.</CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo việc
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {moduleTasks.length === 0 ? (
                <EmptyState title="Chưa có công việc nào" description="Tạo công việc mới để quản lý cùng Sổ công việc, Eisenhower và Kanban." />
              ) : (
                moduleTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-start justify-between gap-2 rounded-2xl border border-slate-900/[0.07] bg-white/60 p-3 backdrop-blur-md hover:border-[#007AFF]/40 transition-colors dark:border-white/[0.08] dark:bg-white/[0.04] text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PriorityIcon priority={t.priority} />
                        <IssueKeyBadge displayId={t.display_id} onClick={() => setInspectTaskId(t.id)} />
                        <Badge className={STATUS_META[t.status].colorClass}>{STATUS_META[t.status].label}</Badge>
                        {t.is_demo && <DemoBadge />}
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectTaskId(t.id)}
                        className="mt-1 text-left text-sm font-semibold text-slate-900 hover:text-[#007AFF] dark:text-slate-50 dark:hover:text-[#66B2FF] cursor-pointer"
                      >
                        {t.title}
                      </button>
                      <p className="text-[11px] text-slate-500">
                        Hạn: {formatDateDisplay(t.due_at, { timezone, dateFormat })}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => {
                          setEditingTask(t);
                          setTaskModalOpen(true);
                        }}
                        aria-label="Sửa công việc"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          try {
                            await TaskRepository.updateStatus(
                              t.id,
                              t.status === "NEW" ? "IN_PROGRESS" : "DONE",
                            );
                            toast.success("Đã cập nhật trạng thái.");
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "Không thể đổi trạng thái.");
                          }
                        }}
                      >
                        {t.status === "NEW" ? "Bắt đầu" : "Xong"}
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Mục tiêu & Ghi chú liên quan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {moduleGoals.length === 0 && moduleNotes.length === 0 ? (
                <p className="text-slate-500">Chưa có mục tiêu hoặc ghi chú tri thức nào gắn với phân hệ này.</p>
              ) : (
                <>
                  {moduleGoals.map((g) => {
                    const pct = g.target_value > 0 ? Math.min(100, Math.round((g.current_value / g.target_value) * 100)) : 0;
                    return (
                      <div key={g.id} className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{g.title}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="tabular-nums font-semibold">{pct}%</span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                await FinanceRepository.updateGoalProgress(g.id, g.current_value + 1);
                                toast.success("Đã tăng tiến độ +1.");
                              }}
                            >
                              +1
                            </Button>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-indigo-600" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {g.current_value} / {g.target_value} {g.unit}
                        </p>
                      </div>
                    );
                  })}
                  {moduleNotes.map((n) => (
                    <div key={n.id} className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-950">
                      <p className="font-semibold">{n.title}</p>
                      <p className="mt-0.5 text-slate-500 line-clamp-2">{n.content}</p>
                    </div>
                  ))}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal: Create / Edit Module Entry */}
      <Modal
        open={entryModalOpen}
        onClose={() => {
          setEntryModalOpen(false);
          setEditingEntry(null);
        }}
        title={editingEntry ? `Chỉnh sửa ghi nhận — ${cfg.title}` : `Ghi nhận mới — ${cfg.title}`}
      >
        {entryModalOpen && (
          <form key={editingEntry?.id ?? "new"} onSubmit={handleEntrySubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Loại mục</Label>
                <Select name="entry_type" defaultValue={editingEntry?.entry_type ?? cfg.entryTypes[0]}>
                  {cfg.entryTypes.map((et) => (
                    <option key={et} value={et}>{et}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Ngày ghi nhận</Label>
                <Input name="entry_date" type="date" defaultValue={editingEntry?.entry_date ?? todayKey} required />
              </div>
            </div>
            <div>
              <Label>Tiêu đề *</Label>
              <Input name="title" defaultValue={editingEntry?.title ?? ""} required />
            </div>
            <div>
              <Label>Chi tiết</Label>
              <Textarea name="detail" defaultValue={editingEntry?.detail ?? ""} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label>{cfg.metricLabel}</Label>
                <Input
                  name="metric_value"
                  type="number"
                  step="any"
                  defaultValue={editingEntry?.metric_value !== null && editingEntry?.metric_value !== undefined ? String(editingEntry.metric_value) : ""}
                  placeholder="Tùy chọn"
                />
              </div>
              <div>
                <Label>Đơn vị</Label>
                <Input name="metric_unit" defaultValue={editingEntry?.metric_unit ?? cfg.defaultUnit} />
              </div>
              <div>
                <Label>Trạng thái</Label>
                <Select name="status" defaultValue={editingEntry?.status ?? "ACTIVE"}>
                  <option value="ACTIVE">Đang hoạt động</option>
                  <option value="COMPLETED">Hoàn thành</option>
                  <option value="PAUSED">Tạm dừng</option>
                  <option value="CANCELLED">Đã hủy</option>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setEntryModalOpen(false);
                  setEditingEntry(null);
                }}
              >
                Hủy
              </Button>
              <Button type="submit">{editingEntry ? "Lưu thay đổi" : "Lưu ghi nhận"}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: New Module Goal */}
      <Modal open={goalModalOpen} onClose={() => setGoalModalOpen(false)} title={`Thêm mục tiêu — ${cfg.title}`}>
        <form onSubmit={handleGoalSubmit} className="space-y-3">
          <div>
            <Label>Tên mục tiêu *</Label>
            <Input name="title" required />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label>Mục tiêu *</Label>
              <Input name="target_value" type="number" min={1} required />
            </div>
            <div>
              <Label>Hiện đạt</Label>
              <Input name="current_value" type="number" min={0} defaultValue="0" />
            </div>
            <div>
              <Label>Đơn vị</Label>
              <Input name="unit" defaultValue={cfg.defaultUnit} required />
            </div>
          </div>
          <div>
            <Label>Ngày mục tiêu</Label>
            <Input name="target_date" type="date" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setGoalModalOpen(false)}>Hủy</Button>
            <Button type="submit">Lưu mục tiêu</Button>
          </div>
        </form>
      </Modal>

      <JiraIssueDrawer
        taskId={inspectTaskId}
        onClose={() => setInspectTaskId(null)}
        onOpenFullEdit={(task) => {
          setInspectTaskId(null);
          setEditingTask(task);
          setTaskModalOpen(true);
        }}
      />

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        task={editingTask}
        defaultModule={module}
      />
    </div>
  );
}
