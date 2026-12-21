"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type {
  Approval,
  ApprovalCategory,
  ApprovalRiskLevel,
  ApprovalStatus,
} from "@/domain/entities/types";
import { ApprovalRepository } from "@/lib/repositories";
import { resolveAppLocale, tr } from "@/lib/i18n";
import {
  useApprovals,
  useTasks,
  useUserProfile,
} from "@/hooks/usePersonalOS";
import { DEFAULT_TIMEZONE, formatDateTimeDisplay } from "@/lib/dates";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  DemoBadge,
  EmptyState,
  Input,
  Label,
  Modal,
  Select,
  Textarea,
} from "@/components/ui/primitives";

const CATEGORY_LABELS: Record<ApprovalCategory, { vi: string; en: string }> = {
  EXTERNAL_COMMUNICATION: { vi: "Gửi thông tin ra bên ngoài", en: "External Communication" },
  FINANCIAL_PLAN_CHANGE: { vi: "Thay đổi kế hoạch tài chính", en: "Financial Plan Change" },
  DATA_MIGRATION: { vi: "Di chuyển / Chuyển đổi dữ liệu", en: "Data Migration" },
  PERMISSION_CHANGE: { vi: "Thay đổi quyền truy cập", en: "Permission Change" },
  AUTOMATION_CHANGE: { vi: "Thay đổi tự động hóa", en: "Automation Change" },
  PRODUCTION_DEPLOYMENT: { vi: "Triển khai Production", en: "Production Deployment" },
  SENSITIVE_DOCUMENT_UPDATE: { vi: "Cập nhật tài liệu nhạy cảm", en: "Sensitive Document Update" },
  OTHER_HIGH_IMPACT: { vi: "Hành động tác động cao khác", en: "Other High-Impact Action" },
};

const RISK_BADGES: Record<ApprovalRiskLevel, string> = {
  LOW: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  MEDIUM: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  HIGH: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  CRITICAL: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
};

const STATUS_BADGES: Record<ApprovalStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  APPROVED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  EXPIRED: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  REVOKED: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
};

export default function ApprovalsPage() {
  const profile = useUserProfile();
  const approvals = useApprovals();
  const tasks = useTasks();

  const locale = resolveAppLocale(profile?.locale);
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [createOpen, setCreateOpen] = useState(false);

  // Create form
  const [requestedAction, setRequestedAction] = useState("");
  const [category, setCategory] = useState<ApprovalCategory>("OTHER_HIGH_IMPACT");
  const [targetEntity, setTargetEntity] = useState("TASK");
  const [targetId, setTargetId] = useState("");
  const [requester, setRequester] = useState("Owner");
  const [riskLevel, setRiskLevel] = useState<ApprovalRiskLevel>("MEDIUM");
  const [scope, setScope] = useState("");

  // Decision modal
  const [decidingApproval, setDecidingApproval] = useState<Approval | null>(null);
  const [decisionStatus, setDecisionStatus] =
    useState<Exclude<ApprovalStatus, "PENDING">>("APPROVED");
  const [decisionReason, setDecisionReason] = useState("");

  const filtered = useMemo(() => {
    if (statusFilter === "ALL") return approvals;
    return approvals.filter((a) => a.status === statusFilter);
  }, [approvals, statusFilter]);

  const activeTasks = useMemo(
    () => tasks.filter((task) => task.archived_at === null),
    [tasks],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await ApprovalRepository.create({
        requested_action: requestedAction,
        category,
        target_entity: targetEntity,
        target_id: targetId || null,
        requester,
        risk_level: riskLevel,
        scope,
        is_demo: false,
      });
      toast.success(t(`Đã tạo yêu cầu phê duyệt ${created.request_code}.`, `Created approval request ${created.request_code}.`));
      setRequestedAction("");
      setScope("");
      setTargetId("");
      setCreateOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể tạo yêu cầu phê duyệt.", "Could not create approval request."));
    }
  };

  const handleDecide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decidingApproval) return;
    try {
      await ApprovalRepository.decide(
        decidingApproval.id,
        decisionStatus,
        decisionReason,
        profile?.display_name ?? "Owner",
      );
      toast.success(
        t(
          `Đã ghi nhận quyết định ${decisionStatus} cho ${decidingApproval.request_code}.`,
          `Recorded ${decisionStatus} decision for ${decidingApproval.request_code}.`,
        ),
      );
      setDecidingApproval(null);
      setDecisionReason("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể lưu quyết định.", "Could not record decision."));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("Trung tâm Phê duyệt — Approval Center", "Approval Center")}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {t(
              "Kiểm soát mọi hành động tác động cao (BR-017) • Mỗi quyết định chỉ có hiệu lực cho đúng hành động, đối tượng và phạm vi được ủy quyền (BR-024).",
              "Gate every high-impact action (BR-017) • Every decision is strictly bound to its authorized action, target, and scope (BR-024).",
            )}
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          {t("Tạo yêu cầu phê duyệt", "New Approval Request")}
        </Button>
      </div>

      <AlertBanner
        tone="warning"
        collapsibleKey="approvals-hitl"
        title={t("Nguyên tắc kiểm soát con người (Human-in-the-loop)", "Human-in-the-Loop Control")}
      >
        {locale === "en" ? (
          <>
            Approving a request here <strong>does not automatically execute</strong> external actions (sending emails, deploying to production, or migrating data). Every decision is appended to the Audit Log with a mandatory reason.
          </>
        ) : (
          <>
            Phê duyệt trong Trung tâm này <strong>không tự động thực thi</strong> hành động bên ngoài (như gửi email, triển khai Production hay di chuyển dữ liệu). Mọi quyết định đều được ghi vào Nhật ký kiểm toán kèm lý do.
          </>
        )}
      </AlertBanner>

      {/* Filter Tabs */}
      <div className="tahoe-segmented inline-flex flex-wrap gap-1 rounded-2xl sm:rounded-full p-1">
        {["ALL", "PENDING", "APPROVED", "REJECTED", "REVOKED", "EXPIRED"].map(
          (st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {st === "ALL" ? `${t("Tất cả", "All")} (${approvals.length})` : st}
              </button>
            );
          },
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title={t("Không có yêu cầu phê duyệt nào", "No approval requests")}
          description={t(
            "Tạo yêu cầu phê duyệt mới cho các tác vụ nhạy cảm hoặc liên kết trực tiếp với công việc cần kiểm duyệt.",
            "Create a request for sensitive operations or link directly to a task requiring approval.",
          )}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((apr) => {
            const linkedTask =
              apr.target_entity === "TASK" && apr.target_id
                ? tasks.find((task) => task.id === apr.target_id)
                : null;
            return (
              <Card key={apr.id}>
                <CardContent className="pt-4 pb-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">
                          {apr.request_code}
                        </span>
                        <Badge className={STATUS_BADGES[apr.status]}>
                          {apr.status}
                        </Badge>
                        <Badge className={RISK_BADGES[apr.risk_level]}>
                          {t("Rủi ro:", "Risk:")} {apr.risk_level}
                        </Badge>
                        <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {t(CATEGORY_LABELS[apr.category].vi, CATEGORY_LABELS[apr.category].en)}
                        </Badge>
                        {apr.is_demo && <DemoBadge />}
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {apr.requested_action}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        <strong>{t("Phạm vi ủy quyền (BR-024):", "Authorized Scope (BR-024):")}</strong> {apr.scope}
                      </p>
                      <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                        <span>{t("Người yêu cầu:", "Requester:")} {apr.requester}</span>
                        <span>
                          {t("Đối tượng:", "Target:")} {apr.target_entity}
                          {linkedTask
                            ? ` (${linkedTask.display_id} — ${linkedTask.title})`
                            : apr.target_id
                              ? ` (${apr.target_id})`
                              : ""}
                        </span>
                        <span className="tabular-nums">
                          {t("Tạo lúc:", "Created:")}{" "}
                          {formatDateTimeDisplay(apr.created_at, {
                            timezone,
                            dateFormat,
                            locale: profile?.locale,
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      {apr.status === "PENDING" && (
                        <>
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => {
                              setDecidingApproval(apr);
                              setDecisionStatus("APPROVED");
                              setDecisionReason("");
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t("Phê duyệt", "Approve")}
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              setDecidingApproval(apr);
                              setDecisionStatus("REJECTED");
                              setDecisionReason("");
                            }}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            {t("Từ chối", "Reject")}
                          </Button>
                        </>
                      )}
                      {apr.status === "APPROVED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDecidingApproval(apr);
                            setDecisionStatus("REVOKED");
                            setDecisionReason("");
                          }}
                        >
                          <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                          {t("Thu hồi (REVOKE)", "Revoke")}
                        </Button>
                      )}
                      {apr.status === "PENDING" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setDecidingApproval(apr);
                            setDecisionStatus("EXPIRED");
                            setDecisionReason("");
                          }}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {t("Hết hạn", "Expire")}
                        </Button>
                      )}
                    </div>
                  </div>

                  {apr.decided_at && (
                    <div className="rounded-2xl border border-slate-900/[0.06] bg-white/55 px-3.5 py-2.5 text-xs dark:border-white/[0.08] dark:bg-white/[0.04]">
                      <strong>
                        {t(`Quyết định bởi ${apr.decision_maker}`, `Decided by ${apr.decision_maker}`)}
                      </strong>{" "}
                      {t("lúc", "at")}{" "}
                      <span className="tabular-nums">
                        {formatDateTimeDisplay(apr.decided_at, {
                          timezone,
                          dateFormat,
                          locale: profile?.locale,
                        })}
                      </span>
                      : {apr.decision_reason}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal: Create Approval Request */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t("Tạo yêu cầu phê duyệt mới", "New Approval Request")}
        description={t(
          "Gắn rõ đối tượng, mức độ rủi ro và phạm vi áp dụng (BR-024).",
          "Specify exact target entity, risk level, and authorization scope (BR-024).",
        )}
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <Label htmlFor="apr-action">{t("Hành động cần phê duyệt *", "Requested Action *")}</Label>
            <Input
              id="apr-action"
              value={requestedAction}
              onChange={(e) => setRequestedAction(e.target.value)}
              placeholder={t(
                "VD: Phê duyệt di chuyển sổ Finance OS sang v4.0...",
                "e.g. Approve production release v1.2...",
              )}
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="apr-cat">{t("Nhóm hành động", "Category")}</Label>
              <Select
                id="apr-cat"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ApprovalCategory)
                }
              >
                {(Object.keys(CATEGORY_LABELS) as ApprovalCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {t(CATEGORY_LABELS[k].vi, CATEGORY_LABELS[k].en)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="apr-risk">{t("Mức độ rủi ro", "Risk Level")}</Label>
              <Select
                id="apr-risk"
                value={riskLevel}
                onChange={(e) =>
                  setRiskLevel(e.target.value as ApprovalRiskLevel)
                }
              >
                <option value="LOW">{t("LOW — Thấp", "LOW — Low")}</option>
                <option value="MEDIUM">{t("MEDIUM — Trung bình", "MEDIUM — Medium")}</option>
                <option value="HIGH">{t("HIGH — Cao", "HIGH — High")}</option>
                <option value="CRITICAL">{t("CRITICAL — Nghiêm trọng", "CRITICAL — Critical")}</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="apr-entity">{t("Loại đối tượng đích", "Target Entity Type")}</Label>
              <Select
                id="apr-entity"
                value={targetEntity}
                onChange={(e) => {
                  setTargetEntity(e.target.value);
                  setTargetId("");
                }}
              >
                <option value="TASK">{t("TASK (Công việc)", "TASK")}</option>
                <option value="BUDGET">{t("BUDGET (Ngân sách)", "BUDGET")}</option>
                <option value="DATA_HUB">{t("DATA_HUB (Dữ liệu nguồn)", "DATA_HUB")}</option>
                <option value="DEPLOYMENT">{t("DEPLOYMENT (Triển khai)", "DEPLOYMENT")}</option>
                <option value="INTEGRATION">{t("INTEGRATION (Tích hợp)", "INTEGRATION")}</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="apr-requester">{t("Bên đề xuất", "Requester")}</Label>
              <Input
                id="apr-requester"
                value={requester}
                onChange={(e) => setRequester(e.target.value)}
                required
              />
            </div>
          </div>

          {targetEntity === "TASK" ? (
            <div>
              <Label htmlFor="apr-task-id">{t("Liên kết công việc (tùy chọn)", "Linked Task (optional)")}</Label>
              <Select
                id="apr-task-id"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                <option value="">{t("Chọn công việc liên quan...", "Select related task...")}</option>
                {activeTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.display_id} — {task.title}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div>
              <Label htmlFor="apr-target-id">{t("Mã đối tượng đích (tùy chọn)", "Target ID (optional)")}</Label>
              <Input
                id="apr-target-id"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                placeholder={t("VD: finance-os-2026", "e.g. prod-release-2026")}
              />
            </div>
          )}

          <div>
            <Label htmlFor="apr-scope">{t("Phạm vi ủy quyền cụ thể *", "Exact Authorization Scope *")}</Label>
            <Textarea
              id="apr-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              placeholder={t(
                "Nêu rõ giới hạn: chỉ áp dụng cho đối tượng nào, không mở rộng sang mục nào...",
                "Define exact boundaries: what is permitted and what remains out of scope...",
              )}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {t("Hủy", "Cancel")}
            </Button>
            <Button type="submit">{t("Tạo yêu cầu", "Create Request")}</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Decide Approval */}
      <Modal
        open={Boolean(decidingApproval)}
        onClose={() => setDecidingApproval(null)}
        title={t(`Ghi nhận quyết định ${decisionStatus}`, `Record Decision: ${decisionStatus}`)}
        description={
          decidingApproval
            ? `${decidingApproval.request_code} — ${decidingApproval.requested_action}`
            : undefined
        }
      >
        <form onSubmit={handleDecide} className="space-y-3">
          <div>
            <Label htmlFor="dec-reason">
              {t("Lý do quyết định (bắt buộc cho Audit Log) *", "Decision Reason (required for Audit Log) *")}
            </Label>
            <Textarea
              id="dec-reason"
              value={decisionReason}
              onChange={(e) => setDecisionReason(e.target.value)}
              placeholder={t(
                "Ghi rõ căn cứ phê duyệt / từ chối / thu hồi...",
                "Explain the rationale for approving, rejecting, or revoking...",
              )}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDecidingApproval(null)}>
              {t("Hủy", "Cancel")}
            </Button>
            <Button
              type="submit"
              variant={
                decisionStatus === "APPROVED"
                  ? "success"
                  : decisionStatus === "REJECTED" || decisionStatus === "REVOKED"
                    ? "danger"
                    : "secondary"
              }
            >
              {t(`Xác nhận ${decisionStatus}`, `Confirm ${decisionStatus}`)}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
