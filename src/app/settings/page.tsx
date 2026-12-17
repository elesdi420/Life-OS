"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Database, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import type {
  TaskModule,
  TaskPriority,
  ThemePreference,
  UserProfile,
} from "@/domain/entities/types";
import { MODULE_META, PRIORITY_META } from "@/domain/rules/taskRules";
import { SettingsRepository, WorkspaceRepository } from "@/lib/repositories";
import { useUserProfile } from "@/hooks/usePersonalOS";
import { useTheme } from "@/components/layout/ThemeProvider";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Modal,
  Select,
} from "@/components/ui/primitives";

const WEEKDAYS = [
  { id: 1, label: "T2" },
  { id: 2, label: "T3" },
  { id: 3, label: "T4" },
  { id: 4, label: "T5" },
  { id: 5, label: "T6" },
  { id: 6, label: "T7" },
  { id: 7, label: "CN" },
];

function SettingsForm({ profile }: { profile: UserProfile }) {
  const { setTheme } = useTheme();

  const [displayName, setDisplayName] = useState(profile.display_name);
  const [email, setEmail] = useState(profile.email ?? "");
  const [timezone, setTimezone] = useState(profile.timezone);
  const [locale, setLocale] = useState(profile.locale);
  const [currency, setCurrency] = useState(profile.currency);
  const [workDays, setWorkDays] = useState<number[]>(profile.working_schedule.days);
  const [startTime, setStartTime] = useState(profile.working_schedule.start_time);
  const [endTime, setEndTime] = useState(profile.working_schedule.end_time);
  const [themePref, setThemePref] = useState<ThemePreference>(profile.preferences.theme);
  const [dateFormat, setDateFormat] = useState<"DD/MM/YYYY" | "YYYY-MM-DD">(
    profile.preferences.date_format,
  );
  const [timeFormat, setTimeFormat] = useState<"24h" | "12h">(
    profile.preferences.time_format,
  );
  const [weekStartsOn, setWeekStartsOn] = useState<1 | 0>(
    profile.preferences.week_starts_on,
  );
  const [defaultModule, setDefaultModule] = useState<TaskModule>(
    profile.preferences.default_task_module,
  );
  const [defaultPriority, setDefaultPriority] = useState<TaskPriority>(
    profile.preferences.default_task_priority,
  );
  const [budgetWarnPct, setBudgetWarnPct] = useState(
    profile.preferences.default_budget_warning_percent,
  );

  const toggleDay = (dayId: number) => {
    setWorkDays((prev) =>
      prev.includes(dayId)
        ? prev.filter((d) => d !== dayId)
        : [...prev, dayId].sort((a, b) => a - b),
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await SettingsRepository.updateProfile({
        display_name: displayName,
        email: email.trim() || null,
        timezone,
        locale,
        currency,
        working_schedule: {
          days: workDays.length > 0 ? workDays : [1, 2, 3, 4, 5, 6],
          start_time: startTime,
          end_time: endTime,
        },
        preferences: {
          theme: themePref,
          date_format: dateFormat,
          time_format: timeFormat,
          week_starts_on: weekStartsOn,
          default_task_module: defaultModule,
          default_task_priority: defaultPriority,
          default_budget_warning_percent: Math.min(
            100,
            Math.max(10, Number(budgetWarnPct) || 80),
          ),
        },
      });
      await setTheme(themePref);
      toast.success("Đã lưu cấu hình cá nhân & hệ thống.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể lưu cài đặt.");
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Hồ sơ & Định dạng khu vực</CardTitle>
          <CardDescription>
            Cấu hình ngôn ngữ (EN/VI), tiền tệ toàn cầu (USD/VND/EUR/SGD), múi giờ và lịch làm việc mặc định.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="set-name">Tên hiển thị</Label>
            <Input
              id="set-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="set-email">Email cá nhân (tùy chọn)</Label>
            <Input
              id="set-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="khongbatbuoc@example.com"
            />
          </div>
          <div>
            <Label htmlFor="set-tz">Múi giờ (BR-019)</Label>
            <Select
              id="set-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              <option value="Asia/Ho_Chi_Minh">Asia/Ho_Chi_Minh (GMT+7)</option>
              <option value="Asia/Bangkok">Asia/Bangkok (GMT+7)</option>
              <option value="Asia/Singapore">Asia/Singapore (GMT+8)</option>
              <option value="America/New_York">America/New_York (EST/EDT)</option>
              <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
              <option value="Europe/London">Europe/London (GMT/BST)</option>
              <option value="UTC">UTC (GMT+0)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="set-locale">Ngôn ngữ giao diện</Label>
            <Select
              id="set-locale"
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
            >
              <option value="vi-VN">Tiếng Việt (vi-VN)</option>
              <option value="en-US">English (en-US)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="set-currency">Đơn vị tiền tệ</Label>
            <Select
              id="set-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="VND">VND (₫ — Số nguyên)</option>
              <option value="USD">USD ($ — Cent integer)</option>
              <option value="EUR">EUR (€ — Cent integer)</option>
              <option value="SGD">SGD (S$ — Cent integer)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="set-theme">Giao diện (AC-029)</Label>
            <Select
              id="set-theme"
              value={themePref}
              onChange={(e) => setThemePref(e.target.value as ThemePreference)}
            >
              <option value="system">Theo hệ thống (System)</option>
              <option value="light">Sáng (Light)</option>
              <option value="dark">Tối (Dark)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="set-datefmt">Định dạng ngày</Label>
            <Select
              id="set-datefmt"
              value={dateFormat}
              onChange={(e) =>
                setDateFormat(e.target.value as "DD/MM/YYYY" | "YYYY-MM-DD")
              }
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY (Mặc định VN)</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="set-timefmt">Định dạng giờ</Label>
            <Select
              id="set-timefmt"
              value={timeFormat}
              onChange={(e) => setTimeFormat(e.target.value as "24h" | "12h")}
            >
              <option value="24h">24 giờ</option>
              <option value="12h">12 giờ (AM/PM)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="set-weekstart">Ngày bắt đầu tuần</Label>
            <Select
              id="set-weekstart"
              value={String(weekStartsOn)}
              onChange={(e) => setWeekStartsOn(Number(e.target.value) as 1 | 0)}
            >
              <option value="1">Thứ 2 (Monday)</option>
              <option value="0">Chủ nhật (Sunday)</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Lịch làm việc & Mặc định vận hành</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Ngày làm việc trong tuần</Label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d) => {
                const active = workDays.includes(d.id);
                return (
                  <Button
                    key={d.id}
                    size="sm"
                    variant={active ? "primary" : "outline"}
                    onClick={() => toggleDay(d.id)}
                  >
                    {d.label}
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <Label htmlFor="set-start">Giờ bắt đầu</Label>
              <Input
                id="set-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="set-end">Giờ kết thúc</Label>
              <Input
                id="set-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="set-def-mod">Phân hệ công việc mặc định</Label>
              <Select
                id="set-def-mod"
                value={defaultModule}
                onChange={(e) => setDefaultModule(e.target.value as TaskModule)}
              >
                {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
                  <option key={m} value={m}>
                    {MODULE_META[m].label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="set-def-prio">Ưu tiên mặc định</Label>
              <Select
                id="set-def-prio"
                value={defaultPriority}
                onChange={(e) =>
                  setDefaultPriority(e.target.value as TaskPriority)
                }
              >
                {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="set-bgt-warn">Ngưỡng cảnh báo ngân sách (%)</Label>
              <Input
                id="set-bgt-warn"
                type="number"
                min={10}
                max={100}
                value={budgetWarnPct}
                onChange={(e) => setBudgetWarnPct(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit">
              <Save className="h-4 w-4" />
              Lưu tất cả cài đặt
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

export default function SettingsPage() {
  const profile = useUserProfile();
  const [resetOpen, setResetOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const handleResetAll = async () => {
    if (confirmText.trim().toUpperCase() !== "RESET") {
      toast.error("Vui lòng nhập chính xác chữ RESET để xác nhận.");
      return;
    }
    await WorkspaceRepository.resetAllData();
    setConfirmText("");
    setResetOpen(false);
    toast.success("Đã đặt lại toàn bộ dữ liệu cục bộ về không gian trống sạch.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Cài đặt hệ thống — Settings
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Tùy biến hồ sơ chủ sở hữu, múi giờ, tiền tệ, lịch làm việc, giao diện và quản trị dữ liệu cục bộ (FR-012).
          </p>
        </div>
        <Link href="/data">
          <Button variant="outline">
            <Database className="h-4 w-4" />
            Sao lưu & Nhập/Xuất JSON
          </Button>
        </Link>
      </div>

      {profile && <SettingsForm key={profile.updated_at} profile={profile} />}

      {/* Danger Zone */}
      <Card className="border-red-200 dark:border-red-900/70">
        <CardHeader>
          <CardTitle className="text-red-700 dark:text-red-400 flex items-center gap-2 text-base">
            <AlertTriangle className="h-4 w-4" />
            Vùng thao tác nhạy cảm — Đặt lại toàn bộ dữ liệu cục bộ
          </CardTitle>
          <CardDescription>
            Thao tác này xóa sạch toàn bộ công việc, tài chính, phê duyệt, đánh giá tuần và nhật ký cục bộ trong trình duyệt này. Hãy sao lưu JSON trước khi thực hiện.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="danger" onClick={() => setResetOpen(true)}>
            <RotateCcw className="h-4 w-4" />
            Đặt lại toàn bộ dữ liệu (Cần xác nhận)
          </Button>
        </CardContent>
      </Card>

      <Modal
        open={resetOpen}
        onClose={() => {
          setResetOpen(false);
          setConfirmText("");
        }}
        title="Xác nhận đặt lại toàn bộ dữ liệu cục bộ"
        description="Hành động này không thể hoàn tác nếu bạn chưa xuất tệp sao lưu JSON."
      >
        <div className="space-y-4">
          <AlertBanner tone="danger">
            Toàn bộ dữ liệu cục bộ trong IndexedDB của trình duyệt này sẽ bị xóa vĩnh viễn và khởi tạo lại thành không gian trống sạch.
          </AlertBanner>
          <div>
            <Label htmlFor="reset-confirm">
              Nhập chính xác chữ <strong>RESET</strong> để xác nhận:
            </Label>
            <Input
              id="reset-confirm"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="RESET"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setResetOpen(false);
                setConfirmText("");
              }}
            >
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={confirmText.trim().toUpperCase() !== "RESET"}
              onClick={() => void handleResetAll()}
            >
              Xóa & Đặt lại ngay
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
