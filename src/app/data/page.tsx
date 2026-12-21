"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import type { SyncDirection } from "@/domain/entities/types";
import type { SyncImportPreview } from "@/domain/rules/syncRules";
import {
  SyncRepository,
  WorkspaceRepository,
  type ConflictResolution,
} from "@/lib/repositories";
import { useHasDemoRecords, useUserProfile } from "@/hooks/usePersonalOS";
import { resolveAppLocale, tr } from "@/lib/i18n";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  Textarea,
} from "@/components/ui/primitives";

export default function DataManagementPage() {
  const profile = useUserProfile();
  const hasDemo = useHasDemoRecords();

  const locale = resolveAppLocale(profile?.locale);
  const t = (vi: string, en: string) => tr(locale, vi, en);

  const [exportJson, setExportJson] = useState("");
  const [exportLabel, setExportLabel] = useState<SyncDirection | null>(null);

  const [rawImport, setRawImport] = useState("");
  const [preview, setPreview] = useState<SyncImportPreview | null>(null);
  const [resolutions, setResolutions] = useState<Record<string, ConflictResolution>>({});
  const [applying, setApplying] = useState(false);

  const handleExport = async (direction: SyncDirection) => {
    try {
      const payload = await SyncRepository.exportPayload(direction);
      const formatted = JSON.stringify(payload, null, 2);
      setExportJson(formatted);
      setExportLabel(direction);
      toast.success(
        t(
          `Đã tạo gói ${direction} (Schema v${payload.schema_version}).`,
          `Generated ${direction} bundle (Schema v${payload.schema_version}).`,
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể xuất dữ liệu.", "Could not export data."));
    }
  };

  const handleDownloadExport = () => {
    if (!exportJson) return;
    const blob = new Blob([exportJson], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    a.href = url;
    a.download = `personal-os-v4-${(exportLabel ?? "SYNC_FULL").toLowerCase()}-${stamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("Đã tải tệp JSON sao lưu.", "Backup JSON downloaded."));
  };

  const handleCopyExport = async () => {
    if (!exportJson) return;
    await navigator.clipboard.writeText(exportJson);
    toast.success(t("Đã sao chép JSON vào bộ nhớ tạm.", "JSON copied to clipboard."));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawImport(text);
    const result = await SyncRepository.previewImport(text);
    setPreview(result);
    setResolutions({});
  };

  const handlePreview = async () => {
    if (!rawImport.trim()) {
      toast.error(
        t(
          "Vui lòng chọn tệp JSON hoặc dán nội dung JSON trước khi kiểm tra.",
          "Please upload a JSON file or paste JSON content before previewing.",
        ),
      );
      return;
    }
    const result = await SyncRepository.previewImport(rawImport);
    setPreview(result);
    setResolutions({});
    if (!result.valid) {
      toast.error(
        t(
          "Dữ liệu nhập không hợp lệ — không có bản ghi nào bị thay đổi.",
          "Invalid import payload — zero records were modified.",
        ),
      );
    } else {
      toast.info(
        t(
          `Xem trước xong: +${result.counts.create} mới, ${result.counts.duplicateIdentical} trùng khớp, ${result.counts.conflict} xung đột.`,
          `Preview ready: +${result.counts.create} new, ${result.counts.duplicateIdentical} identical, ${result.counts.conflict} conflict(s).`,
        ),
      );
    }
  };

  const conflictItems =
    preview?.items.filter((i) => i.decision === "CONFLICT") ?? [];
  const allConflictsResolved = conflictItems.every(
    (item) => Boolean(resolutions[`${item.table}:${item.id}`]),
  );

  const handleApplyImport = async () => {
    if (!preview || !preview.valid) return;
    setApplying(true);
    try {
      const res = await SyncRepository.applyImport(preview, resolutions);
      toast.success(
        t(
          `Áp dụng đồng bộ thành công: +${res.created} mới, ~${res.updated} cập nhật, ${res.skipped} bỏ qua.`,
          `Sync applied: +${res.created} created, ~${res.updated} updated, ${res.skipped} skipped.`,
        ),
      );
      setPreview(null);
      setRawImport("");
      setResolutions({});
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể áp dụng gói nhập.", "Could not apply import."));
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t("Đồng bộ & Quản lý Dữ liệu — /sync Import / Export", "Data Sync & Backup — /sync Import / Export")}
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          {locale === "en" ? (
            <>
              Versioned JSON backups, structured <code>/sync OUT</code> AI handoffs, and duplicate/conflict preview before applying <code>/sync IN</code> (FR-011 / BR-010 / BR-011 / BR-023).
            </>
          ) : (
            <>
              Sao lưu JSON có phiên bản schema, xuất gói bàn giao <code>/sync OUT</code>, kiểm tra trùng lặp &amp; xung đột trước khi nhập <code>/sync IN</code> (FR-011 / BR-010 / BR-011 / BR-023).
            </>
          )}
        </p>
      </div>

      <AlertBanner
        tone="info"
        collapsibleKey="data-integrity"
        title={t("Bảo vệ toàn vẹn dữ liệu khi nhập", "Import Integrity Protection")}
      >
        {t(
          "Mọi tệp nhập đều trải qua 8 bước kiểm định: Giới hạn dung lượng 5MB → Xác thực schema Zod → Phát hiện trùng khớp (nhập lại cùng tệp không tạo trùng) → Phát hiện xung đột → Hiển thị bản xem trước → Xác nhận tường minh từng xung đột → Áp dụng nguyên tử (Atomic Transaction) → Ghi Nhật ký kiểm toán. Nội dung văn bản trong JSON tuyệt đối không được thực thi như mã lệnh.",
          "Every import runs through 8 strict gates: 5MB size cap → Zod schema validation → Idempotent duplicate detection → Conflict detection → Diff preview → Explicit per-conflict confirmation → Atomic IndexedDB transaction → Audit Log entry. Imported strings are never executed as code.",
        )}
      </AlertBanner>

      {/* EXPORT SECTION */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-4 w-4 text-indigo-600" />
            {t("1. Xuất dữ liệu & Sao lưu (/sync OUT • /sync FULL)", "1. Export & Backup (/sync OUT • /sync FULL)")}
          </CardTitle>
          <CardDescription>
            {locale === "en" ? (
              <>
                Exports always include <code>schema_version</code>, <code>protocol_version</code>, export timestamp, deadlines, pending approvals, evidence, and risks (AC-023).
              </>
            ) : (
              <>
                Gói xuất luôn đính kèm <code>schema_version</code>, <code>protocol_version</code>, dấu thời gian xuất và tóm tắt hạn chót, phê duyệt đang chờ, bằng chứng &amp; rủi ro (AC-023).
              </>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void handleExport("SYNC_FULL")}>
              <FileJson className="h-4 w-4" />
              {t("Xuất sao lưu đầy đủ (/sync FULL)", "Export Full Backup (/sync FULL)")}
            </Button>
            <Button variant="outline" onClick={() => void handleExport("SYNC_OUT")}>
              <RefreshCw className="h-4 w-4" />
              {t("Xuất bàn giao AI (/sync OUT)", "Export AI Handoff (/sync OUT)")}
            </Button>
            <Button variant="outline" onClick={() => void handleExport("SYNC_IN")}>
              {t("Tạo mẫu gói /sync IN", "Generate /sync IN Template")}
            </Button>
          </div>

          {exportJson && (
            <div className="space-y-2 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                  {t("Sẵn sàng tải xuống:", "Ready to download:")} {exportLabel}
                </Badge>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => void handleCopyExport()}>
                    <Copy className="h-3.5 w-3.5" />
                    {t("Sao chép JSON", "Copy JSON")}
                  </Button>
                  <Button size="sm" onClick={handleDownloadExport}>
                    <Download className="h-3.5 w-3.5" />
                    {t("Tải tệp .json", "Download .json")}
                  </Button>
                </div>
              </div>
              <Textarea
                readOnly
                value={exportJson}
                className="font-mono text-xs min-h-[180px]"
                aria-label={t("Nội dung JSON đã xuất", "Exported JSON content")}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* IMPORT SECTION */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-emerald-600" />
            {t(
              "2. Nhập & Khôi phục dữ liệu (/sync IN — Có xem trước & xử lý xung đột)",
              "2. Import & Restore (/sync IN — Preview & Conflict Resolution)",
            )}
          </CardTitle>
          <CardDescription>
            {t(
              "Tải lên tệp JSON hoặc dán trực tiếp để kiểm tra schema, trùng lặp và xung đột trước khi ghi vào IndexedDB (AC-024–AC-027).",
              "Upload or paste a JSON bundle to validate schema, duplicates, and conflicts before writing to IndexedDB (AC-024–AC-027).",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="tahoe-input inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-slate-700 hover:border-[#007AFF]/50 dark:text-slate-200">
              <Upload className="h-3.5 w-3.5" />
              {t("Chọn tệp .json từ máy", "Choose .json File")}
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void handleFileUpload(e)}
              />
            </label>
            <Button variant="outline" size="sm" onClick={() => void handlePreview()}>
              <ShieldCheck className="h-3.5 w-3.5" />
              {t("Kiểm tra & Xem trước thay đổi", "Validate & Preview Changes")}
            </Button>
          </div>

          <div>
            <Label htmlFor="sync-import-raw">
              {t("Hoặc dán trực tiếp nội dung JSON", "Or paste JSON payload directly")}
            </Label>
            <Textarea
              id="sync-import-raw"
              value={rawImport}
              onChange={(e) => {
                setRawImport(e.target.value);
                setPreview(null);
              }}
              placeholder='{"schema_version": "4.0.0", "protocol_version": "3.0", ...}'
              className="font-mono text-xs min-h-[140px]"
            />
          </div>

          {preview && !preview.valid && (
            <AlertBanner
              tone="danger"
              title={t(
                "Kiểm định thất bại — Không có bản ghi nào bị thay đổi (AC-025)",
                "Validation Failed — Zero Records Modified (AC-025)",
              )}
            >
              <ul className="mt-1 list-disc pl-4 space-y-0.5">
                {preview.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </AlertBanner>
          )}

          {preview && preview.valid && (
            <div className="space-y-4 rounded-2xl border border-slate-900/[0.07] bg-white/55 p-4 backdrop-blur-md dark:border-white/[0.08] dark:bg-white/[0.04]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    {t("Bản xem trước hợp lệ", "Valid Import Preview")} (Schema v{preview.schemaVersion} • Protocol v{preview.protocolVersion})
                  </h3>
                  <p className="text-xs text-slate-500">
                    {t("Nguồn:", "Source:")} {preview.sourceSystem} • {t("Xuất lúc:", "Exported:")} {preview.exportedAt}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                    +{preview.counts.create} {t("Tạo mới", "Create")}
                  </Badge>
                  <Badge className="bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {preview.counts.duplicateIdentical} {t("Trùng khớp (Bỏ qua)", "Identical (Skip)")}
                  </Badge>
                  <Badge
                    className={
                      preview.counts.conflict > 0
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                    }
                  >
                    {preview.counts.conflict} {t("Xung đột", "Conflict(s)")}
                  </Badge>
                </div>
              </div>

              {/* Conflict Resolution List (AC-027) */}
              {conflictItems.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4" />
                      {t(
                        "Bắt buộc xác nhận từng xung đột trước khi áp dụng (BR-011 / AC-027):",
                        "Resolve every conflict explicitly before applying (BR-011 / AC-027):",
                      )}
                    </p>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const next: Record<string, ConflictResolution> = {};
                          for (const item of conflictItems) {
                            next[`${item.table}:${item.id}`] = "KEEP_LOCAL";
                          }
                          setResolutions(next);
                        }}
                      >
                        {t("Giữ tất cả bản cục bộ", "Keep All Local")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const next: Record<string, ConflictResolution> = {};
                          for (const item of conflictItems) {
                            next[`${item.table}:${item.id}`] = "OVERWRITE_WITH_IMPORT";
                          }
                          setResolutions(next);
                        }}
                      >
                        {t("Ghi đè tất cả bằng bản nhập", "Overwrite All")}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {conflictItems.map((item) => {
                      const key = `${item.table}:${item.id}`;
                      const chosen = resolutions[key];
                      return (
                        <div
                          key={key}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white p-3 text-xs dark:border-amber-900/60 dark:bg-slate-900"
                        >
                          <div>
                            <p className="font-semibold">
                              [{item.table}] {item.label}
                            </p>
                            <p className="text-slate-500">{item.reason}</p>
                          </div>
                          <div className="flex gap-1.5 shrink-0">
                            <Button
                              size="sm"
                              variant={chosen === "KEEP_LOCAL" ? "primary" : "outline"}
                              onClick={() =>
                                setResolutions((prev) => ({
                                  ...prev,
                                  [key]: "KEEP_LOCAL",
                                }))
                              }
                            >
                              {t("Giữ bản cục bộ", "Keep Local")}
                            </Button>
                            <Button
                              size="sm"
                              variant={
                                chosen === "OVERWRITE_WITH_IMPORT"
                                  ? "danger"
                                  : "outline"
                              }
                              onClick={() =>
                                setResolutions((prev) => ({
                                  ...prev,
                                  [key]: "OVERWRITE_WITH_IMPORT",
                                }))
                              }
                            >
                              {t("Ghi đè", "Overwrite")}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPreview(null)}>
                  {t("Hủy bản xem trước", "Cancel Preview")}
                </Button>
                <Button
                  disabled={applying || !allConflictsResolved}
                  onClick={() => void handleApplyImport()}
                >
                  {t("Xác nhận & Áp dụng nhập dữ liệu", "Confirm & Apply Import")}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* DEMO DATA MANAGEMENT (Section 15 & AC-033) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Quản lý bộ dữ liệu mẫu (DEMO)", "DEMO Dataset Management")}</CardTitle>
          <CardDescription>
            {locale === "en" ? (
              <>
                Sample records are isolated with <code>is_demo: true</code>. Clearing DEMO data removes sample entries only and preserves 100% of your real records.
              </>
            ) : (
              <>
                Dữ liệu DEMO được gắn cờ riêng (<code>is_demo: true</code>). Xóa dữ liệu DEMO chỉ gỡ bản ghi mẫu, giữ nguyên 100% dữ liệu thật của bạn.
              </>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={async () => {
              await WorkspaceRepository.initializeDemoWorkspace();
              toast.success(t("Đã nạp bộ dữ liệu mẫu DEMO.", "DEMO sample dataset loaded."));
            }}
          >
            <Sparkles className="h-4 w-4 text-indigo-600" />
            {t("Nạp bộ dữ liệu mẫu DEMO", "Load DEMO Dataset")}
          </Button>
          {hasDemo && (
            <Button
              variant="danger"
              onClick={async () => {
                const { removedCount } = await WorkspaceRepository.clearDemoDataOnly();
                toast.success(
                  t(
                    `Đã xóa ${removedCount} bản ghi DEMO. Dữ liệu thật vẫn an toàn.`,
                    `Removed ${removedCount} DEMO record(s). Your real data is safe.`,
                  ),
                );
              }}
            >
              <Trash2 className="h-4 w-4" />
              {t("Xóa riêng dữ liệu DEMO", "Clear DEMO Data Only")}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
