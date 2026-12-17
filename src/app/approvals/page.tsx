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

const CATEGORY_LABELS: Record<ApprovalCategory, string> = {
  EXTERNAL_COMMUNICATION: "Gửi thông tin ra bên ngoài",
  FINANCIAL_PLAN_CHANGE: "Thay đổi kế hoạch tài chính",
  DATA_MIGRATION: "Di chuyển / Chuyển đổi dữ liệu",
  PERMISSION_CHANGE: "Thay đổi quyền truy cập",
  AUTOMATION_CHANGE: "Thay đổi tự động hóa",
  PRODUCTION_DEPLOYMENT: "Triển khai Production",
  SENSITIVE_DOCUMENT_UPDATE: "Cập nhật tài liệu nhạy cảm",
  OTHER_HIGH_IMPACT: "Hành động tác động cao khác",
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
    () => tasks.filter((t) => t.archived_at === null),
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
      toast.success(`Đã tạo yêu cầu phê duyệt ${created.request_code}.`);
      setRequestedAction("");
      setScope("");
      setTargetId("");
      setCreateOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tạo yêu cầu phê duyệt.");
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
        `Đã ghi nhận quyết định ${decisionStatus} cho ${decidingApproval.request_code}.`,
      );
      setDecidingApproval(null);
      setDecisionReason("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể lưu quyết định.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Trung tâm Phê duyệt — Approval Center
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Kiểm soát mọi hành động tác động cao (BR-017) • Mỗi quyết định chỉ có hiệu lực cho đúng hành động, đối tượng và phạm vi được ủy quyền (BR-024).
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Tạo yêu cầu phê duyệt
        </Button>
      </div>

      <AlertBanner tone="warning" title="Nguyên tắc kiểm soát con người (Human-in-the-loop)">
        Phê duyệt trong Trung tâm này <strong>không tự động thực thi</strong> hành động bên ngoài (như gửi email, triển khai Production hay di chuyển dữ liệu). Mọi quyết định đều được ghi vào Nhật ký kiểm toán kèm lý do.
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
                {st === "ALL" ? `Tất cả (${approvals.length})` : st}
              </button>
            );
          },
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title="Không có yêu cầu phê duyệt nào"
          description="Tạo yêu cầu phê duyệt mới cho các tác vụ nhạy cảm hoặc liên kết trực tiếp với công việc cần kiểm duyệt."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((apr) => {
            const linkedTask =
              apr.target_entity === "TASK" && apr.target_id
                ? tasks.find((t) => t.id === apr.target_id)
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
                          Rủi ro: {apr.risk_level}
                        </Badge>
                        <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {CATEGORY_LABELS[apr.category]}
                        </Badge>
                        {apr.is_demo && <DemoBadge />}
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {apr.requested_action}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        <strong>Phạm vi ủy quyền (BR-024):</strong> {apr.scope}
                      </p>
                      <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                        <span>Người yêu cầu: {apr.requester}</span>
                        <span>
                          Đối tượng: {apr.target_entity}
                          {linkedTask
                            ? ` (${linkedTask.display_id} — ${linkedTask.title})`
                            : apr.target_id
                              ? ` (${apr.target_id})`
                              : ""}
                        </span>
                        <span className="tabular-nums">
                          Tạo lúc:{" "}
                          {formatDateTimeDisplay(apr.created_at, {
                            timezone,
                            dateFormat,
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
                            Phê duyệt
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
                            Từ chối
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
                          Thu hồi (REVOKE)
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
                          Hết hạn
                        </Button>
                      )}
                    </div>
                  </div>

                  {apr.decided_at && (
                    <div className="rounded-2xl border border-slate-900/[0.06] bg-white/55 px-3.5 py-2.5 text-xs dark:border-white/[0.08] dark:bg-white/[0.04]">
                      <strong>Quyết định bởi {apr.decision_maker}</strong> lúc{" "}
                      <span className="tabular-nums">
                        {formatDateTimeDisplay(apr.decided_at, {
                          timezone,
                          dateFormat,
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
        title="Tạo yêu cầu phê duyệt mới"
        description="Gắn rõ đối tượng, mức độ rủi ro và phạm vi áp dụng (BR-024)."
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <Label htmlFor="apr-action">Hành động cần phê duyệt *</Label>
            <Input
              id="apr-action"
              value={requestedAction}
              onChange={(e) => setRequestedAction(e.target.value)}
              placeholder="VD: Phê duyệt di chuyển sổ Finance OS sang v4.0..."
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="apr-cat">Nhóm hành động</Label>
              <Select
                id="apr-cat"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ApprovalCategory)
                }
              >
                {(Object.keys(CATEGORY_LABELS) as ApprovalCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {CATEGORY_LABELS[k]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="apr-risk">Mức độ rủi ro</Label>
              <Select
                id="apr-risk"
                value={riskLevel}
                onChange={(e) =>
                  setRiskLevel(e.target.value as ApprovalRiskLevel)
                }
              >
                <option value="LOW">LOW — Thấp</option>
                <option value="MEDIUM">MEDIUM — Trung bình</option>
                <option value="HIGH">HIGH — Cao</option>
                <option value="CRITICAL">CRITICAL — Nghiêm trọng</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="apr-entity">Loại đối tượng đích</Label>
              <Select
                id="apr-entity"
                value={targetEntity}
                onChange={(e) => {
                  setTargetEntity(e.target.value);
                  setTargetId("");
                }}
              >
                <option value="TASK">TASK (Công việc)</option>
                <option value="BUDGET">BUDGET (Ngân sách)</option>
                <option value="DATA_HUB">DATA_HUB (Dữ liệu nguồn)</option>
                <option value="DEPLOYMENT">DEPLOYMENT (Triển khai)</option>
                <option value="INTEGRATION">INTEGRATION (Tích hợp)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="apr-requester">Bên đề xuất</Label>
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
              <Label htmlFor="apr-task-id">Liên kết công việc (tùy chọn)</Label>
              <Select
                id="apr-task-id"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                <option value="">Chọn công việc liên quan...</option>
                {activeTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.display_id} — {t.title}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div>
              <Label htmlFor="apr-target-id">Mã đối tượng đích (tùy chọn)</Label>
              <Input
                id="apr-target-id"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                placeholder="VD: finance-os-2026"
              />
            </div>
          )}

          <div>
            <Label htmlFor="apr-scope">Phạm vi ủy quyền cụ thể *</Label>
            <Textarea
              id="apr-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              placeholder="Nêu rõ giới hạn: chỉ áp dụng cho đối tượng nào, không mở rộng sang mục nào..."
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Tạo yêu cầu</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Decide Approval */}
      <Modal
        open={Boolean(decidingApproval)}
        onClose={() => setDecidingApproval(null)}
        title={`Ghi nhận quyết định ${decisionStatus}`}
        description={
          decidingApproval
            ? `${decidingApproval.request_code} — ${decidingApproval.requested_action}`
            : undefined
        }
      >
        <form onSubmit={handleDecide} className="space-y-3">
          <div>
            <Label htmlFor="dec-reason">Lý do quyết định (bắt buộc cho Audit Log) *</Label>
            <Textarea
              id="dec-reason"
              value={decisionReason}
              onChange={(e) => setDecisionReason(e.target.value)}
              placeholder="Ghi rõ căn cứ phê duyệt / từ chối / thu hồi..."
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDecidingApproval(null)}>
              Hủy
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
              Xác nhận {decisionStatus}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
