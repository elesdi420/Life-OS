"use client";

import React, { useState } from "react";
import { Inbox, Plus } from "lucide-react";
import { toast } from "sonner";
import type { InboxSourceType } from "@/domain/entities/types";
import { InboxRepository } from "@/lib/repositories";
import { type AppLocale, tr } from "@/lib/i18n";
import { Button, Input, Label, Modal, Select, Textarea } from "@/components/ui/primitives";

export function QuickInboxModal({
  open,
  onClose,
  locale,
}: {
  open: boolean;
  onClose: () => void;
  locale: AppLocale;
}) {
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [sourceType, setSourceType] = useState<InboxSourceType>("NOTE");
  const [saving, setSaving] = useState(false);

  const handleSave = async (keepOpen: boolean) => {
    const clean = title.trim();
    if (clean.length < 2 || saving) return;
    setSaving(true);
    try {
      await InboxRepository.create({
        title: clean,
        content: content.trim() || null,
        source_type: sourceType,
        source_reference: "Quick Capture (I)",
        is_demo: false,
      });
      setTitle("");
      setContent("");
      toast.success(t(`Đã ghi vào Inbox: "${clean}"`, `Captured to Inbox: "${clean}"`));
      if (!keepOpen) onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể lưu vào Inbox.", "Could not capture item."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("Ghi nhanh vào Universal Inbox", "Quick Capture to Inbox")}
      description={t(
        "Chụp ngay ý tưởng, đầu việc hoặc ghi chú mà không rời trang hiện tại (phím tắt I).",
        "Capture an idea, follow-up, or note without leaving your current view (shortcut I).",
      )}
      maxWidthClass="max-w-lg"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave(false);
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            void handleSave(false);
          }
        }}
        className="space-y-3"
      >
        <div>
          <Label htmlFor="quick-inbox-title">{t("Đầu mục / Ý tưởng *", "Item / Thought *")}</Label>
          <Input
            id="quick-inbox-title"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t(
              "VD: Gọi lại đối tác hạ tầng, kiểm tra hóa đơn cloud...",
              "e.g. Follow up with cloud vendor, review SaaS renewal...",
            )}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="sm:col-span-2">
            <Label htmlFor="quick-inbox-note">{t("Ghi chú bổ sung (tùy chọn)", "Extra note (optional)")}</Label>
            <Textarea
              id="quick-inbox-note"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t("Ngữ cảnh ngắn gọn...", "Brief context...")}
              className="min-h-[64px]"
            />
          </div>
          <div>
            <Label htmlFor="quick-inbox-type">{t("Phân loại", "Type")}</Label>
            <Select
              id="quick-inbox-type"
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as InboxSourceType)}
            >
              <option value="NOTE">{t("Ghi chú", "Quick Note")}</option>
              <option value="IDEA">{t("Ý tưởng", "Idea")}</option>
              <option value="FOLLOW_UP">{t("Theo dõi", "Follow-up")}</option>
              <option value="MANUAL">{t("Thủ công", "Manual")}</option>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-900/[0.07] dark:border-white/[0.08]">
          <span className="text-[11px] text-slate-400">
            {t("Enter / ⌘↵ để lưu nhanh", "Press Enter / ⌘↵ to save")}
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <Button
              variant="outline"
              size="sm"
              disabled={title.trim().length < 2 || saving}
              onClick={() => void handleSave(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("Lưu & Thêm tiếp", "Save & Add Another")}
            </Button>
            <Button type="submit" size="sm" disabled={title.trim().length < 2 || saving}>
              <Inbox className="h-3.5 w-3.5" />
              {t("Lưu vào Inbox", "Capture")}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
