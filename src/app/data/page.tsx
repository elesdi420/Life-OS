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
import { useHasDemoRecords } from "@/hooks/usePersonalOS";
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
  const hasDemo = useHasDemoRecords();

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
      toast.success(`Đã tạo gói ${direction} (Schema v${payload.schema_version}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể xuất dữ liệu.");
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
    toast.success("Đã tải tệp JSON sao lưu.");
  };

  const handleCopyExport = async () => {
    if (!exportJson) return;
    await navigator.clipboard.writeText(exportJson);
    toast.success("Đã sao chép JSON vào bộ nhớ tạm.");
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
      toast.error("Vui lòng chọn tệp JSON hoặc dán nội dung JSON trước khi kiểm tra.");
      return;
    }
    const result = await SyncRepository.previewImport(rawImport);
    setPreview(result);
    setResolutions({});
    if (!result.valid) {
      toast.error("Dữ liệu nhập không hợp lệ — không có bản ghi nào bị thay đổi.");
    } else {
      toast.info(
        `Xem trước xong: +${result.counts.create} mới, ${result.counts.duplicateIdentical} trùng khớp, ${result.counts.conflict} xung đột.`,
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
        `Áp dụng đồng bộ thành công: +${res.created} mới, ~${res.updated} cập nhật, ${res.skipped} bỏ qua.`,
      );
      setPreview(null);
      setRawImport("");
      setResolutions({});
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể áp dụng gói nhập.");
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Đồng bộ & Quản lý Dữ liệu — /sync Import / Export
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Sao lưu JSON có phiên bản schema, xuất gói bàn giao <code>/sync OUT</code>, kiểm tra trùng lặp & xung đột trước khi nhập <code>/sync IN</code> (FR-011 / BR-010 / BR-011 / BR-023).
        </p>
      </div>

      <AlertBanner tone="info" title="Bảo vệ toàn vẹn dữ liệu khi nhập">
        Mọi tệp nhập đều trải qua 8 bước kiểm định: Giới hạn dung lượng 5MB → Xác thực schema Zod → Phát hiện trùng khớp (nhập lại cùng tệp không tạo trùng) → Phát hiện xung đột → Hiển thị bản xem trước → Xác nhận tường minh từng xung đột → Áp dụng nguyên tử (Atomic Transaction) → Ghi Nhật ký kiểm toán. Nội dung văn bản trong JSON tuyệt đối không được thực thi như mã lệnh.
      </AlertBanner>

      {/* EXPORT SECTION */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-4 w-4 text-indigo-600" />
            1. Xuất dữ liệu & Sao lưu (/sync OUT • /sync FULL)
          </CardTitle>
          <CardDescription>
            Gói xuất luôn đính kèm <code>schema_version</code>, <code>protocol_version</code>, dấu thời gian xuất và tóm tắt hạn chót, phê duyệt đang chờ, bằng chứng & rủi ro (AC-023).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void handleExport("SYNC_FULL")}>
              <FileJson className="h-4 w-4" />
              Xuất sao lưu đầy đủ (/sync FULL)
            </Button>
            <Button variant="outline" onClick={() => void handleExport("SYNC_OUT")}>
              <RefreshCw className="h-4 w-4" />
              Xuất bàn giao AI (/sync OUT)
            </Button>
            <Button variant="outline" onClick={() => void handleExport("SYNC_IN")}>
              Tạo mẫu gói /sync IN
            </Button>
          </div>

          {exportJson && (
            <div className="space-y-2 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                  Sẵn sàng tải xuống: {exportLabel}
                </Badge>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => void handleCopyExport()}>
                    <Copy className="h-3.5 w-3.5" />
                    Sao chép JSON
                  </Button>
                  <Button size="sm" onClick={handleDownloadExport}>
                    <Download className="h-3.5 w-3.5" />
                    Tải tệp .json
                  </Button>
                </div>
              </div>
              <Textarea
                readOnly
                value={exportJson}
                className="font-mono text-xs min-h-[180px]"
                aria-label="Nội dung JSON đã xuất"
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
            2. Nhập & Khôi phục dữ liệu (/sync IN — Có xem trước & xử lý xung đột)
          </CardTitle>
          <CardDescription>
            Tải lên tệp JSON hoặc dán trực tiếp để kiểm tra schema, trùng lặp và xung đột trước khi ghi vào IndexedDB (AC-024–AC-027).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="tahoe-input inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-slate-700 hover:border-[#007AFF]/50 dark:text-slate-200">
              <Upload className="h-3.5 w-3.5" />
              Chọn tệp .json từ máy
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void handleFileUpload(e)}
              />
            </label>
            <Button variant="outline" size="sm" onClick={() => void handlePreview()}>
              <ShieldCheck className="h-3.5 w-3.5" />
              Kiểm tra & Xem trước thay đổi
            </Button>
          </div>

          <div>
            <Label htmlFor="sync-import-raw">Hoặc dán trực tiếp nội dung JSON</Label>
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
            <AlertBanner tone="danger" title="Kiểm định thất bại — Không có bản ghi nào bị thay đổi (AC-025)">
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
                    Bản xem trước hợp lệ (Schema v{preview.schemaVersion} • Protocol v{preview.protocolVersion})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Nguồn: {preview.sourceSystem} • Xuất lúc: {preview.exportedAt}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                    +{preview.counts.create} Tạo mới
                  </Badge>
                  <Badge className="bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {preview.counts.duplicateIdentical} Trùng khớp (Bỏ qua)
                  </Badge>
                  <Badge
                    className={
                      preview.counts.conflict > 0
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                    }
                  >
                    {preview.counts.conflict} Xung đột
                  </Badge>
                </div>
              </div>

              {/* Conflict Resolution List (AC-027) */}
              {conflictItems.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4" />
                      Bắt buộc xác nhận từng xung đột trước khi áp dụng (BR-011 / AC-027):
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
                        Giữ tất cả bản cục bộ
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
                        Ghi đè tất cả bằng bản nhập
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
                              Giữ bản cục bộ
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
                              Ghi đè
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
                  Hủy bản xem trước
                </Button>
                <Button
                  disabled={applying || !allConflictsResolved}
                  onClick={() => void handleApplyImport()}
                >
                  Xác nhận & Áp dụng nhập dữ liệu
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* DEMO DATA MANAGEMENT (Section 15 & AC-033) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quản lý bộ dữ liệu mẫu (DEMO)</CardTitle>
          <CardDescription>
            Dữ liệu DEMO được gắn cờ riêng (<code>is_demo: true</code>). Xóa dữ liệu DEMO chỉ gỡ bản ghi mẫu, giữ nguyên 100% dữ liệu thật của bạn.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={async () => {
              await WorkspaceRepository.initializeDemoWorkspace();
              toast.success("Đã nạp bộ dữ liệu mẫu DEMO.");
            }}
          >
            <Sparkles className="h-4 w-4 text-indigo-600" />
            Nạp bộ dữ liệu mẫu DEMO
          </Button>
          {hasDemo && (
            <Button
              variant="danger"
              onClick={async () => {
                const { removedCount } = await WorkspaceRepository.clearDemoDataOnly();
                toast.success(
                  `Đã xóa ${removedCount} bản ghi DEMO. Dữ liệu thật vẫn an toàn.`,
                );
              }}
            >
              <Trash2 className="h-4 w-4" />
              Xóa riêng dữ liệu DEMO
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
