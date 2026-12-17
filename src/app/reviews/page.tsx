"use client";

import React, { useMemo, useState } from "react";
import { CalendarCheck, CheckCircle2, Edit3, FileText, Save } from "lucide-react";
import { toast } from "sonner";
import type { WeeklyReview } from "@/domain/entities/types";
import { calculateFinanceSummary } from "@/domain/rules/financeRules";
import {
  calculateTaskMetrics,
  countTasksCompletedInRange,
} from "@/domain/rules/taskRules";
import { WeeklyReviewRepository } from "@/lib/repositories";
import {
  useFinanceData,
  useModuleEntries,
  useTasks,
  useUserProfile,
  useWeeklyReviews,
} from "@/hooks/usePersonalOS";
import {
  DEFAULT_TIMEZONE,
  formatDateDisplay,
  getDateKeyInTimezone,
  getWeekRange,
} from "@/lib/dates";
import { formatVnd, parseMoneyInput } from "@/lib/currency";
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
  Textarea,
} from "@/components/ui/primitives";

export default function WeeklyReviewPage() {
  const profile = useUserProfile();
  const tasks = useTasks();
  const reviews = useWeeklyReviews();
  const healthEntries = useModuleEntries("HEALTH");
  const { accounts, categories, transactions, budgets, debts } = useFinanceData();

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const currency = profile?.currency ?? "VND";
  const weekStartsOn = profile?.preferences.week_starts_on ?? 1;
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);
  const defaultRange = useMemo(
    () => getWeekRange(new Date(), timezone, weekStartsOn),
    [timezone, weekStartsOn],
  );

  const [editingReview, setEditingReview] = useState<WeeklyReview | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [weekStart, setWeekStart] = useState(defaultRange.weekStart);
  const [weekEnd, setWeekEnd] = useState(defaultRange.weekEnd);

  const calculatedFinance = useMemo(
    () =>
      calculateFinanceSummary({
        accounts,
        transactions,
        budgets,
        categories,
        debts,
        periodStart: weekStart,
        periodEnd: weekEnd,
      }),
    [accounts, transactions, budgets, categories, debts, weekStart, weekEnd],
  );

  const taskMetrics = useMemo(
    () => calculateTaskMetrics(tasks, todayKey, timezone),
    [tasks, todayKey, timezone],
  );
  const doneInWeekCount = useMemo(
    () => countTasksCompletedInRange(tasks, weekStart, weekEnd, timezone),
    [tasks, weekStart, weekEnd, timezone],
  );

  // Auto-derive logged Health OS stats in the selected week (never mutates manual input)
  const loggedHealth = useMemo(() => {
    const inWeek = healthEntries.filter(
      (e) => e.entry_date >= weekStart && e.entry_date <= weekEnd,
    );
    const gymCount = inWeek
      .filter((e) => e.entry_type.toLowerCase().includes("gym"))
      .reduce((sum, e) => sum + (e.metric_value ?? 1), 0);
    const sleepLogs = inWeek.filter(
      (e) => e.entry_type.toLowerCase().includes("ngủ") && e.metric_value !== null,
    );
    const avgSleep =
      sleepLogs.length > 0
        ? Math.round(
            (sleepLogs.reduce((sum, e) => sum + (e.metric_value ?? 0), 0) / sleepLogs.length) * 10,
          ) / 10
        : null;
    return { gymCount: inWeek.length > 0 ? gymCount : null, avgSleep };
  }, [healthEntries, weekStart, weekEnd]);

  const loadIntoForm = (rev: WeeklyReview) => {
    setEditingReview(rev);
    setWeekStart(rev.week_start);
    setWeekEnd(rev.week_end);
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast.info(`Đã nạp Review tuần ${rev.week_start} lên biểu mẫu để chỉnh sửa.`);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);

    const parseOptMoney = (name: string, label: string): number | null | "ERR" => {
      const raw = String(fd.get(name) ?? "").trim();
      if (!raw) return null;
      const val = parseMoneyInput(raw, currency);
      if (val === null) {
        toast.error(`${label} không hợp lệ (${currency}).`);
        return "ERR";
      }
      return val;
    };

    const repInc = parseOptMoney("reported_income", "Thu nhập tự báo cáo");
    if (repInc === "ERR") return;
    const repExp = parseOptMoney("reported_expenses", "Chi tiêu tự báo cáo");
    if (repExp === "ERR") return;
    const repAvail = parseOptMoney("reported_available_funds", "Quỹ khả dụng tự báo cáo");
    if (repAvail === "ERR") return;

    const sleepRaw = String(fd.get("average_sleep_hours") ?? "").trim();
    const avgSleep = sleepRaw ? Number(sleepRaw) : null;
    if (avgSleep !== null && (Number.isNaN(avgSleep) || avgSleep < 0 || avgSleep > 24)) {
      toast.error("Giờ ngủ trung bình phải từ 0 – 24.");
      return;
    }

    const gymRaw = String(fd.get("gym_sessions") ?? "").trim();
    const gymCount = gymRaw ? Number(gymRaw) : null;
    if (gymCount !== null && (!Number.isInteger(gymCount) || gymCount < 0 || gymCount > 21)) {
      toast.error("Số buổi gym phải là số nguyên 0 – 21.");
      return;
    }

    const priorities = ["prio1", "prio2", "prio3"]
      .map((k) => String(fd.get(k) ?? "").trim())
      .filter(Boolean);

    const optText = (name: string) => String(fd.get(name) ?? "").trim() || null;

    try {
      await WeeklyReviewRepository.saveReview({
        week_start: weekStart,
        week_end: weekEnd,
        reported_income: repInc,
        reported_expenses: repExp,
        reported_available_funds: repAvail,
        career_summary: optText("career_summary"),
        project_summary: optText("project_summary"),
        learning_summary: optText("learning_summary"),
        average_sleep_hours: avgSleep,
        gym_sessions: gymCount,
        mobility_summary: optText("mobility_summary"),
        achievements: optText("achievements"),
        obstacles: optText("obstacles"),
        risks: optText("risks"),
        lessons_learned: optText("lessons_learned"),
        next_week_priorities: priorities,
        proposed_budget_adjustments: optText("proposed_budget_adjustments"),
        proposed_schedule_adjustments: optText("proposed_schedule_adjustments"),
        is_demo: false,
      });
      setEditingReview(null);
      toast.success(
        `Đã lưu Weekly Review tuần ${formatDateDisplay(weekStart, { timezone, dateFormat })} → ${formatDateDisplay(weekEnd, { timezone, dateFormat })}.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể lưu Weekly Review.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Đánh giá tuần — Weekly Review
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Hỗ trợ nhập từng phần (AC-017) • Tách biệt số liệu tự động với tự báo cáo • Không tự động sửa lịch hay ngân sách (AC-019).
        </p>
      </div>

      {/* Auto-calculated snapshot */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Chỉ số tính tự động ({formatDateDisplay(weekStart, { timezone, dateFormat })} → {formatDateDisplay(weekEnd, { timezone, dateFormat })})
          </CardTitle>
          <CardDescription>
            Khớp trực tiếp với Sổ công việc, giao dịch CONFIRMED và nhật ký Health OS trong tuần (AC-018).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">Thu xác nhận</span>
              <p className="mt-1 font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {calculatedFinance.hasConfirmedTransactions
                  ? formatVnd(calculatedFinance.totalConfirmedIncome, { currency })
                  : "Chưa có dữ liệu"}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">Chi xác nhận</span>
              <p className="mt-1 font-bold tabular-nums text-red-600 dark:text-red-400">
                {calculatedFinance.hasConfirmedTransactions
                  ? formatVnd(calculatedFinance.totalConfirmedExpenses, { currency })
                  : "Chưa có dữ liệu"}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">Quỹ khả dụng</span>
              <p className="mt-1 font-bold tabular-nums">
                {formatVnd(calculatedFinance.totalAvailableFunds, { currency, fallback: "Chưa có dữ liệu" })}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">Xong tuần / Mở / Quá hạn</span>
              <p className="mt-1 font-bold tabular-nums">
                {doneInWeekCount} / {taskMetrics.openCount} / {taskMetrics.overdueCount}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">Health OS (Ngủ / Gym)</span>
              <p className="mt-1 font-bold tabular-nums">
                {loggedHealth.avgSleep !== null ? `${loggedHealth.avgSleep}h` : "—"} /{" "}
                {loggedHealth.gymCount !== null ? `${loggedHealth.gymCount}b` : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">Tỷ lệ hoàn thành</span>
              <p className="mt-1 font-bold tabular-nums">
                {taskMetrics.completionRate !== null ? `${taskMetrics.completionRate}%` : "Chưa có dữ liệu"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Form */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>
              {editingReview
                ? `Chỉnh sửa Review tuần ${formatDateDisplay(editingReview.week_start, { timezone, dateFormat })}`
                : "Biểu mẫu Check-in Tuần (Tự báo cáo & Tổng kết)"}
            </CardTitle>
            <CardDescription>Bỏ trống sẽ giữ nguyên &ldquo;Chưa có dữ liệu&rdquo;, không tự đổi thành 0.</CardDescription>
          </div>
          {editingReview && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingReview(null);
                setWeekStart(defaultRange.weekStart);
                setWeekEnd(defaultRange.weekEnd);
                setFormKey((k) => k + 1);
              }}
            >
              Tạo bản mới
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <form key={formKey} onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="wr-start">Bắt đầu tuần (Thứ 2)</Label>
                <Input id="wr-start" type="date" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="wr-end">Kết thúc tuần (Chủ nhật)</Label>
                <Input id="wr-end" type="date" value={weekEnd} onChange={(e) => setWeekEnd(e.target.value)} required />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-900/[0.07] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.04] space-y-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Số liệu tài chính tự báo cáo (tùy chọn — tách biệt với số tự động)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="wr-rep-inc">Thu nhập tự báo cáo (VND)</Label>
                  <Input id="wr-rep-inc" name="reported_income" defaultValue={editingReview?.reported_income ?? ""} placeholder="Để trống nếu chưa đối chiếu" />
                </div>
                <div>
                  <Label htmlFor="wr-rep-exp">Chi tiêu tự báo cáo (VND)</Label>
                  <Input id="wr-rep-exp" name="reported_expenses" defaultValue={editingReview?.reported_expenses ?? ""} placeholder="Để trống nếu chưa đối chiếu" />
                </div>
                <div>
                  <Label htmlFor="wr-rep-avail">Quỹ khả dụng tự báo cáo (VND)</Label>
                  <Input id="wr-rep-avail" name="reported_available_funds" defaultValue={editingReview?.reported_available_funds ?? ""} placeholder="Để trống nếu chưa đối chiếu" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="wr-career">Tiến độ Sự nghiệp / Chuyên môn</Label>
                <Textarea id="wr-career" name="career_summary" defaultValue={editingReview?.career_summary ?? ""} placeholder="Mô tả trừu tượng, không lưu mật công ty..." />
              </div>
              <div>
                <Label htmlFor="wr-project">Tiến độ Dự án</Label>
                <Textarea id="wr-project" name="project_summary" defaultValue={editingReview?.project_summary ?? ""} />
              </div>
              <div>
                <Label htmlFor="wr-learning">Tiến độ Học tập</Label>
                <Textarea id="wr-learning" name="learning_summary" defaultValue={editingReview?.learning_summary ?? ""} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="wr-sleep">Giấc ngủ trung bình (giờ/đêm)</Label>
                <Input id="wr-sleep" name="average_sleep_hours" type="number" step="0.5" min={0} max={24} defaultValue={editingReview?.average_sleep_hours ?? ""} placeholder="VD: 7.0" />
              </div>
              <div>
                <Label htmlFor="wr-gym">Số buổi tập Gym</Label>
                <Input id="wr-gym" name="gym_sessions" type="number" min={0} max={21} defaultValue={editingReview?.gym_sessions ?? ""} placeholder="VD: 3" />
              </div>
              <div>
                <Label htmlFor="wr-mobility">Thói quen di chuyển</Label>
                <Input id="wr-mobility" name="mobility_summary" defaultValue={editingReview?.mobility_summary ?? ""} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="wr-ach">Thành tựu chính</Label>
                <Textarea id="wr-ach" name="achievements" defaultValue={editingReview?.achievements ?? ""} />
              </div>
              <div>
                <Label htmlFor="wr-obs">Trở ngại chính</Label>
                <Textarea id="wr-obs" name="obstacles" defaultValue={editingReview?.obstacles ?? ""} />
              </div>
              <div>
                <Label htmlFor="wr-risks">Rủi ro cần chú ý</Label>
                <Textarea id="wr-risks" name="risks" defaultValue={editingReview?.risks ?? ""} />
              </div>
              <div>
                <Label htmlFor="wr-lessons">Bài học rút ra</Label>
                <Textarea id="wr-lessons" name="lessons_learned" defaultValue={editingReview?.lessons_learned ?? ""} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Tối đa 3 ưu tiên cho tuần tiếp theo</Label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <Input name="prio1" defaultValue={editingReview?.next_week_priorities[0] ?? ""} placeholder="Ưu tiên #1..." />
                <Input name="prio2" defaultValue={editingReview?.next_week_priorities[1] ?? ""} placeholder="Ưu tiên #2..." />
                <Input name="prio3" defaultValue={editingReview?.next_week_priorities[2] ?? ""} placeholder="Ưu tiên #3..." />
              </div>
            </div>

            <AlertBanner tone="info">
              Các đề xuất điều chỉnh ngân sách và lịch làm việc bên dưới chỉ được lưu làm khuyến nghị; hệ thống <strong>không tự động sửa ngân sách hay lịch</strong> (AC-019).
            </AlertBanner>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="wr-bgt-adj">Đề xuất điều chỉnh ngân sách</Label>
                <Textarea id="wr-bgt-adj" name="proposed_budget_adjustments" defaultValue={editingReview?.proposed_budget_adjustments ?? ""} />
              </div>
              <div>
                <Label htmlFor="wr-sch-adj">Đề xuất điều chỉnh lịch trình</Label>
                <Textarea id="wr-sch-adj" name="proposed_schedule_adjustments" defaultValue={editingReview?.proposed_schedule_adjustments ?? ""} />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit">
                <Save className="h-4 w-4" />
                Lưu Weekly Review
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4 text-indigo-500" />
            Lịch sử Weekly Review ({reviews.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {reviews.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck className="h-5 w-5" />}
              title="Chưa có bản ghi Weekly Review nào"
              description="Điền ít nhất một phần biểu mẫu phía trên và lưu lại để bắt đầu theo dõi theo tuần."
            />
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Tuần {formatDateDisplay(rev.week_start, { timezone, dateFormat })} →{" "}
                      {formatDateDisplay(rev.week_end, { timezone, dateFormat })}
                    </span>
                    {rev.is_demo && <DemoBadge />}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      Ngủ: {rev.average_sleep_hours !== null ? `${rev.average_sleep_hours}h` : "Chưa nhập"}
                    </Badge>
                    <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      Gym: {rev.gym_sessions !== null ? `${rev.gym_sessions} buổi` : "Chưa nhập"}
                    </Badge>
                    <Button size="sm" variant="outline" onClick={() => loadIntoForm(rev)}>
                      <Edit3 className="h-3.5 w-3.5" />
                      Sửa bản này
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-2xl border border-slate-900/[0.06] bg-white/55 p-3 dark:border-white/[0.08] dark:bg-white/[0.04]">
                  <div>
                    <p className="font-semibold text-slate-600 dark:text-slate-400">Tính tự động:</p>
                    <p className="tabular-nums mt-0.5">
                      Thu: {formatVnd(rev.calculated_income, { currency })} • Chi:{" "}
                      {formatVnd(rev.calculated_expenses, { currency })} • Khả dụng:{" "}
                      {formatVnd(rev.calculated_available_funds, { currency })}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-600 dark:text-slate-400">Tự báo cáo:</p>
                    <p className="tabular-nums mt-0.5">
                      Thu: {formatVnd(rev.reported_income, { currency })} • Chi:{" "}
                      {formatVnd(rev.reported_expenses, { currency })} • Khả dụng:{" "}
                      {formatVnd(rev.reported_available_funds, { currency })}
                    </p>
                  </div>
                </div>

                {rev.achievements && <p><strong>Thành tựu:</strong> {rev.achievements}</p>}
                {rev.obstacles && <p><strong>Trở ngại:</strong> {rev.obstacles}</p>}
                {rev.next_week_priorities.length > 0 && (
                  <div>
                    <strong>Ưu tiên tuần tới:</strong>
                    <ol className="list-decimal pl-5 mt-0.5 space-y-0.5">
                      {rev.next_week_priorities.map((p, i) => <li key={i}>{p}</li>)}
                    </ol>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
