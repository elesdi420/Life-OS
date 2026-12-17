"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bot, CheckCircle2, Lock, ShieldAlert, Wrench } from "lucide-react";
import { toast } from "sonner";
import type { Agent, AgentIntegrationStatus } from "@/domain/entities/types";
import { AgentRepository } from "@/lib/repositories";
import { useAgents, useTasks } from "@/hooks/usePersonalOS";
import { STATUS_META } from "@/domain/rules/taskRules";
import {
  AlertBanner,
  Badge,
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

const INTEGRATION_BADGES: Record<
  AgentIntegrationStatus,
  { label: string; cls: string }
> = {
  MANUAL_HANDOFF: {
    label: "Bàn giao thủ công (MANUAL_HANDOFF)",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  },
  NOT_CONNECTED: {
    label: "Chưa kết nối (NOT_CONNECTED)",
    cls: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  CONNECTED: {
    label: "Đã kết nối xác minh (CONNECTED)",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  },
  ERROR: {
    label: "Lỗi kết nối (ERROR)",
    cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  },
};

export default function AgentsPage() {
  const agents = useAgents();
  const tasks = useTasks();

  const [editing, setEditing] = useState<Agent | null>(null);
  const [status, setStatus] = useState<AgentIntegrationStatus>("MANUAL_HANDOFF");
  const [notes, setNotes] = useState("");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await AgentRepository.updateAgent(editing.id, {
        integration_status: status,
        notes,
      });
      toast.success(`Đã cập nhật cấu hình bàn giao cho ${editing.name}.`);
      setEditing(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể cập nhật.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Vận hành AI — AI Operations Registry
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Danh bạ các vai trò AI (ChatGPT, DOT, Codex) theo Personal OS Protocol v3.0 • Không hiển thị trạng thái &ldquo;Online&rdquo; giả mạo khi chưa xác minh kết nối API (BR-015 / AC-032).
          </p>
        </div>
        <Link href="/data">
          <Button variant="outline">Mở /sync Handoff JSON →</Button>
        </Link>
      </div>

      <AlertBanner tone="info" title="Chế độ hoạt động Giai đoạn 1 MVP">
        Tất cả tác nhân AI hiện mặc định ở trạng thái <strong>MANUAL_HANDOFF</strong> hoặc <strong>NOT_CONNECTED</strong>. Để phối hợp với ChatGPT, DOT hoặc Codex, xuất gói <code>/sync OUT</code> tại mục Quản lý dữ liệu và nhập kết quả có kiểm duyệt qua <code>/sync IN</code>.
      </AlertBanner>

      {/* Agent Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {agents.map((agent) => {
          const assignedTasks = tasks.filter(
            (t) => t.archived_at === null && t.assigned_agent_id === agent.id,
          );
          const badge = INTEGRATION_BADGES[agent.integration_status];
          return (
            <Card key={agent.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      <Bot className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle>{agent.name}</CardTitle>
                      <p className="text-[11px] text-slate-500">
                        Xác minh kết nối:{" "}
                        {agent.last_verified_at ?? "Chưa xác minh"}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditing(agent);
                      setStatus(agent.integration_status);
                      setNotes(agent.notes ?? "");
                    }}
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    Ghi chú
                  </Button>
                </div>
                <div className="pt-2">
                  <Badge className={badge.cls}>{badge.label}</Badge>
                </div>
                <CardDescription className="pt-1">{agent.role}</CardDescription>
              </CardHeader>

              <CardContent className="flex-1 space-y-4 text-xs">
                <div>
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mb-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Năng lực được phép
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-400">
                    {agent.capabilities.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="font-semibold text-red-700 dark:text-red-400 flex items-center gap-1 mb-1">
                    <Lock className="h-3.5 w-3.5" />
                    Giới hạn & Rào chắn bắt buộc
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-400">
                    {agent.restrictions.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>

                {agent.notes && (
                  <p className="rounded-2xl border border-slate-900/[0.06] bg-white/55 p-2.5 text-slate-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-300">
                    {agent.notes}
                  </p>
                )}

                <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                  <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Công việc đang phối hợp ({assignedTasks.length})
                  </p>
                  {assignedTasks.length === 0 ? (
                    <p className="text-slate-400">Chưa gán công việc nào.</p>
                  ) : (
                    <ul className="space-y-1">
                      {assignedTasks.map((t) => (
                        <li
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-slate-200 px-2 py-1 dark:border-slate-800"
                        >
                          <span className="truncate font-medium">
                            {t.display_id}: {t.title}
                          </span>
                          <Badge className={STATUS_META[t.status].colorClass}>
                            {t.status}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 3-Level AI Permission Model (Section 12.4) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4 text-indigo-500" />
            Mô hình phân quyền AI 3 cấp độ (Governance Baseline — Mục 12.4)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <p className="font-bold text-emerald-800 dark:text-emerald-200">
                CẤP 1 — Tự chủ trong phạm vi ủy quyền
              </p>
              <ul className="mt-2 list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                <li>Đọc thông tin được ủy quyền</li>
                <li>Phân tích, tóm tắt, chuẩn bị bản nháp</li>
                <li>Đề xuất ưu tiên và tạo báo cáo</li>
              </ul>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
              <p className="font-bold text-amber-800 dark:text-amber-200">
                CẤP 2 — Bắt buộc Phê duyệt của Chủ sở hữu
              </p>
              <ul className="mt-2 list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                <li>Gửi liên lạc ra bên ngoài, thay đổi quyền</li>
                <li>Sửa bản ghi chính thức, di chuyển dữ liệu</li>
                <li>Thay đổi tự động hóa, merge code, deploy Production</li>
              </ul>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-3.5 dark:border-red-900/60 dark:bg-red-950/30">
              <p className="font-bold text-red-800 dark:text-red-200">
                CẤP 3 — Cấm tuyệt đối hành động tự động
              </p>
              <ul className="mt-2 list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                <li>Chuyển tiền, giao dịch crypto, ký hợp đồng</li>
                <li>Đổi mật khẩu, leo thang đặc quyền</li>
                <li>Xóa dữ liệu trọng yếu, tiết lộ thông tin RESTRICTED</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Cấu hình bàn giao: ${editing?.name ?? ""}`}
        description="Giai đoạn 1 MVP chỉ cho phép MANUAL_HANDOFF hoặc NOT_CONNECTED (BR-015)."
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <Label>Trạng thái tích hợp</Label>
            <Select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as AgentIntegrationStatus)
              }
            >
              <option value="MANUAL_HANDOFF">MANUAL_HANDOFF (Bàn giao thủ công)</option>
              <option value="NOT_CONNECTED">NOT_CONNECTED (Chưa kết nối)</option>
              <option value="ERROR">ERROR (Lỗi)</option>
            </Select>
          </div>
          <div>
            <Label>Ghi chú quy trình bàn giao</Label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Hủy
            </Button>
            <Button type="submit">Lưu thay đổi</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
