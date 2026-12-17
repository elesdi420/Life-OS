"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowRightCircle,
  CopyX,
  HelpCircle,
  Inbox,
  Link2,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import type {
  InboxItem,
  InboxSourceType,
  Task,
  TaskModule,
  TaskPriority,
} from "@/domain/entities/types";
import { MODULE_META, PRIORITY_META } from "@/domain/rules/taskRules";
import { InboxRepository } from "@/lib/repositories";
import {
  useInboxItems,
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

const SOURCE_LABELS: Record<InboxSourceType, string> = {
  MANUAL: "Nhập thủ công",
  NOTE: "Ghi chú nhanh",
  IDEA: "Ý tưởng",
  FOLLOW_UP: "Yêu cầu theo dõi",
  CHATGPT_HANDOFF: "Bàn giao ChatGPT",
  DOT_HANDOFF: "Bàn giao DOT",
  CODEX_HANDOFF: "Bàn giao Codex",
  EXTERNAL_REF: "Tham chiếu ngoài",
};

const INBOX_STATUS_LABELS: Record<
  InboxItem["status"],
  { label: string; color: string }
> = {
  UNPROCESSED: { label: "Chưa xử lý", color: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" },
  CONVERTED: { label: "Đã chuyển thành công việc", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" },
  LINKED: { label: "Đã liên kết công việc", color: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200" },
  NEEDS_CLARIFICATION: { label: "Cần làm rõ", color: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200" },
  DUPLICATE: { label: "Trùng lặp", color: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200" },
  ARCHIVED: { label: "Đã lưu trữ", color: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
};

export default function InboxPage() {
  const profile = useUserProfile();
  const inboxItems = useInboxItems();
  const tasks = useTasks();

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [sourceType, setSourceType] = useState<InboxSourceType>("MANUAL");
  const [sourceReference, setSourceReference] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("UNPROCESSED");

  // Convert / Link Modal state
  const [activeItem, setActiveItem] = useState<InboxItem | null>(null);
  const [potentialDuplicates, setPotentialDuplicates] = useState<Task[]>([]);
  const [convertModule, setConvertModule] = useState<TaskModule>("COMMAND");
  const [convertPriority, setConvertPriority] = useState<TaskPriority>("P2");
  const [convertDueAt, setConvertDueAt] = useState("");
  const [linkTaskId, setLinkTaskId] = useState("");
  const [clarifyNote, setClarifyNote] = useState("");

  const filteredItems = useMemo(() => {
    if (statusFilter === "ALL") return inboxItems;
    return inboxItems.filter((item) => item.status === statusFilter);
  }, [inboxItems, statusFilter]);

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.archived_at === null),
    [tasks],
  );

  const handleCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await InboxRepository.create({
        title,
        content: content.trim() || null,
        source_type: sourceType,
        source_reference: sourceReference.trim() || null,
        is_demo: false,
      });
      setTitle("");
      setContent("");
      setSourceReference("");
      toast.success("Đã ghi nhận vào Universal Inbox.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể thêm vào Inbox.");
    }
  };

  const openProcessModal = async (item: InboxItem) => {
    setActiveItem(item);
    setConvertModule("COMMAND");
    setConvertPriority("P2");
    setConvertDueAt("");
    setLinkTaskId("");
    setClarifyNote(item.clarification_note ?? "");
    const dupes = await InboxRepository.findPotentialDuplicates(item);
    setPotentialDuplicates(dupes);
    if (dupes[0]) {
      setLinkTaskId(dupes[0].id);
    }
  };

  const handleConvert = async (allowDuplicate = false) => {
    if (!activeItem) return;
    try {
      const task = await InboxRepository.convertToTask(activeItem.id, {
        module: convertModule,
        priority: convertPriority,
        due_at: convertDueAt || null,
        allowDuplicate,
      });
      toast.success(`Đã chuyển thành công việc ${task.display_id}.`);
      setActiveItem(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể chuyển đổi.");
    }
  };

  const handleLink = async () => {
    if (!activeItem || !linkTaskId) return;
    try {
      await InboxRepository.linkToTask(activeItem.id, linkTaskId);
      toast.success("Đã liên kết mục Inbox với công việc có sẵn.");
      setActiveItem(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể liên kết.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Hộp thư đến — Universal Inbox
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Thu thập nhanh ghi chú, ý tưởng, yêu cầu theo dõi và thông tin bàn giao • Tự động đối chiếu trùng lặp trước khi chuyển thành công việc (FR-006).
        </p>
      </div>

      {/* Quick Capture Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Thu thập nhanh vào Inbox</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCapture} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Label htmlFor="inbox-title">Tiêu đề / Đầu mục *</Label>
                <Input
                  id="inbox-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Nhập nhanh ghi chú, việc cần nhớ hoặc ý tưởng..."
                  required
                />
              </div>
              <div>
                <Label htmlFor="inbox-source-type">Loại nguồn</Label>
                <Select
                  id="inbox-source-type"
                  value={sourceType}
                  onChange={(e) =>
                    setSourceType(e.target.value as InboxSourceType)
                  }
                >
                  {(Object.keys(SOURCE_LABELS) as InboxSourceType[]).map((st) => (
                    <option key={st} value={st}>
                      {SOURCE_LABELS[st]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Label htmlFor="inbox-content">Nội dung chi tiết</Label>
                <Textarea
                  id="inbox-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Ngữ cảnh, ghi chú bổ sung (tránh thông tin mật của công ty)..."
                  className="min-h-[60px]"
                />
              </div>
              <div className="flex flex-col justify-between gap-2">
                <div>
                  <Label htmlFor="inbox-source-ref">Mã / Nguồn tham chiếu</Label>
                  <Input
                    id="inbox-source-ref"
                    value={sourceReference}
                    onChange={(e) => setSourceReference(e.target.value)}
                    placeholder="VD: DOT #12, Drive..."
                  />
                </div>
                <Button type="submit" className="w-full">
                  <Plus className="h-4 w-4" />
                  Lưu vào Inbox
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Filter & List */}
      <div className="tahoe-segmented inline-flex flex-wrap gap-1 rounded-2xl sm:rounded-full p-1">
        {[
          { key: "UNPROCESSED", label: "Chưa xử lý" },
          { key: "NEEDS_CLARIFICATION", label: "Cần làm rõ" },
          { key: "CONVERTED", label: "Đã chuyển việc" },
          { key: "LINKED", label: "Đã liên kết" },
          { key: "DUPLICATE", label: "Trùng lặp" },
          { key: "ARCHIVED", label: "Đã lưu trữ" },
          { key: "ALL", label: "Tất cả" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
              statusFilter === tab.key
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" />}
          title="Không có mục nào trong bộ lọc này"
          description="Mọi đầu mục mới thu thập sẽ xuất hiện tại đây để bạn phân loại và xử lý gọn gàng."
        />
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const linkedTask = item.linked_task_id
              ? tasks.find((t) => t.id === item.linked_task_id)
              : null;
            return (
              <Card key={item.id}>
                <CardContent className="pt-4 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className={INBOX_STATUS_LABELS[item.status].color}>
                        {INBOX_STATUS_LABELS[item.status].label}
                      </Badge>
                      <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {SOURCE_LABELS[item.source_type]}
                      </Badge>
                      {item.is_demo && <DemoBadge />}
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {formatDateTimeDisplay(item.received_at, {
                          timezone,
                          dateFormat,
                        })}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h3>
                    {item.content && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                        {item.content}
                      </p>
                    )}
                    {item.source_reference && (
                      <p className="text-[11px] text-slate-500">
                        Nguồn: <span className="font-mono">{item.source_reference}</span>
                      </p>
                    )}
                    {linkedTask && (
                      <p className="text-xs text-indigo-600 dark:text-indigo-400">
                        Liên kết công việc:{" "}
                        <strong>
                          {linkedTask.display_id} — {linkedTask.title}
                        </strong>
                      </p>
                    )}
                    {item.clarification_note && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Yêu cầu làm rõ: {item.clarification_note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(item.status === "UNPROCESSED" ||
                      item.status === "NEEDS_CLARIFICATION") && (
                      <Button
                        size="sm"
                        onClick={() => void openProcessModal(item)}
                      >
                        <ArrowRightCircle className="h-3.5 w-3.5" />
                        Xử lý / Chuyển việc
                      </Button>
                    )}
                    {item.status !== "DUPLICATE" && item.status !== "ARCHIVED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await InboxRepository.updateStatus(item.id, "DUPLICATE");
                          toast.success("Đã đánh dấu trùng lặp.");
                        }}
                      >
                        <CopyX className="h-3.5 w-3.5" />
                        Trùng
                      </Button>
                    )}
                    {item.status !== "ARCHIVED" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await InboxRepository.updateStatus(item.id, "ARCHIVED");
                          toast.success("Đã lưu trữ mục Inbox.");
                        }}
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Lưu trữ
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Process / Convert / Link Modal */}
      <Modal
        open={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title="Xử lý mục Universal Inbox"
        description={activeItem?.title}
        maxWidthClass="max-w-xl"
      >
        {activeItem && (
          <div className="space-y-4">
            {potentialDuplicates.length > 0 && (
              <AlertBanner
                tone="warning"
                title={`Phát hiện ${potentialDuplicates.length} công việc tương tự hoặc trùng nguồn tham chiếu`}
              >
                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                  {potentialDuplicates.map((d) => (
                    <li key={d.id}>
                      <strong>{d.display_id}</strong> — {d.title}
                    </li>
                  ))}
                </ul>
                <p className="mt-1">
                  Khuyến nghị liên kết vào công việc có sẵn bên dưới để tránh tạo bản ghi trùng.
                </p>
              </AlertBanner>
            )}

            {/* Option 1: Convert to Task */}
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 space-y-3">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                1. Chuyển thành công việc mới trong Master Task Registry
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <Label>Phân hệ</Label>
                  <Select
                    value={convertModule}
                    onChange={(e) =>
                      setConvertModule(e.target.value as TaskModule)
                    }
                  >
                    {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
                      <option key={m} value={m}>
                        {MODULE_META[m].label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Ưu tiên</Label>
                  <Select
                    value={convertPriority}
                    onChange={(e) =>
                      setConvertPriority(e.target.value as TaskPriority)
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
                  <Label>Hạn chót (tùy chọn)</Label>
                  <Input
                    type="date"
                    value={convertDueAt}
                    onChange={(e) => setConvertDueAt(e.target.value)}
                  />
                </div>
              </div>
              <Button
                size="sm"
                onClick={() =>
                  void handleConvert(potentialDuplicates.length > 0)
                }
              >
                {potentialDuplicates.length > 0 ? (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Vẫn tạo công việc mới (đã kiểm tra trùng)
                  </>
                ) : (
                  <>
                    <ArrowRightCircle className="h-3.5 w-3.5" />
                    Chuyển thành công việc mới
                  </>
                )}
              </Button>
            </div>

            {/* Option 2: Link to existing task */}
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 space-y-2.5">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                2. Liên kết với công việc đã tồn tại
              </p>
              <div className="flex gap-2">
                <Select
                  value={linkTaskId}
                  onChange={(e) => setLinkTaskId(e.target.value)}
                  className="flex-1"
                >
                  <option value="">Chọn công việc hiện có...</option>
                  {activeTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.display_id} — {t.title}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!linkTaskId}
                  onClick={() => void handleLink()}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Liên kết
                </Button>
              </div>
            </div>

            {/* Option 3: Request Clarification */}
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 space-y-2.5">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                3. Yêu cầu làm rõ thông tin
              </p>
              <div className="flex gap-2">
                <Input
                  value={clarifyNote}
                  onChange={(e) => setClarifyNote(e.target.value)}
                  placeholder="Ghi rõ câu hỏi hoặc dữ kiện còn thiếu..."
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await InboxRepository.updateStatus(
                      activeItem.id,
                      "NEEDS_CLARIFICATION",
                      clarifyNote || "Cần bổ sung chi tiết trước khi thực hiện.",
                    );
                    toast.success("Đã chuyển sang trạng thái Cần làm rõ.");
                    setActiveItem(null);
                  }}
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Cần làm rõ
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
