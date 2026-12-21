"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowRightCircle,
  ClipboardPaste,
  CopyX,
  HelpCircle,
  Inbox,
  Link2,
  Plus,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import type {
  InboxItem,
  InboxSourceType,
  Task,
  TaskModule,
  TaskPriority,
} from "@/domain/entities/types";
import { getModuleLabel, MODULE_META, PRIORITY_META } from "@/domain/rules/taskRules";
import { resolveAppLocale, tr } from "@/lib/i18n";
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
import { AiBridgePanel } from "@/components/ai/AiBridgePanel";

const SOURCE_LABELS: Record<InboxSourceType, { vi: string; en: string }> = {
  MANUAL: { vi: "Nhập thủ công", en: "Manual Entry" },
  NOTE: { vi: "Ghi chú nhanh", en: "Quick Note" },
  IDEA: { vi: "Ý tưởng", en: "Idea" },
  FOLLOW_UP: { vi: "Yêu cầu theo dõi", en: "Follow-up" },
  CHATGPT_HANDOFF: { vi: "Bàn giao ChatGPT", en: "ChatGPT Handoff" },
  DOT_HANDOFF: { vi: "Bàn giao DOT", en: "DOT Handoff" },
  CODEX_HANDOFF: { vi: "Bàn giao Codex", en: "Codex Handoff" },
  EXTERNAL_REF: { vi: "Tham chiếu ngoài", en: "External Reference" },
};

const INBOX_STATUS_LABELS: Record<
  InboxItem["status"],
  { vi: string; en: string; color: string }
> = {
  UNPROCESSED: { vi: "Chưa xử lý", en: "Unprocessed", color: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" },
  CONVERTED: { vi: "Đã chuyển thành công việc", en: "Converted to Task", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" },
  LINKED: { vi: "Đã liên kết công việc", en: "Linked to Task", color: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200" },
  NEEDS_CLARIFICATION: { vi: "Cần làm rõ", en: "Needs Clarification", color: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200" },
  DUPLICATE: { vi: "Trùng lặp", en: "Duplicate", color: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200" },
  ARCHIVED: { vi: "Đã lưu trữ", en: "Archived", color: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
};

export default function InboxPage() {
  const profile = useUserProfile();
  const inboxItems = useInboxItems();
  const tasks = useTasks();

  const locale = resolveAppLocale(profile?.locale);
  const t = (vi: string, en: string) => tr(locale, vi, en);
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
  const [aiModalTab, setAiModalTab] = useState<"prompt" | "import" | null>(null);

  const filteredItems = useMemo(() => {
    if (statusFilter === "ALL") return inboxItems;
    return inboxItems.filter((item) => item.status === statusFilter);
  }, [inboxItems, statusFilter]);

  const activeTasks = useMemo(
    () => tasks.filter((task) => task.archived_at === null),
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
      toast.success(t("Đã ghi nhận vào Universal Inbox.", "Captured into Universal Inbox."));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể thêm vào Inbox.", "Could not capture item."));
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
      toast.success(t(`Đã chuyển thành công việc ${task.display_id}.`, `Converted to task ${task.display_id}.`));
      setActiveItem(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể chuyển đổi.", "Could not convert item."));
    }
  };

  const handleLink = async () => {
    if (!activeItem || !linkTaskId) return;
    try {
      await InboxRepository.linkToTask(activeItem.id, linkTaskId);
      toast.success(t("Đã liên kết mục Inbox với công việc có sẵn.", "Linked inbox item to existing task."));
      setActiveItem(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể liên kết.", "Could not link item."));
    }
  };

  const handleQuickConvert = async (item: InboxItem) => {
    try {
      const dupes = await InboxRepository.findPotentialDuplicates(item);
      if (dupes.length > 0) {
        await openProcessModal(item);
        toast.warning(
          t(
            `Phát hiện ${dupes.length} công việc tương tự — vui lòng rà soát trước khi chuyển (FR-006).`,
            `Found ${dupes.length} similar task(s) — please review before converting (FR-006).`,
          ),
        );
        return;
      }
      const task = await InboxRepository.convertToTask(item.id, {
        module: profile?.preferences.default_task_module ?? "COMMAND",
        priority: profile?.preferences.default_task_priority ?? "P2",
        due_at: null,
        allowDuplicate: false,
      });
      toast.success(
        t(`Đã chuyển nhanh thành công việc ${task.display_id}.`, `Quick-converted to task ${task.display_id}.`),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể chuyển đổi.", "Could not convert item."));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("Hộp thư đến — Universal Inbox", "Universal Inbox")}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {t(
              "Thu thập nhanh ghi chú, ý tưởng, yêu cầu theo dõi và thông tin bàn giao • Tự động đối chiếu trùng lặp trước khi chuyển thành công việc (FR-006).",
              "Quickly capture notes, ideas, follow-ups, and AI handoffs • Automatic duplicate check before converting into tasks (FR-006).",
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setAiModalTab("prompt")}>
            <Sparkles className="h-3.5 w-3.5 text-[#007AFF]" />
            {t("Briefing Prompt AI", "AI Briefing Prompt")}
          </Button>
          <Button size="sm" onClick={() => setAiModalTab("import")}>
            <ClipboardPaste className="h-3.5 w-3.5" />
            {t("Dán Output từ AI", "Paste AI Output")}
          </Button>
        </div>
      </div>

      {/* Quick Capture Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("Thu thập nhanh vào Inbox", "Quick Capture to Inbox")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCapture}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.requestSubmit();
              }
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Label htmlFor="inbox-title">{t("Tiêu đề / Đầu mục *", "Title / Item *")}</Label>
                <Input
                  id="inbox-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t(
                    "Nhập nhanh ghi chú, việc cần nhớ hoặc ý tưởng...",
                    "Type a quick note, reminder, or idea...",
                  )}
                  required
                />
              </div>
              <div>
                <Label htmlFor="inbox-source-type">{t("Loại nguồn", "Source Type")}</Label>
                <Select
                  id="inbox-source-type"
                  value={sourceType}
                  onChange={(e) =>
                    setSourceType(e.target.value as InboxSourceType)
                  }
                >
                  {(Object.keys(SOURCE_LABELS) as InboxSourceType[]).map((st) => (
                    <option key={st} value={st}>
                      {t(SOURCE_LABELS[st].vi, SOURCE_LABELS[st].en)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Label htmlFor="inbox-content">{t("Nội dung chi tiết", "Details")}</Label>
                <Textarea
                  id="inbox-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={t(
                    "Ngữ cảnh, ghi chú bổ sung (tránh thông tin mật của công ty)...",
                    "Context or extra notes (avoid confidential employer data)...",
                  )}
                  className="min-h-[60px]"
                />
              </div>
              <div className="flex flex-col justify-between gap-2">
                <div>
                  <Label htmlFor="inbox-source-ref">{t("Mã / Nguồn tham chiếu", "Source Reference")}</Label>
                  <Input
                    id="inbox-source-ref"
                    value={sourceReference}
                    onChange={(e) => setSourceReference(e.target.value)}
                    placeholder={t("VD: DOT #12, Drive...", "e.g. ChatGPT #12, Drive...")}
                  />
                </div>
                <Button type="submit" className="w-full">
                  <Plus className="h-4 w-4" />
                  {t("Lưu vào Inbox", "Capture to Inbox")}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Filter & List */}
      <div className="tahoe-segmented inline-flex flex-wrap gap-1 rounded-2xl sm:rounded-full p-1">
        {[
          { key: "UNPROCESSED", label: t("Chưa xử lý", "Unprocessed") },
          { key: "NEEDS_CLARIFICATION", label: t("Cần làm rõ", "Needs Clarification") },
          { key: "CONVERTED", label: t("Đã chuyển việc", "Converted") },
          { key: "LINKED", label: t("Đã liên kết", "Linked") },
          { key: "DUPLICATE", label: t("Trùng lặp", "Duplicate") },
          { key: "ARCHIVED", label: t("Đã lưu trữ", "Archived") },
          { key: "ALL", label: t("Tất cả", "All") },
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
          title={t("Không có mục nào trong bộ lọc này", "No items in this view")}
          description={t(
            "Mọi đầu mục mới thu thập sẽ xuất hiện tại đây để bạn phân loại và xử lý gọn gàng.",
            "Captured items appear here so you can triage, link, or convert them cleanly.",
          )}
        />
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const linkedTask = item.linked_task_id
              ? tasks.find((task) => task.id === item.linked_task_id)
              : null;
            return (
              <Card key={item.id}>
                <CardContent className="pt-4 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className={INBOX_STATUS_LABELS[item.status].color}>
                        {t(INBOX_STATUS_LABELS[item.status].vi, INBOX_STATUS_LABELS[item.status].en)}
                      </Badge>
                      <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {t(SOURCE_LABELS[item.source_type].vi, SOURCE_LABELS[item.source_type].en)}
                      </Badge>
                      {item.is_demo && <DemoBadge />}
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {formatDateTimeDisplay(item.received_at, {
                          timezone,
                          dateFormat,
                          locale: profile?.locale,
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
                        {t("Nguồn:", "Source:")} <span className="font-mono">{item.source_reference}</span>
                      </p>
                    )}
                    {linkedTask && (
                      <p className="text-xs text-indigo-600 dark:text-indigo-400">
                        {t("Liên kết công việc:", "Linked task:")}{" "}
                        <strong>
                          {linkedTask.display_id} — {linkedTask.title}
                        </strong>
                      </p>
                    )}
                    {item.clarification_note && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        {t("Yêu cầu làm rõ:", "Clarification:")} {item.clarification_note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(item.status === "UNPROCESSED" ||
                      item.status === "NEEDS_CLARIFICATION") && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleQuickConvert(item)}
                          title={t("Chuyển thành công việc 1 chạm (tự kiểm tra trùng trước)", "1-click convert to Task (checks duplicates first)")}
                        >
                          <Zap className="h-3.5 w-3.5 text-[#007AFF]" />
                          {t("Chuyển nhanh", "Quick Task")}
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => void openProcessModal(item)}
                        >
                          <ArrowRightCircle className="h-3.5 w-3.5" />
                          {t("Xử lý / Chuyển việc", "Triage / Convert")}
                        </Button>
                      </>
                    )}
                    {item.status !== "DUPLICATE" && item.status !== "ARCHIVED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const restoreStatus =
                            item.status === "NEEDS_CLARIFICATION" ? "NEEDS_CLARIFICATION" : "UNPROCESSED";
                          await InboxRepository.updateStatus(item.id, "DUPLICATE");
                          toast.success(t("Đã đánh dấu trùng lặp.", "Marked as duplicate."), {
                            action: {
                              label: t("Hoàn tác", "Undo"),
                              onClick: () => {
                                void InboxRepository.updateStatus(item.id, restoreStatus).then(() =>
                                  toast.success(t("Đã hoàn tác mục Inbox.", "Restored inbox item.")),
                                );
                              },
                            },
                          });
                        }}
                      >
                        <CopyX className="h-3.5 w-3.5" />
                        {t("Trùng", "Duplicate")}
                      </Button>
                    )}
                    {item.status !== "ARCHIVED" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          const restoreStatus =
                            item.status === "NEEDS_CLARIFICATION" ? "NEEDS_CLARIFICATION" : "UNPROCESSED";
                          await InboxRepository.updateStatus(item.id, "ARCHIVED");
                          toast.success(t("Đã lưu trữ mục Inbox.", "Archived inbox item."), {
                            action: {
                              label: t("Hoàn tác", "Undo"),
                              onClick: () => {
                                void InboxRepository.updateStatus(item.id, restoreStatus).then(() =>
                                  toast.success(t("Đã khôi phục mục Inbox.", "Restored inbox item.")),
                                );
                              },
                            },
                          });
                        }}
                      >
                        <Archive className="h-3.5 w-3.5" />
                        {t("Lưu trữ", "Archive")}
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
        title={t("Xử lý mục Universal Inbox", "Triage Inbox Item")}
        description={activeItem?.title}
        maxWidthClass="max-w-xl"
      >
        {activeItem && (
          <div className="space-y-4">
            {potentialDuplicates.length > 0 && (
              <AlertBanner
                tone="warning"
                title={t(
                  `Phát hiện ${potentialDuplicates.length} công việc tương tự hoặc trùng nguồn tham chiếu`,
                  `Found ${potentialDuplicates.length} similar task(s) or matching source references`,
                )}
              >
                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                  {potentialDuplicates.map((d) => (
                    <li key={d.id}>
                      <strong>{d.display_id}</strong> — {d.title}
                    </li>
                  ))}
                </ul>
                <p className="mt-1">
                  {t(
                    "Khuyến nghị liên kết vào công việc có sẵn bên dưới để tránh tạo bản ghi trùng.",
                    "Consider linking to an existing task below to avoid duplicate records.",
                  )}
                </p>
              </AlertBanner>
            )}

            {/* Option 1: Convert to Task */}
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 space-y-3">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t(
                  "1. Chuyển thành công việc mới trong Master Task Registry",
                  "1. Convert into a new task in Master Task Registry",
                )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <Label>{t("Phân hệ", "Module")}</Label>
                  <Select
                    value={convertModule}
                    onChange={(e) =>
                      setConvertModule(e.target.value as TaskModule)
                    }
                  >
                    {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
                      <option key={m} value={m}>
                        {getModuleLabel(m, locale)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>{t("Ưu tiên", "Priority")}</Label>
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
                  <Label>{t("Hạn chót (tùy chọn)", "Due Date (optional)")}</Label>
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
                    {t(
                      "Vẫn tạo công việc mới (đã kiểm tra trùng)",
                      "Create Task Anyway (Duplicate Checked)",
                    )}
                  </>
                ) : (
                  <>
                    <ArrowRightCircle className="h-3.5 w-3.5" />
                    {t("Chuyển thành công việc mới", "Convert to New Task")}
                  </>
                )}
              </Button>
            </div>

            {/* Option 2: Link to existing task */}
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 space-y-2.5">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t("2. Liên kết với công việc đã tồn tại", "2. Link to an existing task")}
              </p>
              <div className="flex gap-2">
                <Select
                  value={linkTaskId}
                  onChange={(e) => setLinkTaskId(e.target.value)}
                  className="flex-1"
                >
                  <option value="">{t("Chọn công việc hiện có...", "Select an existing task...")}</option>
                  {activeTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.display_id} — {task.title}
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
                  {t("Liên kết", "Link")}
                </Button>
              </div>
            </div>

            {/* Option 3: Request Clarification */}
            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800 space-y-2.5">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t("3. Yêu cầu làm rõ thông tin", "3. Request clarification")}
              </p>
              <div className="flex gap-2">
                <Input
                  value={clarifyNote}
                  onChange={(e) => setClarifyNote(e.target.value)}
                  placeholder={t(
                    "Ghi rõ câu hỏi hoặc dữ kiện còn thiếu...",
                    "Specify missing details or open questions...",
                  )}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await InboxRepository.updateStatus(
                      activeItem.id,
                      "NEEDS_CLARIFICATION",
                      clarifyNote ||
                        t(
                          "Cần bổ sung chi tiết trước khi thực hiện.",
                          "Additional details required before execution.",
                        ),
                    );
                    toast.success(t("Đã chuyển sang trạng thái Cần làm rõ.", "Marked as Needs Clarification."));
                    setActiveItem(null);
                  }}
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  {t("Cần làm rõ", "Needs Clarification")}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* BL-009: Smart AI Output Importer & Briefing Prompt Modal */}
      <Modal
        open={Boolean(aiModalTab)}
        onClose={() => setAiModalTab(null)}
        title={t(
          "Cầu nối AI Thông minh — Briefing Prompt & Dán Output (BL-009)",
          "Smart AI Bridge — Briefing Prompt & Output Importer (BL-009)",
        )}
        description={t(
          "Trích xuất đề xuất từ ChatGPT / Claude / Gemini / Codex / Cursor có kiểm duyệt chủ sở hữu trước khi lưu.",
          "Extract proposals from ChatGPT / Claude / Gemini / Codex / Cursor with explicit human approval before saving.",
        )}
        maxWidthClass="max-w-3xl"
      >
        {aiModalTab && (
          <AiBridgePanel
            key={aiModalTab}
            initialTab={aiModalTab}
            onApplied={() => setAiModalTab(null)}
          />
        )}
      </Modal>
    </div>
  );
}
