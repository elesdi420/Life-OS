"use client";

import React from "react";
import { Keyboard } from "lucide-react";
import { type AppLocale, tr } from "@/lib/i18n";
import { Modal } from "@/components/ui/primitives";

function KeyCap({ keys }: { keys: string[] }) {
  return (
    <span className="inline-flex items-center gap-1 shrink-0">
      {keys.map((k, idx) => (
        <React.Fragment key={`${k}-${idx}`}>
          {idx > 0 && <span className="text-[10px] text-slate-400">+</span>}
          <kbd className="inline-flex min-w-6 items-center justify-center rounded-md border border-slate-900/12 bg-slate-900/[0.05] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:border-white/15 dark:bg-white/[0.08] dark:text-slate-200">
            {k}
          </kbd>
        </React.Fragment>
      ))}
    </span>
  );
}

export function ShortcutsModal({
  open,
  onClose,
  locale,
}: {
  open: boolean;
  onClose: () => void;
  locale: AppLocale;
}) {
  const t = (vi: string, en: string) => tr(locale, vi, en);

  const groups: Array<{
    title: string;
    items: Array<{ label: string; keys: string[] }>;
  }> = [
    {
      title: t("Thao tác tức thì (Mọi màn hình)", "Instant Actions (Anywhere)"),
      items: [
        { label: t("Mở bảng lệnh Spotlight", "Open Spotlight Command Palette"), keys: ["⌘", "K"] },
        { label: t("Tìm nhanh & Chạy lệnh", "Quick Search & Commands"), keys: ["/"] },
        { label: t("Tạo công việc mới", "Create New Task"), keys: ["C"] },
        { label: t("Ghi nhanh vào Universal Inbox", "Quick Capture to Inbox"), keys: ["I"] },
        { label: t("Thu gọn / Mở rộng thanh điều hướng", "Collapse / Expand Sidebar"), keys: ["["] },
        { label: t("Lưu nhanh biểu mẫu / chi tiết việc", "Submit Modal / Save Drawer"), keys: ["⌘", "↵"] },
        { label: t("Mở bảng phím tắt này", "Open Keyboard Shortcuts"), keys: ["?"] },
      ],
    },
    {
      title: t("Điều hướng siêu tốc (Nhấn G rồi phím đích)", "Fast Go-To Navigation (Press G then key)"),
      items: [
        { label: t("Command Center — Tổng quan", "Command Center — Overview"), keys: ["G", "D"] },
        { label: t("Trọng tâm hôm nay (Top 3)", "Daily Focus (Top 3)"), keys: ["G", "F"] },
        { label: t("Universal Inbox", "Universal Inbox"), keys: ["G", "I"] },
        { label: t("Sổ Công việc — Master Task Registry", "Master Task Registry"), keys: ["G", "T"] },
        { label: t("Ma trận Eisenhower", "Eisenhower Matrix"), keys: ["G", "M"] },
        { label: t("Bảng Kanban", "Kanban Board"), keys: ["G", "K"] },
        { label: t("Lịch điều hành", "Operations Calendar"), keys: ["G", "C"] },
        { label: t("Tài chính — Finance Tracker", "Finance Tracker"), keys: ["G", "W"] },
        { label: t("Không gian Dự án", "Projects Hub"), keys: ["G", "P"] },
        { label: t("Vận hành AI & Cầu nối Prompt", "AI Operations & Bridge"), keys: ["G", "A"] },
        { label: t("Trung tâm Phê duyệt", "Approval Center"), keys: ["G", "V"] },
        { label: t("Báo cáo & Review tuần", "Weekly Review"), keys: ["G", "R"] },
        { label: t("Cài đặt hệ thống", "Settings"), keys: ["G", "S"] },
      ],
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("Phím tắt Năng suất — Keyboard Shortcuts", "Productivity Keyboard Shortcuts")}
      description={t(
        "Thao tác toàn bộ không gian làm việc mà không cần rời tay khỏi bàn phím.",
        "Operate your entire workspace without lifting your hands off the keyboard.",
      )}
      maxWidthClass="max-w-2xl"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {groups.map((group) => (
          <div
            key={group.title}
            className="rounded-2xl border border-slate-900/[0.08] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]"
          >
            <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Keyboard className="h-3.5 w-3.5 text-[#007AFF]" />
              {group.title}
            </p>
            <ul className="space-y-1.5">
              {group.items.map((item) => (
                <li
                  key={item.label}
                  className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-900/[0.05] last:border-b-0 dark:border-white/[0.06]"
                >
                  <span className="text-slate-700 dark:text-slate-200">{item.label}</span>
                  <KeyCap keys={item.keys} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
