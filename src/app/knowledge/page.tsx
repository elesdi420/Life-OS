"use client";

import React, { useMemo, useState } from "react";
import { Edit3, Library, Pin, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { KnowledgeNote, TaskModule } from "@/domain/entities/types";
import { MODULE_META } from "@/domain/rules/taskRules";
import { KnowledgeRepository } from "@/lib/repositories";
import {
  useKnowledgeNotes,
  useTasks,
  useUserProfile,
} from "@/hooks/usePersonalOS";
import { DEFAULT_TIMEZONE, formatDateTimeDisplay } from "@/lib/dates";
import {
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

export default function KnowledgeBasePage() {
  const profile = useUserProfile();
  const notes = useKnowledgeNotes();
  const tasks = useTasks();

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";

  const [query, setQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<KnowledgeNote | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (moduleFilter !== "ALL" && n.module !== moduleFilter) return false;
        if (q) {
          const hay = `${n.title} ${n.content} ${n.tags.join(" ")} ${n.source_reference ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at));
  }, [notes, query, moduleFilter]);

  const activeTasks = useMemo(() => tasks.filter((t) => t.archived_at === null), [tasks]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const tags = String(fd.get("tags") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      title: String(fd.get("title") ?? ""),
      content: String(fd.get("content") ?? ""),
      module: String(fd.get("module") ?? "COMMAND") as TaskModule,
      tags,
      linked_task_id: String(fd.get("linked_task_id") ?? "") || null,
      source_reference: String(fd.get("source_reference") ?? "").trim() || null,
      pinned: fd.get("pinned") === "on",
      is_demo: false,
    };

    try {
      if (editing) {
        await KnowledgeRepository.update(editing.id, payload);
        toast.success("Đã cập nhật ghi chú tri thức.");
      } else {
        await KnowledgeRepository.create(payload);
        toast.success("Đã lưu ghi chú mới vào Kho tri thức.");
      }
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể lưu ghi chú.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Kho tri thức — Knowledge Base
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Lưu trữ ghi chú học tập, quy trình cá nhân, tài liệu an ninh mạng trừu tượng và liên kết với công việc (đồng bộ trong /sync FULL).
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Tạo ghi chú mới
        </Button>
      </div>

      <Card>
        <CardContent className="pt-4 pb-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tiêu đề, nội dung, thẻ tag..."
              className="pl-9"
            />
          </div>
          <Select aria-label="Lọc theo phân hệ" value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}>
            <option value="ALL">Tất cả phân hệ</option>
            {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
              <option key={m} value={m}>{MODULE_META[m].label}</option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Library className="h-5 w-5" />}
          title="Chưa có ghi chú phù hợp"
          description="Lưu lại tóm tắt kiến thức, quy trình cá nhân hoặc bài học để tra cứu nhanh."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((note) => {
            const linked = note.linked_task_id
              ? tasks.find((t) => t.id === note.linked_task_id)
              : null;
            return (
              <Card key={note.id} className={note.pinned ? "border-indigo-300 dark:border-indigo-800" : ""}>
                <CardContent className="pt-4 pb-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge className={MODULE_META[note.module].colorClass}>
                          {MODULE_META[note.module].label}
                        </Badge>
                        {note.pinned && (
                          <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                            Đã ghim
                          </Badge>
                        )}
                        {note.is_demo && <DemoBadge />}
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {note.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() =>
                          void KnowledgeRepository.update(note.id, { pinned: !note.pinned })
                        }
                        aria-label="Ghim ghi chú"
                      >
                        <Pin className={`h-3.5 w-3.5 ${note.pinned ? "text-indigo-600" : "text-slate-400"}`} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => {
                          setEditing(note);
                          setModalOpen(true);
                        }}
                        aria-label="Sửa ghi chú"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={async () => {
                          await KnowledgeRepository.remove(note.id);
                          toast.success("Đã xóa ghi chú.");
                        }}
                        aria-label="Xóa ghi chú"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      </Button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {note.content}
                  </p>

                  {note.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {note.tags.map((tag) => (
                        <span key={tag} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800">
                    <span>
                      {linked ? `Công việc: ${linked.display_id}` : note.source_reference ?? "Ghi chú cục bộ"}
                    </span>
                    <span className="tabular-nums">
                      {formatDateTimeDisplay(note.updated_at, { timezone, dateFormat })}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? "Chỉnh sửa ghi chú tri thức" : "Tạo ghi chú tri thức mới"}
        maxWidthClass="max-w-2xl"
      >
        {modalOpen && (
          <form key={editing?.id ?? "new"} onSubmit={handleSubmit} className="space-y-3">
            <div>
              <Label htmlFor="kn-title">Tiêu đề *</Label>
              <Input id="kn-title" name="title" defaultValue={editing?.title ?? ""} required />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="kn-mod">Phân hệ</Label>
                <Select id="kn-mod" name="module" defaultValue={editing?.module ?? "LEARNING"}>
                  {(Object.keys(MODULE_META) as TaskModule[]).map((m) => (
                    <option key={m} value={m}>{MODULE_META[m].label}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="kn-tags">Thẻ tag (phân tách bằng dấu phẩy)</Label>
                <Input id="kn-tags" name="tags" defaultValue={editing?.tags.join(", ") ?? ""} placeholder="cybersecurity, sales, checklist" />
              </div>
            </div>
            <div>
              <Label htmlFor="kn-content">Nội dung *</Label>
              <Textarea id="kn-content" name="content" defaultValue={editing?.content ?? ""} className="min-h-[160px]" required />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="kn-task">Liên kết công việc (tùy chọn)</Label>
                <Select id="kn-task" name="linked_task_id" defaultValue={editing?.linked_task_id ?? ""}>
                  <option value="">Không liên kết</option>
                  {activeTasks.map((t) => (
                    <option key={t.id} value={t.id}>{t.display_id} — {t.title}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="kn-src">Nguồn tham chiếu</Label>
                <Input id="kn-src" name="source_reference" defaultValue={editing?.source_reference ?? ""} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" name="pinned" defaultChecked={editing?.pinned ?? false} className="h-4 w-4 rounded" />
              <span>Ghim lên đầu Kho tri thức</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModalOpen(false)}>Hủy</Button>
              <Button type="submit">{editing ? "Lưu thay đổi" : "Lưu ghi chú"}</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
