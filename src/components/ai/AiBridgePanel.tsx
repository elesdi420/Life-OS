"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Inbox,
  ListChecks,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import type { TaskModule, TaskPriority } from "@/domain/entities/types";
import {
  buildContextBriefingPrompt,
  parseAiOutputToProposals,
  type AiParsedProposal,
  type AiParseResult,
  type AiPromptPreset,
  type AiProposalKind,
  type AiSourceTool,
} from "@/domain/rules/aiBridgeRules";
import { getModuleLabel, MODULE_META, PRIORITY_META } from "@/domain/rules/taskRules";
import { AiBridgeRepository } from "@/lib/repositories";
import {
  useApprovals,
  useInboxItems,
  useProjectSpaces,
  useTasks,
  useUserProfile,
} from "@/hooks/usePersonalOS";
import { DEFAULT_TIMEZONE, getDateKeyInTimezone } from "@/lib/dates";
import { resolveAppLocale, tr } from "@/lib/i18n";
import {
  AlertBanner,
  Badge,
  Button,
  Input,
  Label,
  Select,
  Textarea,
} from "@/components/ui/primitives";

const SOURCE_TOOLS: AiSourceTool[] = [
  "ChatGPT",
  "Claude",
  "Gemini",
  "Codex",
  "Cursor",
  "DOT",
  "Other",
];

function buildSampleAiOutput(isEn: boolean, todayKey: string): string {
  return JSON.stringify(
    {
      tasks: [
        {
          title: isEn
            ? "Publish Founder Beta changelog & landing QA"
            : "Hoàn thiện QA trang Landing & phát hành bản Beta",
          module: "PROJECTS",
          priority: "P1",
          quadrant: "Q1",
          due_at: todayKey,
          next_action: isEn
            ? "Run mobile viewport check and publish release note"
            : "Kiểm tra giao diện di động và đăng ghi chú phát hành",
          description: isEn
            ? "Suggested by external AI review based on open launch tasks."
            : "Đề xuất từ AI ngoài sau khi rà soát danh sách công việc đang mở.",
        },
      ],
      inbox_items: [
        {
          title: isEn
            ? "Draft Reddit r/SideProject launch post"
            : "Phác thảo bài giới thiệu sản phẩm trên cộng đồng Founder",
          content: isEn
            ? "Highlight Local-First privacy, zero bank credentials, and multi-currency tracking."
            : "Nhấn mạnh Local-First bảo mật, không đòi mật khẩu ngân hàng và đa tiền tệ.",
        },
      ],
      approvals: [
        {
          requested_action: isEn
            ? "Enable Polar.sh production checkout webhook"
            : "Kích hoạt webhook thanh toán Polar.sh trên môi trường thật",
          risk_level: "HIGH",
          scope: isEn
            ? "Production billing webhook endpoint only — no pricing change"
            : "Chỉ áp dụng cho endpoint webhook thanh toán Production",
        },
      ],
    },
    null,
    2,
  );
}

export function AiBridgePanel({
  initialTab = "prompt",
  onApplied,
}: {
  initialTab?: "prompt" | "import";
  onApplied?: () => void;
}) {
  const profile = useUserProfile();
  const tasks = useTasks();
  const inboxItems = useInboxItems();
  const approvals = useApprovals();
  const projects = useProjectSpaces();

  const locale = useMemo(() => resolveAppLocale(profile?.locale), [profile?.locale]);
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const currency = (profile?.currency ?? "VND").toUpperCase();
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);

  const [activeTab, setActiveTab] = useState<"prompt" | "import">(initialTab);
  const [preset, setPreset] = useState<AiPromptPreset>("DAILY_BRIEFING");
  const [userGoalNote, setUserGoalNote] = useState("");

  const [sourceTool, setSourceTool] = useState<AiSourceTool>("ChatGPT");
  const [rawAiOutput, setRawAiOutput] = useState("");
  const [parseResult, setParseResult] = useState<AiParseResult | null>(null);
  const [editableProposals, setEditableProposals] = useState<AiParsedProposal[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [applying, setApplying] = useState(false);

  const generatedPrompt = useMemo(
    () =>
      buildContextBriefingPrompt({
        preset,
        locale,
        todayKey,
        timezone,
        currency,
        tasks,
        inboxItems,
        approvals,
        projects,
        userGoalNote,
      }),
    [preset, locale, todayKey, timezone, currency, tasks, inboxItems, approvals, projects, userGoalNote],
  );

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      toast.success(
        t(
          "Đã sao chép Briefing Prompt! Hãy dán vào ChatGPT / Claude / Gemini / Codex.",
          "Briefing Prompt copied! Paste it into ChatGPT, Claude, Gemini, or Codex.",
        ),
      );
    } catch {
      toast.error(t("Không thể sao chép tự động — hãy bôi đen và copy thủ công.", "Clipboard blocked — please copy manually."));
    }
  };

  const handleParse = (inputOverride?: string) => {
    const content = inputOverride ?? rawAiOutput;
    const res = parseAiOutputToProposals(content, {
      existingTasks: tasks,
      existingInbox: inboxItems,
      sourceTool,
    });
    setParseResult(res);
    setEditableProposals(res.proposals);
    // Default-select non-duplicate items; keep flagged duplicates unchecked until human opts in
    const initialSelected = new Set(
      res.proposals.filter((p) => !p.duplicateOf).map((p) => p.id),
    );
    setSelectedIds(initialSelected);
    if (!res.valid) {
      toast.error(res.errors[0] ?? t("Không trích xuất được đề xuất.", "Could not parse proposals."));
    } else {
      toast.success(
        t(
          `Đã trích xuất ${res.proposals.length} đề xuất (${res.parserMode}) — vui lòng kiểm duyệt trước khi lưu.`,
          `Extracted ${res.proposals.length} proposal(s) via ${res.parserMode} — review before approving.`,
        ),
      );
    }
  };

  const toggleProposal = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const updateProposal = (id: string, patch: Partial<AiParsedProposal>) => {
    setEditableProposals((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const selectedProposals = useMemo(
    () => editableProposals.filter((p) => selectedIds.has(p.id)),
    [editableProposals, selectedIds],
  );

  const handleApply = async () => {
    if (selectedProposals.length === 0) return;
    setApplying(true);
    try {
      const res = await AiBridgeRepository.applyApprovedProposals(selectedProposals, {
        sourceTool,
      });
      toast.success(
        t(
          `Đã áp dụng đề xuất từ ${sourceTool}: +${res.tasksCreated} Task, +${res.inboxCreated} Inbox, +${res.approvalsCreated} Approval.`,
          `Applied ${sourceTool} proposals: +${res.tasksCreated} Task(s), +${res.inboxCreated} Inbox, +${res.approvalsCreated} Approval(s).`,
        ),
      );
      setRawAiOutput("");
      setParseResult(null);
      setEditableProposals([]);
      setSelectedIds(new Set());
      onApplied?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể áp dụng đề xuất.", "Could not apply proposals."));
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="tahoe-segmented inline-flex rounded-full p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("prompt")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-all cursor-pointer ${
              activeTab === "prompt"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#007AFF]" />
            {t("1. Tạo Briefing Prompt 1-Click", "1. One-Click Briefing Prompt")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("import")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-all cursor-pointer ${
              activeTab === "import"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <ClipboardPaste className="h-3.5 w-3.5 text-emerald-600" />
            {t("2. Dán & Duyệt Output từ AI", "2. Paste & Approve AI Output")}
          </button>
        </div>

        <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 text-[11px]">
          {t("0 API Key • Human-Approved (BR-020)", "Zero API Key • Human-Approved (BR-020)")}
        </Badge>
      </div>

      {/* TAB 1: ONE-CLICK CONTEXT BRIEFING PROMPT */}
      {activeTab === "prompt" && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: "DAILY_BRIEFING" as const,
                  title: t("Tóm tắt & Ưu tiên Ngày/Tuần", "Daily / Weekly Briefing"),
                  desc: t(
                    "Gửi ChatGPT / Claude / Gemini để rà việc quá hạn & chọn ưu tiên.",
                    "Ask ChatGPT / Claude / Gemini to triage overdue items & focus.",
                  ),
                },
                {
                  id: "PROJECT_BREAKDOWN" as const,
                  title: t("Chia nhỏ Sprint Dự án", "Project Sprint Breakdown"),
                  desc: t(
                    "Gửi Codex / Cursor / Claude để tách dự án thành task & next action.",
                    "Ask Codex / Cursor / Claude to split projects into verifiable tasks.",
                  ),
                },
                {
                  id: "INBOX_AUDIT" as const,
                  title: t("Rà soát Inbox & Rủi ro", "Inbox & Risk Audit"),
                  desc: t(
                    "Gửi DOT / Ops AI để phân loại Inbox và gắn cờ Approval tác động cao.",
                    "Triage unprocessed inbox items and stage high-impact approvals.",
                  ),
                },
              ]
            ).map((item) => {
              const active = preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPreset(item.id)}
                  className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                    active
                      ? "border-[#007AFF] bg-[#007AFF]/[0.08] ring-1 ring-[#007AFF]/40"
                      : "border-slate-900/[0.08] bg-white/55 hover:bg-white/80 dark:border-white/[0.08] dark:bg-white/[0.03]"
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {item.desc}
                  </p>
                </button>
              );
            })}
          </div>

          <div>
            <Label htmlFor="ai-focus-note">
              {t("Ghi chú / Câu hỏi trọng tâm gửi kèm AI (tùy chọn)", "Extra Focus / Question for AI (optional)")}
            </Label>
            <Input
              id="ai-focus-note"
              value={userGoalNote}
              onChange={(e) => setUserGoalNote(e.target.value)}
              placeholder={t(
                "VD: Tuần này tôi chỉ có 12 giờ cho dự án phụ, hãy giúp tôi cắt gọn 3 việc quan trọng nhất...",
                "e.g. I only have 12 hours this week for my SaaS launch — help me cut scope to 3 shippable tasks...",
              )}
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="ai-prompt-preview" className="mb-0">
                {t("Briefing Prompt sẵn sàng sao chép (đã kèm chuẩn JSON để dán ngược)", "Ready-to-Copy Briefing Prompt (includes Paste-Back JSON contract)")}
              </Label>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button size="sm" onClick={() => void handleCopyPrompt()}>
                  <Copy className="h-3.5 w-3.5" />
                  {t("Sao chép Prompt", "Copy Prompt")}
                </Button>
                <a
                  href="https://chatgpt.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-300/80 bg-white/70 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#007AFF] hover:text-[#007AFF] dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-200"
                >
                  ChatGPT <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="https://claude.ai/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-300/80 bg-white/70 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#007AFF] hover:text-[#007AFF] dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-200"
                >
                  Claude <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="https://gemini.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-300/80 bg-white/70 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#007AFF] hover:text-[#007AFF] dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-200"
                >
                  Gemini <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
            <Textarea
              id="ai-prompt-preview"
              readOnly
              value={generatedPrompt}
              className="font-mono text-[11px] min-h-[200px]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              {t(
                "Bảo mật BR-014: Dữ liệu chỉ ở trên trình duyệt, chỉ đi ra ngoài khi chính bạn sao chép & dán.",
                "Privacy BR-014: Data stays local until you explicitly copy & paste it into your chosen AI tool.",
              )}
            </span>
            <Button size="sm" variant="outline" onClick={() => setActiveTab("import")}>
              {t("Đã có phản hồi AI? Chuyển sang Bước 2 →", "Got an AI reply? Go to Step 2 →")}
            </Button>
          </div>
        </div>
      )}

      {/* TAB 2: SMART AI OUTPUT IMPORTER */}
      {activeTab === "import" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <Label htmlFor="ai-source-tool">{t("Nguồn công cụ AI", "Source AI Tool")}</Label>
              <Select
                id="ai-source-tool"
                value={sourceTool}
                onChange={(e) => setSourceTool(e.target.value as AiSourceTool)}
              >
                {SOURCE_TOOLS.map((tool) => (
                  <option key={tool} value={tool}>
                    {tool}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2 flex flex-wrap justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const sample = buildSampleAiOutput(locale === "en", todayKey);
                  setRawAiOutput(sample);
                  handleParse(sample);
                }}
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                {t("Thử với phản hồi AI mẫu", "Load Sample AI Reply")}
              </Button>
              <Button size="sm" onClick={() => handleParse()}>
                <Bot className="h-3.5 w-3.5" />
                {t("Phân tích đề xuất", "Parse Proposals")}
              </Button>
            </div>
          </div>

          <div>
            <Label htmlFor="ai-raw-output">
              {t(
                "Dán kết quả từ ChatGPT / Claude / Gemini / Codex / Cursor (hỗ trợ JSON hoặc danh sách Markdown - [ ] ...)",
                "Paste output from ChatGPT / Claude / Gemini / Codex / Cursor (JSON block or Markdown checklist)",
              )}
            </Label>
            <Textarea
              id="ai-raw-output"
              value={rawAiOutput}
              onChange={(e) => setRawAiOutput(e.target.value)}
              placeholder={t(
                "Dán toàn bộ câu trả lời của AI vào đây...\nHỗ trợ cả khối ```json``` chuẩn lẫn gạch đầu dòng Markdown:\n- [ ] [P1] [Q1] Hoàn thiện trang giá (2026-12-25)",
                "Paste the full AI response here...\nSupports both ```json``` blocks and Markdown checklists:\n- [ ] [P1] [Q1] Ship pricing page (2026-12-25)",
              )}
              className="font-mono text-xs min-h-[140px]"
            />
          </div>

          {parseResult && !parseResult.valid && (
            <AlertBanner tone="danger" title={t("Chưa trích xuất được đề xuất", "No Proposals Extracted")}>
              {parseResult.errors.join(" ")}
            </AlertBanner>
          )}

          {parseResult && parseResult.valid && (
            <div className="space-y-3 rounded-2xl border border-slate-900/[0.08] bg-white/55 p-4 backdrop-blur-md dark:border-white/[0.08] dark:bg-white/[0.03]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {t("Kiểm duyệt đề xuất trước khi ghi vào sổ", "Review Proposals Before Saving")}
                  </span>
                  <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 text-[10px]">
                    {parseResult.parserMode}
                  </Badge>
                  <Badge className="bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 text-[10px] tabular-nums">
                    {selectedProposals.length} / {editableProposals.length} {t("đã chọn", "selected")}
                  </Badge>
                </div>

                {parseResult.summary.duplicates > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {t(
                      `${parseResult.summary.duplicates} mục nghi trùng (đã tự bỏ tick)`,
                      `${parseResult.summary.duplicates} potential duplicate(s) unchecked`,
                    )}
                  </span>
                )}
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {editableProposals.map((prop) => {
                  const checked = selectedIds.has(prop.id);
                  return (
                    <div
                      key={prop.id}
                      className={`rounded-xl border p-3 text-xs transition-colors ${
                        checked
                          ? "border-[#007AFF]/35 bg-white/85 dark:bg-slate-900/75"
                          : "border-slate-200/80 bg-slate-50/50 opacity-70 dark:border-slate-800 dark:bg-slate-950/40"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleProposal(prop.id)}
                          aria-label={t(`Chọn đề xuất ${prop.title}`, `Select proposal ${prop.title}`)}
                          className="mt-1 h-4 w-4 rounded accent-[#007AFF] cursor-pointer shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Select
                              aria-label={t("Đích lưu trữ", "Target destination")}
                              value={prop.kind}
                              onChange={(e) =>
                                updateProposal(prop.id, {
                                  kind: e.target.value as AiProposalKind,
                                })
                              }
                              className="h-7 w-32 text-[11px] font-semibold"
                            >
                              <option value="TASK">{t("→ Công việc", "→ Task")}</option>
                              <option value="INBOX">{t("→ Hộp thư đến", "→ Inbox")}</option>
                              <option value="APPROVAL">{t("→ Phê duyệt", "→ Approval")}</option>
                            </Select>

                            {prop.kind === "TASK" && (
                              <>
                                <Select
                                  aria-label={t("Phân hệ", "Module")}
                                  value={prop.module}
                                  onChange={(e) =>
                                    updateProposal(prop.id, {
                                      module: e.target.value as TaskModule,
                                    })
                                  }
                                  className="h-7 w-32 text-[11px]"
                                >
                                  {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
                                    <option key={m} value={m}>
                                      {getModuleLabel(m, locale)}
                                    </option>
                                  ))}
                                </Select>
                                <Select
                                  aria-label={t("Ưu tiên", "Priority")}
                                  value={prop.priority}
                                  onChange={(e) =>
                                    updateProposal(prop.id, {
                                      priority: e.target.value as TaskPriority,
                                    })
                                  }
                                  className="h-7 w-20 text-[11px]"
                                >
                                  {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                                    <option key={p} value={p}>
                                      {p}
                                    </option>
                                  ))}
                                </Select>
                              </>
                            )}

                            {prop.kind === "APPROVAL" && (
                              <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 text-[10px]">
                                <ShieldCheck className="h-3 w-3" />
                                {prop.risk_level}
                              </Badge>
                            )}
                            {prop.due_at && (
                              <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 text-[10px] tabular-nums">
                                {prop.due_at}
                              </Badge>
                            )}
                            {prop.duplicateOf && (
                              <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 text-[10px]">
                                {t(`Trùng: ${prop.duplicateOf.label}`, `Duplicate: ${prop.duplicateOf.label}`)}
                              </Badge>
                            )}
                          </div>

                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {prop.title}
                          </p>
                          {prop.next_action && prop.kind === "TASK" && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-400">
                              → {prop.next_action}
                            </p>
                          )}
                          {prop.detail && prop.detail !== prop.next_action && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {prop.detail}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-900/[0.08] dark:border-white/[0.08]">
                <div className="flex items-center gap-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <ListChecks className="h-3.5 w-3.5 text-[#007AFF]" />
                    {selectedProposals.filter((p) => p.kind === "TASK").length} Task
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Inbox className="h-3.5 w-3.5 text-emerald-600" />
                    {selectedProposals.filter((p) => p.kind === "INBOX").length} Inbox
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
                    {selectedProposals.filter((p) => p.kind === "APPROVAL").length} Approval
                  </span>
                </div>
                <Button
                  disabled={applying || selectedProposals.length === 0}
                  onClick={() => void handleApply()}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {t(
                    `Duyệt & Áp dụng ${selectedProposals.length} mục đã chọn`,
                    `Approve & Apply ${selectedProposals.length} Selected`,
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
