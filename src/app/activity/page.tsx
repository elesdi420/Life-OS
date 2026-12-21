"use client";

import React, { useMemo, useState } from "react";
import { Activity, Search } from "lucide-react";
import { useAuditLogs, useUserProfile } from "@/hooks/usePersonalOS";
import { DEFAULT_TIMEZONE, formatDateTimeDisplay } from "@/lib/dates";
import {
  AlertBanner,
  Badge,
  Card,
  CardContent,
  EmptyState,
  Input,
  Select,
} from "@/components/ui/primitives";

export default function ActivityLogPage() {
  const profile = useUserProfile();
  const logs = useAuditLogs(500);

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";

  const [query, setQuery] = useState("");
  const [entityFilter, setEntityFilter] = useState("ALL");
  const [resultFilter, setResultFilter] = useState("ALL");

  const entityTypes = useMemo(
    () => Array.from(new Set(logs.map((l) => l.entity_type))).sort(),
    [logs],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((l) => {
      if (entityFilter !== "ALL" && l.entity_type !== entityFilter) return false;
      if (resultFilter !== "ALL" && l.result !== resultFilter) return false;
      if (q) {
        const hay = `${l.action} ${l.entity_type} ${l.detail ?? ""} ${l.actor}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, query, entityFilter, resultFilter]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Nhật ký hoạt động — Activity & Audit Log
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Ghi nhận tự động mọi thao tác tạo/cập nhật công việc, chuyển trạng thái, tài chính, phê duyệt, nhập/xuất dữ liệu và cấu hình (FR-013 / BR-018 / AC-022).
        </p>
      </div>

      <AlertBanner
        tone="warning"
        collapsibleKey="activity-local-limit"
        title="Giới hạn nhật ký cục bộ (Local-First MVP)"
      >
        Nhật ký hoạt động chỉ cho phép ghi nối tiếp (append-only) qua luồng ứng dụng. Tuy nhiên, lưu trữ trình duyệt cục bộ không có khả năng chống giả mạo cấp máy chủ — tính toàn vẹn kiểm toán mức Production sẽ được bổ sung qua PostgreSQL & RLS ở Giai đoạn 2.
      </AlertBanner>

      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm hành động, mô tả, tác nhân..."
                className="pl-9"
              />
            </div>
            <Select
              aria-label="Lọc theo đối tượng"
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
            >
              <option value="ALL">Mọi loại đối tượng</option>
              {entityTypes.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Lọc theo kết quả"
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
            >
              <option value="ALL">Mọi kết quả</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="BLOCKED">BLOCKED (Bị chặn quy tắc)</option>
              <option value="ERROR">ERROR</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Activity className="h-5 w-5" />}
                title="Chưa có nhật ký phù hợp"
                description="Mọi hành động quan trọng trong ứng dụng sẽ được ghi lại ngay lập tức."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-900/[0.07] bg-slate-900/[0.025] text-slate-600 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-400">
                    <th className="px-4 py-2.5">Thời gian</th>
                    <th className="px-4 py-2.5">Tác nhân</th>
                    <th className="px-4 py-2.5">Hành động</th>
                    <th className="px-4 py-2.5">Đối tượng</th>
                    <th className="px-4 py-2.5">Kết quả</th>
                    <th className="px-4 py-2.5">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filtered.map((log) => (
                    <tr key={log.id} className="hover:bg-white/60 dark:hover:bg-white/[0.04] transition-colors">
                      <td className="px-4 py-2.5 whitespace-nowrap tabular-nums text-slate-500">
                        {formatDateTimeDisplay(log.timestamp, {
                          timezone,
                          dateFormat,
                        })}
                      </td>
                      <td className="px-4 py-2.5 font-medium">{log.actor}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-indigo-700 dark:text-indigo-300">
                        {log.action}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {log.entity_type}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          className={
                            log.result === "SUCCESS"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                              : log.result === "BLOCKED"
                                ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                                : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
                          }
                        >
                          {log.result}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 max-w-md">
                        <p className="text-slate-700 dark:text-slate-300">
                          {log.detail ?? "—"}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
