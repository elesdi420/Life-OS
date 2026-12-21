"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import type {
  Account,
  Category,
  Transaction,
  TransactionStatus,
  VerificationStatus,
} from "@/domain/entities/types";
import {
  buildCsvImportPreview,
  detectCsvColumnMapping,
  generateSampleCsvTemplate,
  parseCsvMatrix,
  type CsvColumnMapping,
  type CsvDatePreference,
  type DraftCsvTransaction,
} from "@/domain/rules/csvStatementRules";
import { FinanceRepository } from "@/lib/repositories";
import { formatVnd } from "@/lib/currency";
import { formatDateDisplay } from "@/lib/dates";
import { type AppLocale, tr } from "@/lib/i18n";
import {
  AlertBanner,
  Badge,
  Button,
  Label,
  Modal,
  Select,
  Textarea,
} from "@/components/ui/primitives";

export function CsvStatementImporterModal(props: {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  defaultAccountId?: string;
  locale: AppLocale;
  rawLocale?: string;
  timezone: string;
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD";
}) {
  const { open, onClose, locale } = props;
  const t = (vi: string, en: string) => tr(locale, vi, en);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("Nhập sao kê CSV thông minh (Local-First)", "Smart CSV Statement Importer (Local-First)")}
      description={t(
        "Hỗ trợ Wise, Payoneer, Stripe/Polar, ngân hàng VN • Tự nhận diện cột, tách tiền tệ theo tài khoản đích và chống trùng lặp (BR-009 / BR-010).",
        "Supports Wise, Payoneer, Stripe/Polar & bank CSVs • Auto-maps columns, enforces account currency, and detects duplicates locally (BR-009 / BR-010).",
      )}
      maxWidthClass="max-w-4xl"
    >
      {open && <CsvImporterInner {...props} />}
    </Modal>
  );
}

function CsvImporterInner({
  onClose,
  accounts,
  categories,
  transactions,
  defaultAccountId,
  locale,
  rawLocale,
  timezone,
  dateFormat,
}: {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  defaultAccountId?: string;
  locale: AppLocale;
  rawLocale?: string;
  timezone: string;
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD";
}) {
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const [accountId, setAccountId] = useState(
    defaultAccountId && accounts.some((a) => a.id === defaultAccountId)
      ? defaultAccountId
      : (accounts[0]?.id ?? ""),
  );
  const [datePref, setDatePref] = useState<CsvDatePreference>("AUTO");
  const [defaultStatus, setDefaultStatus] = useState<TransactionStatus>("CONFIRMED");
  const [verifStatus, setVerifStatus] = useState<VerificationStatus>("VERIFIED");
  const [defaultCategoryId, setDefaultCategoryId] = useState("");
  const [fileName, setFileName] = useState<string>("");
  const [rawCsv, setRawCsv] = useState("");
  const [dragging, setDragging] = useState(false);
  const [customMapping, setCustomMapping] = useState<CsvColumnMapping | null>(null);
  const [deselectedRows, setDeselectedRows] = useState<Set<number>>(new Set());
  const [importing, setImporting] = useState(false);

  const targetAccount = useMemo(
    () => accounts.find((a) => a.id === accountId) ?? accounts[0] ?? null,
    [accounts, accountId],
  );
  const accountCurrency = (targetAccount?.currency ?? "VND").toUpperCase();

  const matrix = useMemo(() => parseCsvMatrix(rawCsv), [rawCsv]);

  const effectiveMapping = useMemo<CsvColumnMapping>(() => {
    if (customMapping) return customMapping;
    return detectCsvColumnMapping(matrix.headers);
  }, [customMapping, matrix.headers]);

  const preview = useMemo(() => {
    if (!rawCsv.trim() || !targetAccount) return null;
    return buildCsvImportPreview({
      raw: rawCsv,
      accountId: targetAccount.id,
      currency: accountCurrency,
      mapping: effectiveMapping,
      datePreference: datePref,
      existingTransactions: transactions,
      defaultCategoryId: defaultCategoryId || null,
      defaultStatus,
      verificationStatus: verifStatus,
    });
  }, [
    rawCsv,
    targetAccount,
    accountCurrency,
    effectiveMapping,
    datePref,
    transactions,
    defaultCategoryId,
    defaultStatus,
    verifStatus,
  ]);

  const readyRows = useMemo(
    () => (preview?.rows ?? []).filter((r) => r.status === "READY" && r.transaction),
    [preview],
  );

  const selectedTransactions = useMemo<DraftCsvTransaction[]>(
    () =>
      readyRows
        .filter((r) => !deselectedRows.has(r.rowIndex))
        .map((r) => r.transaction!),
    [readyRows, deselectedRows],
  );

  const loadRawCsv = (content: string, name: string) => {
    setRawCsv(content);
    setFileName(name);
    setCustomMapping(null);
    setDeselectedRows(new Set());
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    loadRawCsv(text, file.name);
  };

  const handleDownloadTemplate = () => {
    const sample = generateSampleCsvTemplate(accountCurrency);
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lifeos-statement-template-${accountCurrency.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("Đã tải tệp CSV mẫu.", "Downloaded sample CSV template."));
  };

  const updateMapField = (field: keyof CsvColumnMapping, rawValue: string) => {
    const nextVal = rawValue === "" ? null : Number(rawValue);
    setCustomMapping({
      ...effectiveMapping,
      [field]: nextVal,
    });
    setDeselectedRows(new Set());
  };

  const toggleRow = (rowIndex: number) => {
    setDeselectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  };

  const handleApplyImport = async () => {
    if (!targetAccount || selectedTransactions.length === 0) return;
    setImporting(true);
    try {
      const res = await FinanceRepository.importTransactionsBatch(selectedTransactions, {
        accountId: targetAccount.id,
        fileName: fileName || "pasted-statement.csv",
      });
      toast.success(
        t(
          `Đã nhập thành công +${res.importedCount} giao dịch (${res.currency}) vào "${res.accountName}".`,
          `Imported +${res.importedCount} ${res.currency} transaction(s) into "${res.accountName}".`,
        ),
      );
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể nhập CSV.", "Could not import CSV."));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Step 1: Target Account & Settings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <Label htmlFor="csv-acc">{t("Tài khoản đích *", "Target Account *")}</Label>
          <Select
            id="csv-acc"
            value={accountId}
            onChange={(e) => {
              setAccountId(e.target.value);
              setDeselectedRows(new Set());
            }}
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({(acc.currency || "VND").toUpperCase()})
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="csv-date-pref">{t("Định dạng ngày trong CSV", "CSV Date Order")}</Label>
          <Select
            id="csv-date-pref"
            value={datePref}
            onChange={(e) => setDatePref(e.target.value as CsvDatePreference)}
          >
            <option value="AUTO">{t("Tự động (Ưu tiên ISO / DD/MM)", "Auto (ISO / DD/MM)")}</option>
            <option value="DMY">DD/MM/YYYY (VN / EU / Wise)</option>
            <option value="MDY">MM/DD/YYYY (US Banks)</option>
          </Select>
        </div>

        <div>
          <Label htmlFor="csv-status">{t("Trạng thái mặc định", "Default Status")}</Label>
          <Select
            id="csv-status"
            value={defaultStatus}
            onChange={(e) => setDefaultStatus(e.target.value as TransactionStatus)}
          >
            <option value="CONFIRMED">{t("Đã xác nhận (CONFIRMED)", "Confirmed (CONFIRMED)")}</option>
            <option value="EXPECTED">{t("Dự kiến (EXPECTED)", "Expected (EXPECTED)")}</option>
          </Select>
        </div>

        <div>
          <Label htmlFor="csv-verif">{t("Mức xác minh", "Verification")}</Label>
          <Select
            id="csv-verif"
            value={verifStatus}
            onChange={(e) => setVerifStatus(e.target.value as VerificationStatus)}
          >
            <option value="VERIFIED">{t("Sao kê ngân hàng (VERIFIED)", "Bank Statement (VERIFIED)")}</option>
            <option value="USER_REPORTED">USER_REPORTED</option>
          </Select>
        </div>
      </div>

      {/* Step 2: Drag & Drop / File Upload / Paste */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`rounded-2xl border-2 border-dashed p-4 transition-colors ${
          dragging
            ? "border-[#007AFF] bg-[#007AFF]/[0.07]"
            : "border-slate-300/80 bg-white/45 dark:border-white/15 dark:bg-white/[0.03]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 text-xs">
            <FileSpreadsheet className="h-5 w-5 text-[#007AFF] shrink-0" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {fileName
                  ? t(`Đang xem trước: ${fileName}`, `Loaded file: ${fileName}`)
                  : t(
                      `Kéo thả tệp .csv / .tsv sao kê (${accountCurrency}) vào đây hoặc chọn từ máy`,
                      `Drag & drop a .csv / .tsv statement (${accountCurrency}) here or pick a file`,
                    )}
              </p>
              <p className="text-[11px] text-slate-500">
                {t(
                  "Xử lý 100% cục bộ trong trình duyệt • Không tải lên máy chủ ngoài • Giới hạn 5MB / 2.000 dòng.",
                  "Parsed 100% locally in your browser • Zero external upload • 5MB / 2,000-row safety cap.",
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="tahoe-input inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium hover:border-[#007AFF]/50">
              <Upload className="h-3.5 w-3.5" />
              {t("Chọn tệp CSV", "Choose CSV")}
              <input
                type="file"
                accept=".csv,.tsv,.txt,text/csv"
                className="hidden"
                onChange={(e) => void handleFile(e.target.files?.[0])}
              />
            </label>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                loadRawCsv(
                  generateSampleCsvTemplate(accountCurrency),
                  `sample-${accountCurrency.toLowerCase()}.csv`,
                )
              }
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              {t("Nạp CSV mẫu", "Load Sample")}
            </Button>
            <Button size="sm" variant="ghost" onClick={handleDownloadTemplate}>
              <Download className="h-3.5 w-3.5" />
              {t("Tải mẫu", "Template")}
            </Button>
          </div>
        </div>

        <div className="mt-3">
          <Label htmlFor="csv-raw-input" className="text-[11px]">
            {t("Hoặc dán trực tiếp nội dung CSV/TSV:", "Or paste CSV/TSV rows directly:")}
          </Label>
          <Textarea
            id="csv-raw-input"
            value={rawCsv}
            onChange={(e) => {
              setRawCsv(e.target.value);
              setCustomMapping(null);
              setDeselectedRows(new Set());
            }}
            placeholder={
              accountCurrency === "VND"
                ? "Date,Description,Amount,Reference\n2026-12-20,Thanh toan khach hang,5000000,FT001"
                : "Date,Description,Amount,Reference\n2026-12-20,Polar Payout,250.00,POLAR-01"
            }
            className="font-mono text-[11px] min-h-[84px]"
          />
        </div>
      </div>

      {/* Step 3: Interactive Column Mapping */}
      {matrix.headers.length > 0 && (
        <div className="rounded-2xl border border-slate-900/[0.07] bg-white/55 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {t(
                `Ánh xạ cột tự động (${matrix.headers.length} cột • dấu phân cách "${matrix.delimiter === "\t" ? "TAB" : matrix.delimiter}")`,
                `Auto Column Mapping (${matrix.headers.length} columns • delimiter "${matrix.delimiter === "\t" ? "TAB" : matrix.delimiter}")`,
              )}
            </p>
            <div className="flex items-center gap-2 text-[11px]">
              <Label htmlFor="csv-def-cat" className="mb-0 text-[11px]">
                {t("Danh mục mặc định:", "Default category:")}
              </Label>
              <Select
                id="csv-def-cat"
                value={defaultCategoryId}
                onChange={(e) => setDefaultCategoryId(e.target.value)}
                className="h-7 w-40 text-[11px]"
              >
                <option value="">{t("Không gắn sẵn", "None")}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.kind})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
            {(
              [
                { key: "dateCol", label: t("Cột Ngày *", "Date Col *") },
                { key: "descriptionCol", label: t("Cột Mô tả *", "Description *") },
                { key: "amountCol", label: t("Số tiền (+/-)", "Signed Amount") },
                { key: "debitCol", label: t("Chi (Debit)", "Debit (Out)") },
                { key: "creditCol", label: t("Thu (Credit)", "Credit (In)") },
                { key: "referenceCol", label: t("Mã tham chiếu", "Reference ID") },
              ] as const
            ).map((col) => (
              <div key={col.key}>
                <Label className="text-[11px]">{col.label}</Label>
                <Select
                  aria-label={col.label}
                  value={effectiveMapping[col.key] === null ? "" : String(effectiveMapping[col.key])}
                  onChange={(e) => updateMapField(col.key, e.target.value)}
                  className="h-7.5 text-[11px]"
                >
                  <option value="">—</option>
                  {matrix.headers.map((h, idx) => (
                    <option key={`${h}-${idx}`} value={String(idx)}>
                      #{idx + 1}: {h || `Col ${idx + 1}`}
                    </option>
                  ))}
                </Select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 4: Validation / Preview Table */}
      {preview && !preview.valid && (
        <AlertBanner tone="danger" title={t("Cần chỉnh ánh xạ hoặc kiểm tra tệp CSV", "CSV Validation Error")}>
          <ul className="list-disc pl-4 space-y-0.5">
            {preview.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </AlertBanner>
      )}

      {preview && preview.valid && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 tabular-nums">
                <CheckCircle2 className="h-3 w-3" />
                {selectedTransactions.length} / {preview.counts.ready} {t("Sẵn sàng nhập", "Ready")}
              </Badge>
              <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 tabular-nums">
                {preview.counts.duplicate} {t("Trùng lặp (Bỏ qua)", "Duplicate (Skipped)")}
              </Badge>
              {preview.counts.invalid > 0 && (
                <Badge className="bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200 tabular-nums">
                  <AlertTriangle className="h-3 w-3" />
                  {preview.counts.invalid} {t("Dòng lỗi", "Invalid")}
                </Badge>
              )}
            </div>
            <span className="text-[11px] text-slate-500">
              {t(`Tiền tệ đích: ${accountCurrency}`, `Target currency: ${accountCurrency}`)}
            </span>
          </div>

          <div className="max-h-64 overflow-auto rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-100/95 backdrop-blur-md dark:bg-slate-900/95">
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                  <th className="px-3 py-2 w-8">#</th>
                  <th className="px-3 py-2">{t("Ngày", "Date")}</th>
                  <th className="px-3 py-2">{t("Mô tả & Tham chiếu", "Description & Ref")}</th>
                  <th className="px-3 py-2">{t("Loại", "Type")}</th>
                  <th className="px-3 py-2 text-right">{t(`Số tiền (${accountCurrency})`, `Amount (${accountCurrency})`)}</th>
                  <th className="px-3 py-2">{t("Trạng thái kiểm tra", "Check")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {preview.rows.slice(0, 150).map((row) => {
                  const isReady = row.status === "READY" && Boolean(row.transaction);
                  const checked = isReady && !deselectedRows.has(row.rowIndex);
                  return (
                    <tr
                      key={row.rowIndex}
                      className={
                        row.status === "READY"
                          ? "bg-white/60 dark:bg-white/[0.02]"
                          : row.status === "DUPLICATE"
                            ? "bg-amber-50/40 dark:bg-amber-950/20 opacity-75"
                            : "bg-red-50/40 dark:bg-red-950/20 opacity-80"
                      }
                    >
                      <td className="px-3 py-2">
                        {isReady ? (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRow(row.rowIndex)}
                            aria-label={t(`Chọn dòng ${row.rowIndex}`, `Select row ${row.rowIndex}`)}
                            className="h-3.5 w-3.5 rounded accent-[#007AFF] cursor-pointer"
                          />
                        ) : (
                          <span className="text-[10px] text-slate-400">{row.rowIndex}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                        {row.transaction
                          ? formatDateDisplay(row.transaction.transaction_date, {
                              timezone,
                              dateFormat,
                              locale: rawLocale,
                            })
                          : "—"}
                      </td>
                      <td className="px-3 py-2">
                        <p className="font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                          {row.transaction?.description ?? row.rawValues.join(" | ").slice(0, 80)}
                        </p>
                        {row.transaction?.source_reference && (
                          <p className="text-[10px] font-mono text-slate-500">
                            {row.transaction.source_reference}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {row.transaction ? (
                          <Badge
                            className={
                              row.transaction.transaction_type === "INCOME"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                                : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
                            }
                          >
                            {row.transaction.transaction_type === "INCOME"
                              ? t("Thu", "In")
                              : t("Chi", "Out")}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap">
                        {row.transaction
                          ? `${row.transaction.transaction_type === "INCOME" ? "+" : "-"}${formatVnd(row.transaction.amount, { currency: accountCurrency, locale: rawLocale })}`
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-[11px]">
                        {row.status === "READY" ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                            {t("Hợp lệ", "Ready")}
                          </span>
                        ) : row.status === "DUPLICATE" ? (
                          <span className="text-amber-700 dark:text-amber-300">{row.reason}</span>
                        ) : (
                          <span className="text-red-600 dark:text-red-400">{row.reason}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {preview.rows.length > 150 && (
            <p className="text-[11px] text-slate-500">
              {t(
                `Đang hiển thị 150 / ${preview.rows.length} dòng đầu tiên. Tất cả ${selectedTransactions.length} dòng hợp lệ vẫn sẽ được nhập.`,
                `Showing first 150 of ${preview.rows.length} rows. All ${selectedTransactions.length} selected valid rows will be imported.`,
              )}
            </p>
          )}
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex justify-end gap-2 border-t border-slate-900/[0.08] pt-3 dark:border-white/[0.08]">
        <Button variant="outline" onClick={onClose}>
          {t("Hủy", "Cancel")}
        </Button>
        <Button
          disabled={importing || selectedTransactions.length === 0 || !targetAccount}
          onClick={() => void handleApplyImport()}
        >
          <Upload className="h-4 w-4" />
          {t(
            `Nhập ${selectedTransactions.length} giao dịch vào sổ`,
            `Import ${selectedTransactions.length} Transaction(s)`,
          )}
        </Button>
      </div>
    </div>
  );
}
