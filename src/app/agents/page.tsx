"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Bot, CheckCircle2, Lock, ShieldAlert, Sparkles, Wrench } from "lucide-react";
import { toast } from "sonner";
import type { Agent, AgentIntegrationStatus } from "@/domain/entities/types";
import { AgentRepository } from "@/lib/repositories";
import { useAgents, useTasks, useUserProfile } from "@/hooks/usePersonalOS";
import { getStatusLabel, STATUS_META } from "@/domain/rules/taskRules";
import { resolveAppLocale, tr } from "@/lib/i18n";
import { AiBridgePanel } from "@/components/ai/AiBridgePanel";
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
  { vi: string; en: string; cls: string }
> = {
  MANUAL_HANDOFF: {
    vi: "Bàn giao thủ công (MANUAL_HANDOFF)",
    en: "Manual Handoff (MANUAL_HANDOFF)",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  },
  NOT_CONNECTED: {
    vi: "Chưa kết nối (NOT_CONNECTED)",
    en: "Not Connected (NOT_CONNECTED)",
    cls: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  CONNECTED: {
    vi: "Đã kết nối xác minh (CONNECTED)",
    en: "Verified Connected (CONNECTED)",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  },
  ERROR: {
    vi: "Lỗi kết nối (ERROR)",
    en: "Connection Error (ERROR)",
    cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  },
};

export default function AgentsPage() {
  const profile = useUserProfile();
  const agents = useAgents();
  const tasks = useTasks();

  const locale = useMemo(() => resolveAppLocale(profile?.locale), [profile?.locale]);
  const t = (vi: string, en: string) => tr(locale, vi, en);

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
      toast.success(
        t(
          `Đã cập nhật cấu hình bàn giao cho ${editing.name}.`,
          `Updated handoff settings for ${editing.name}.`,
        ),
      );
      setEditing(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể cập nhật.", "Could not update."));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("Vận hành AI — AI Operations & Bridge", "AI Operations & Bridge")}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {t(
              "Tạo Briefing Prompt 1-click gửi AI ngoài, dán kết quả kiểm duyệt thẳng vào sổ (BL-009) & quản trị danh bạ vai trò AI (BR-015 / BR-020).",
              "Generate 1-click context prompts for external AIs, parse & approve outputs straight into your workspace (BL-009), and govern AI roles (BR-015 / BR-020).",
            )}
          </p>
        </div>
        <Link href="/data">
          <Button variant="outline">
            {t("Mở /sync Handoff JSON →", "Open /sync Handoff JSON →")}
          </Button>
        </Link>
      </div>

      {/* BL-009: Smart AI Bridge Workbench (Zero-Backend) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-[#007AFF]" />
            {t(
              "Cầu nối AI Thông minh — One-Click Prompt & Output Importer (Zero Backend)",
              "Smart AI Bridge — One-Click Prompt & Output Importer (Zero Backend)",
            )}
          </CardTitle>
          <CardDescription>
            {t(
              "Dùng ngay với tài khoản ChatGPT, Claude, Gemini, Codex hoặc Cursor bạn đang có — không cần API key. Mọi đề xuất AI đều phải qua bạn bấm duyệt trước khi ghi (BR-020).",
              "Works instantly with your existing ChatGPT, Claude, Gemini, Codex, or Cursor subscription — zero API keys needed. Every AI proposal requires your explicit approval (BR-020).",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AiBridgePanel initialTab="prompt" />
        </CardContent>
      </Card>

      <AlertBanner
        tone="info"
        collapsibleKey="agents-honest"
        title={t("Chế độ kết nối trung thực (BR-015 / AC-032)", "Honest Connectivity Policy (BR-015 / AC-032)")}
      >
        {locale === "en" ? (
          <>
            All agents default to <strong>MANUAL_HANDOFF</strong> or <strong>NOT_CONNECTED</strong> until real BYOK / MCP connections are configured and verified in Phase 2. Use the Smart AI Bridge above or <code>/sync OUT</code> / <code>/sync IN</code> for zero-friction manual handoffs today.
          </>
        ) : (
          <>
            Tất cả tác nhân AI hiện mặc định ở trạng thái <strong>MANUAL_HANDOFF</strong> hoặc <strong>NOT_CONNECTED</strong> (không báo &ldquo;Online&rdquo; giả mạo). Sử dụng Cầu nối AI Thông minh phía trên hoặc <code>/sync OUT</code> / <code>/sync IN</code> để phối hợp kiểm duyệt ngay hôm nay.
          </>
        )}
      </AlertBanner>

      {/* Agent Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {agents.map((agent) => {
          const assignedTasks = tasks.filter(
            (task) => task.archived_at === null && task.assigned_agent_id === agent.id,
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
                        {t("Xác minh kết nối:", "Last verified:")}{" "}
                        {agent.last_verified_at ?? t("Chưa xác minh", "Unverified")}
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
                    {t("Ghi chú", "Configure")}
                  </Button>
                </div>
                <div className="pt-2">
                  <Badge className={badge.cls}>{t(badge.vi, badge.en)}</Badge>
                </div>
                <CardDescription className="pt-1">{agent.role}</CardDescription>
              </CardHeader>

              <CardContent className="flex-1 space-y-4 text-xs">
                <div>
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mb-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t("Năng lực được phép", "Allowed Capabilities")}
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
                    {t("Giới hạn & Rào chắn bắt buộc", "Mandatory Guardrails & Restrictions")}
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
                    {t(`Công việc đang phối hợp (${assignedTasks.length})`, `Assigned Tasks (${assignedTasks.length})`)}
                  </p>
                  {assignedTasks.length === 0 ? (
                    <p className="text-slate-400">{t("Chưa gán công việc nào.", "No assigned tasks yet.")}</p>
                  ) : (
                    <ul className="space-y-1">
                      {assignedTasks.map((task) => (
                        <li
                          key={task.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-slate-200 px-2 py-1 dark:border-slate-800"
                        >
                          <span className="truncate font-medium">
                            {task.display_id}: {task.title}
                          </span>
                          <Badge className={STATUS_META[task.status].colorClass}>
                            {getStatusLabel(task.status, locale)}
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
            {t(
              "Mô hình phân quyền AI 3 cấp độ (Governance Baseline — Mục 12.4)",
              "3-Tier AI Permission Model (Governance Baseline)",
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <p className="font-bold text-emerald-800 dark:text-emerald-200">
                {t("CẤP 1 — Tự chủ trong phạm vi ủy quyền", "LEVEL 1 — Autonomous Within Scope")}
              </p>
              <ul className="mt-2 list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                <li>{t("Đọc thông tin được ủy quyền", "Read authorized context")}</li>
                <li>{t("Phân tích, tóm tắt, chuẩn bị bản nháp", "Analyze, summarize, prepare drafts")}</li>
                <li>{t("Đề xuất ưu tiên và tạo báo cáo", "Suggest priorities & draft reports")}</li>
              </ul>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
              <p className="font-bold text-amber-800 dark:text-amber-200">
                {t("CẤP 2 — Bắt buộc Phê duyệt của Chủ sở hữu", "LEVEL 2 — Explicit Owner Approval Required")}
              </p>
              <ul className="mt-2 list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                <li>{t("Gửi liên lạc ra bên ngoài, thay đổi quyền", "External communications & permission changes")}</li>
                <li>{t("Sửa bản ghi chính thức, di chuyển dữ liệu", "Official record writes & data migrations")}</li>
                <li>{t("Thay đổi tự động hóa, merge code, deploy Production", "Automation changes, code merges, prod deploys")}</li>
              </ul>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-3.5 dark:border-red-900/60 dark:bg-red-950/30">
              <p className="font-bold text-red-800 dark:text-red-200">
                {t("CẤP 3 — Cấm tuyệt đối hành động tự động", "LEVEL 3 — Permanently Prohibited")}
              </p>
              <ul className="mt-2 list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                <li>{t("Chuyển tiền, giao dịch crypto, ký hợp đồng", "Money transfers, crypto trades, contract signing")}</li>
                <li>{t("Đổi mật khẩu, leo thang đặc quyền", "Password changes & privilege escalation")}</li>
                <li>{t("Xóa dữ liệu trọng yếu, tiết lộ thông tin RESTRICTED", "Deleting critical data or exposing RESTRICTED secrets")}</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`${t("Cấu hình bàn giao", "Configure Handoff")}: ${editing?.name ?? ""}`}
        description={t(
          "Giai đoạn 1 MVP chỉ cho phép MANUAL_HANDOFF hoặc NOT_CONNECTED (BR-015).",
          "Local-first MVP allows MANUAL_HANDOFF or NOT_CONNECTED only (BR-015).",
        )}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <Label>{t("Trạng thái tích hợp", "Integration Status")}</Label>
            <Select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as AgentIntegrationStatus)
              }
            >
              <option value="MANUAL_HANDOFF">{t("MANUAL_HANDOFF (Bàn giao thủ công)", "MANUAL_HANDOFF")}</option>
              <option value="NOT_CONNECTED">{t("NOT_CONNECTED (Chưa kết nối)", "NOT_CONNECTED")}</option>
              <option value="ERROR">{t("ERROR (Lỗi)", "ERROR")}</option>
            </Select>
          </div>
          <div>
            <Label>{t("Ghi chú quy trình bàn giao", "Handoff Workflow Notes")}</Label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              {t("Hủy", "Cancel")}
            </Button>
            <Button type="submit">{t("Lưu thay đổi", "Save Changes")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
