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
import { resolveAppLocale, tr } from "@/lib/i18n";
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
import { formatMoneyForInput, formatVnd, parseMoneyInput } from "@/lib/currency";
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

  const locale = resolveAppLocale(profile?.locale);
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const profileCurrency = (profile?.currency ?? "VND").toUpperCase();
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

  const displayCurrency = useMemo(() => {
    const activeCurrencies = accounts
      .filter((a) => a.archived_at === null)
      .map((a) => (a.currency || "VND").toUpperCase());
    if (activeCurrencies.includes(profileCurrency)) return profileCurrency;
    return activeCurrencies[0] ?? profileCurrency;
  }, [accounts, profileCurrency]);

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
        currency: displayCurrency,
      }),
    [accounts, transactions, budgets, categories, debts, weekStart, weekEnd, displayCurrency],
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
      (e) =>
        (e.entry_type.toLowerCase().includes("ngủ") ||
          e.entry_type.toLowerCase().includes("sleep")) &&
        e.metric_value !== null,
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
    toast.info(
      t(
        `Đã nạp Review tuần ${rev.week_start} lên biểu mẫu để chỉnh sửa.`,
        `Loaded review for week ${rev.week_start} into form.`,
      ),
    );
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);

    const parseOptMoney = (name: string, label: string): number | null | "ERR" => {
      const raw = String(fd.get(name) ?? "").trim();
      if (!raw) return null;
      const val = parseMoneyInput(raw, displayCurrency);
      if (val === null) {
        toast.error(t(`${label} không hợp lệ (${displayCurrency}).`, `Invalid ${label} (${displayCurrency}).`));
        return "ERR";
      }
      return val;
    };

    const repInc = parseOptMoney("reported_income", t("Thu nhập tự báo cáo", "Reported income"));
    if (repInc === "ERR") return;
    const repExp = parseOptMoney("reported_expenses", t("Chi tiêu tự báo cáo", "Reported expenses"));
    if (repExp === "ERR") return;
    const repAvail = parseOptMoney("reported_available_funds", t("Quỹ khả dụng tự báo cáo", "Reported available funds"));
    if (repAvail === "ERR") return;

    const sleepRaw = String(fd.get("average_sleep_hours") ?? "").trim();
    const avgSleep = sleepRaw ? Number(sleepRaw) : null;
    if (avgSleep !== null && (Number.isNaN(avgSleep) || avgSleep < 0 || avgSleep > 24)) {
      toast.error(t("Giờ ngủ trung bình phải từ 0 – 24.", "Average sleep must be between 0 and 24 hours."));
      return;
    }

    const gymRaw = String(fd.get("gym_sessions") ?? "").trim();
    const gymCount = gymRaw ? Number(gymRaw) : null;
    if (gymCount !== null && (!Number.isInteger(gymCount) || gymCount < 0 || gymCount > 21)) {
      toast.error(t("Số buổi gym phải là số nguyên 0 – 21.", "Gym sessions must be an integer from 0 to 21."));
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
        t(
          `Đã lưu Weekly Review tuần ${formatDateDisplay(weekStart, { timezone, dateFormat, locale: profile?.locale })} → ${formatDateDisplay(weekEnd, { timezone, dateFormat, locale: profile?.locale })}.`,
          `Saved Weekly Review (${formatDateDisplay(weekStart, { timezone, dateFormat, locale: profile?.locale })} → ${formatDateDisplay(weekEnd, { timezone, dateFormat, locale: profile?.locale })}).`,
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể lưu Weekly Review.", "Could not save Weekly Review."));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t("Đánh giá tuần — Weekly Review", "Weekly Review")}
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          {t(
            "Hỗ trợ nhập từng phần (AC-017) • Tách biệt số liệu tự động với tự báo cáo • Không tự động sửa lịch hay ngân sách (AC-019).",
            "Supports partial check-ins (AC-017) • Separates auto-calculated records from self-reported values • Never auto-mutates budgets or calendars (AC-019).",
          )}
        </p>
      </div>

      {/* Auto-calculated snapshot */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {t("Chỉ số tính tự động", "Auto-Calculated Snapshot")} (
            {formatDateDisplay(weekStart, { timezone, dateFormat, locale: profile?.locale })} →{" "}
            {formatDateDisplay(weekEnd, { timezone, dateFormat, locale: profile?.locale })})
          </CardTitle>
          <CardDescription>
            {t(
              `Khớp trực tiếp với Sổ công việc, giao dịch CONFIRMED (${displayCurrency}) và nhật ký Health OS trong tuần (AC-018).`,
              `Derived directly from Master Task Registry, CONFIRMED transactions (${displayCurrency}), and Health logs this week (AC-018).`,
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">{t("Thu xác nhận", "Confirmed Income")}</span>
              <p className="mt-1 font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {calculatedFinance.hasConfirmedTransactions
                  ? formatVnd(calculatedFinance.totalConfirmedIncome, { currency: displayCurrency, locale: profile?.locale })
                  : t("Chưa có dữ liệu", "No data")}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">{t("Chi xác nhận", "Confirmed Expenses")}</span>
              <p className="mt-1 font-bold tabular-nums text-red-600 dark:text-red-400">
                {calculatedFinance.hasConfirmedTransactions
                  ? formatVnd(calculatedFinance.totalConfirmedExpenses, { currency: displayCurrency, locale: profile?.locale })
                  : t("Chưa có dữ liệu", "No data")}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">{t("Quỹ khả dụng", `Available (${displayCurrency})`)}</span>
              <p className="mt-1 font-bold tabular-nums">
                {formatVnd(calculatedFinance.totalAvailableFunds, {
                  currency: displayCurrency,
                  locale: profile?.locale,
                  fallback: t("Chưa có dữ liệu", "No data"),
                })}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">{t("Xong tuần / Mở / Quá hạn", "Done / Open / Overdue")}</span>
              <p className="mt-1 font-bold tabular-nums">
                {doneInWeekCount} / {taskMetrics.openCount} / {taskMetrics.overdueCount}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">{t("Health OS (Ngủ / Gym)", "Health (Sleep / Gym)")}</span>
              <p className="mt-1 font-bold tabular-nums">
                {loggedHealth.avgSleep !== null ? `${loggedHealth.avgSleep}h` : "—"} /{" "}
                {loggedHealth.gymCount !== null ? `${loggedHealth.gymCount}${t("b", "x")}` : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <span className="text-slate-500">{t("Tỷ lệ hoàn thành", "Completion Rate")}</span>
              <p className="mt-1 font-bold tabular-nums">
                {taskMetrics.completionRate !== null ? `${taskMetrics.completionRate}%` : t("Chưa có dữ liệu", "No data")}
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
                ? t(
                    `Chỉnh sửa Review tuần ${formatDateDisplay(editingReview.week_start, { timezone, dateFormat, locale: profile?.locale })}`,
                    `Edit Review for Week ${formatDateDisplay(editingReview.week_start, { timezone, dateFormat, locale: profile?.locale })}`,
                  )
                : t(
                    "Biểu mẫu Check-in Tuần (Tự báo cáo & Tổng kết)",
                    "Weekly Check-in Form (Self-Reported & Summary)",
                  )}
            </CardTitle>
            <CardDescription>
              {t(
                'Bỏ trống sẽ giữ nguyên "Chưa có dữ liệu", không tự đổi thành 0.',
                'Empty fields stay "No data" and are never silently converted to 0 (BR-016).',
              )}
            </CardDescription>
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
              {t("Tạo bản mới", "New Review")}
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <form key={formKey} onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="wr-start">
                  {weekStartsOn === 0
                    ? t("Bắt đầu tuần (Chủ nhật)", "Week Start (Sunday)")
                    : t("Bắt đầu tuần (Thứ 2)", "Week Start (Monday)")}
                </Label>
                <Input id="wr-start" type="date" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="wr-end">
                  {weekStartsOn === 0
                    ? t("Kết thúc tuần (Thứ 7)", "Week End (Saturday)")
                    : t("Kết thúc tuần (Chủ nhật)", "Week End (Sunday)")}
                </Label>
                <Input id="wr-end" type="date" value={weekEnd} onChange={(e) => setWeekEnd(e.target.value)} required />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-900/[0.07] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.04] space-y-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t(
                  "Số liệu tài chính tự báo cáo (tùy chọn — tách biệt với số tự động)",
                  "Self-reported financial figures (optional — kept separate from ledger calculations)",
                )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="wr-rep-inc">{t("Thu nhập tự báo cáo", "Reported Income")} ({displayCurrency})</Label>
                  <Input
                    id="wr-rep-inc"
                    name="reported_income"
                    defaultValue={editingReview ? formatMoneyForInput(editingReview.reported_income, displayCurrency) : ""}
                    placeholder={t("Để trống nếu chưa đối chiếu", "Leave blank if unreconciled")}
                  />
                </div>
                <div>
                  <Label htmlFor="wr-rep-exp">{t("Chi tiêu tự báo cáo", "Reported Expenses")} ({displayCurrency})</Label>
                  <Input
                    id="wr-rep-exp"
                    name="reported_expenses"
                    defaultValue={editingReview ? formatMoneyForInput(editingReview.reported_expenses, displayCurrency) : ""}
                    placeholder={t("Để trống nếu chưa đối chiếu", "Leave blank if unreconciled")}
                  />
                </div>
                <div>
                  <Label htmlFor="wr-rep-avail">{t("Quỹ khả dụng tự báo cáo", "Reported Available Funds")} ({displayCurrency})</Label>
                  <Input
                    id="wr-rep-avail"
                    name="reported_available_funds"
                    defaultValue={editingReview ? formatMoneyForInput(editingReview.reported_available_funds, displayCurrency) : ""}
                    placeholder={t("Để trống nếu chưa đối chiếu", "Leave blank if unreconciled")}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="wr-career">{t("Tiến độ Sự nghiệp / Chuyên môn", "Career / Work Progress")}</Label>
                <Textarea
                  id="wr-career"
                  name="career_summary"
                  defaultValue={editingReview?.career_summary ?? ""}
                  placeholder={t("Mô tả trừu tượng, không lưu mật công ty...", "Abstract summary — no confidential employer data...")}
                />
              </div>
              <div>
                <Label htmlFor="wr-project">{t("Tiến độ Dự án", "Projects Progress")}</Label>
                <Textarea id="wr-project" name="project_summary" defaultValue={editingReview?.project_summary ?? ""} />
              </div>
              <div>
                <Label htmlFor="wr-learning">{t("Tiến độ Học tập", "Learning Progress")}</Label>
                <Textarea id="wr-learning" name="learning_summary" defaultValue={editingReview?.learning_summary ?? ""} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="wr-sleep">{t("Giấc ngủ trung bình (giờ/đêm)", "Average Sleep (hrs/night)")}</Label>
                <Input id="wr-sleep" name="average_sleep_hours" type="number" step="0.5" min={0} max={24} defaultValue={editingReview?.average_sleep_hours ?? ""} placeholder={t("VD: 7.0", "e.g. 7.0")} />
              </div>
              <div>
                <Label htmlFor="wr-gym">{t("Số buổi tập Gym", "Gym Sessions")}</Label>
                <Input id="wr-gym" name="gym_sessions" type="number" min={0} max={21} defaultValue={editingReview?.gym_sessions ?? ""} placeholder={t("VD: 3", "e.g. 3")} />
              </div>
              <div>
                <Label htmlFor="wr-mobility">{t("Thói quen di chuyển", "Mobility / Commute")}</Label>
                <Input id="wr-mobility" name="mobility_summary" defaultValue={editingReview?.mobility_summary ?? ""} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="wr-ach">{t("Thành tựu chính", "Key Achievements")}</Label>
                <Textarea id="wr-ach" name="achievements" defaultValue={editingReview?.achievements ?? ""} />
              </div>
              <div>
                <Label htmlFor="wr-obs">{t("Trở ngại chính", "Main Obstacles")}</Label>
                <Textarea id="wr-obs" name="obstacles" defaultValue={editingReview?.obstacles ?? ""} />
              </div>
              <div>
                <Label htmlFor="wr-risks">{t("Rủi ro cần chú ý", "Risks to Watch")}</Label>
                <Textarea id="wr-risks" name="risks" defaultValue={editingReview?.risks ?? ""} />
              </div>
              <div>
                <Label htmlFor="wr-lessons">{t("Bài học rút ra", "Lessons Learned")}</Label>
                <Textarea id="wr-lessons" name="lessons_learned" defaultValue={editingReview?.lessons_learned ?? ""} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>{t("Tối đa 3 ưu tiên cho tuần tiếp theo", "Up to 3 Priorities for Next Week")}</Label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <Input name="prio1" defaultValue={editingReview?.next_week_priorities[0] ?? ""} placeholder={t("Ưu tiên #1...", "Priority #1...")} />
                <Input name="prio2" defaultValue={editingReview?.next_week_priorities[1] ?? ""} placeholder={t("Ưu tiên #2...", "Priority #2...")} />
                <Input name="prio3" defaultValue={editingReview?.next_week_priorities[2] ?? ""} placeholder={t("Ưu tiên #3...", "Priority #3...")} />
              </div>
            </div>

            <AlertBanner tone="info">
              {locale === "en" ? (
                <>
                  Proposed budget and schedule adjustments below are saved as recommendations only — the system <strong>never automatically modifies budgets or calendars</strong> (AC-019).
                </>
              ) : (
                <>
                  Các đề xuất điều chỉnh ngân sách và lịch làm việc bên dưới chỉ được lưu làm khuyến nghị; hệ thống <strong>không tự động sửa ngân sách hay lịch</strong> (AC-019).
                </>
              )}
            </AlertBanner>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="wr-bgt-adj">{t("Đề xuất điều chỉnh ngân sách", "Proposed Budget Adjustments")}</Label>
                <Textarea id="wr-bgt-adj" name="proposed_budget_adjustments" defaultValue={editingReview?.proposed_budget_adjustments ?? ""} />
              </div>
              <div>
                <Label htmlFor="wr-sch-adj">{t("Đề xuất điều chỉnh lịch trình", "Proposed Schedule Adjustments")}</Label>
                <Textarea id="wr-sch-adj" name="proposed_schedule_adjustments" defaultValue={editingReview?.proposed_schedule_adjustments ?? ""} />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit">
                <Save className="h-4 w-4" />
                {t("Lưu Weekly Review", "Save Weekly Review")}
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
            {t(`Lịch sử Weekly Review (${reviews.length})`, `Weekly Review History (${reviews.length})`)}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {reviews.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck className="h-5 w-5" />}
              title={t("Chưa có bản ghi Weekly Review nào", "No weekly reviews yet")}
              description={t(
                "Điền ít nhất một phần biểu mẫu phía trên và lưu lại để bắt đầu theo dõi theo tuần.",
                "Complete any section above and save to begin your weekly review log.",
              )}
            />
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {t("Tuần", "Week")}{" "}
                      {formatDateDisplay(rev.week_start, { timezone, dateFormat, locale: profile?.locale })} →{" "}
                      {formatDateDisplay(rev.week_end, { timezone, dateFormat, locale: profile?.locale })}
                    </span>
                    {rev.is_demo && <DemoBadge />}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {t("Ngủ:", "Sleep:")} {rev.average_sleep_hours !== null ? `${rev.average_sleep_hours}h` : t("Chưa nhập", "Not set")}
                    </Badge>
                    <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      Gym: {rev.gym_sessions !== null ? `${rev.gym_sessions} ${t("buổi", "sessions")}` : t("Chưa nhập", "Not set")}
                    </Badge>
                    <Button size="sm" variant="outline" onClick={() => loadIntoForm(rev)}>
                      <Edit3 className="h-3.5 w-3.5" />
                      {t("Sửa bản này", "Edit")}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-2xl border border-slate-900/[0.06] bg-white/55 p-3 dark:border-white/[0.08] dark:bg-white/[0.04]">
                  <div>
                    <p className="font-semibold text-slate-600 dark:text-slate-400">{t("Tính tự động:", "Calculated:")}</p>
                    <p className="tabular-nums mt-0.5">
                      {t("Thu:", "In:")} {formatVnd(rev.calculated_income, { currency: displayCurrency, locale: profile?.locale })} •{" "}
                      {t("Chi:", "Out:")} {formatVnd(rev.calculated_expenses, { currency: displayCurrency, locale: profile?.locale })} •{" "}
                      {t("Khả dụng:", "Avail:")} {formatVnd(rev.calculated_available_funds, { currency: displayCurrency, locale: profile?.locale })}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-600 dark:text-slate-400">{t("Tự báo cáo:", "Self-reported:")}</p>
                    <p className="tabular-nums mt-0.5">
                      {t("Thu:", "In:")} {formatVnd(rev.reported_income, { currency: displayCurrency, locale: profile?.locale })} •{" "}
                      {t("Chi:", "Out:")} {formatVnd(rev.reported_expenses, { currency: displayCurrency, locale: profile?.locale })} •{" "}
                      {t("Khả dụng:", "Avail:")} {formatVnd(rev.reported_available_funds, { currency: displayCurrency, locale: profile?.locale })}
                    </p>
                  </div>
                </div>

                {rev.achievements && <p><strong>{t("Thành tựu:", "Achievements:")}</strong> {rev.achievements}</p>}
                {rev.obstacles && <p><strong>{t("Trở ngại:", "Obstacles:")}</strong> {rev.obstacles}</p>}
                {rev.next_week_priorities.length > 0 && (
                  <div>
                    <strong>{t("Ưu tiên tuần tới:", "Next Week Priorities:")}</strong>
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
