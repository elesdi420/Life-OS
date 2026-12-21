import type {
  Transaction,
  TransactionStatus,
  TransactionType,
  VerificationStatus,
} from "@/domain/entities/types";
import { parseMoneyInput } from "@/lib/currency";
import { sanitizePlainText } from "@/lib/utils";

export const MAX_CSV_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB safety limit
export const MAX_CSV_ROWS = 2000;

export type CsvDatePreference = "AUTO" | "DMY" | "MDY";

export interface CsvColumnMapping {
  dateCol: number | null;
  descriptionCol: number | null;
  amountCol: number | null;
  debitCol: number | null;
  creditCol: number | null;
  typeCol: number | null;
  referenceCol: number | null;
}

export interface DraftCsvTransaction {
  account_id: string;
  destination_account_id: null;
  transaction_type: Exclude<TransactionType, "TRANSFER">;
  amount: number;
  category_id: string | null;
  status: TransactionStatus;
  verification_status: VerificationStatus;
  transaction_date: string;
  description: string;
  source_reference: string | null;
  is_demo: false;
}

export interface CsvPreviewRow {
  rowIndex: number; // 1-based data row index
  rawValues: string[];
  status: "READY" | "DUPLICATE" | "INVALID";
  reason?: string;
  fingerprint?: string;
  transaction?: DraftCsvTransaction;
}

export interface CsvImportPreview {
  valid: boolean;
  errors: string[];
  delimiter: string;
  headers: string[];
  mapping: CsvColumnMapping;
  rows: CsvPreviewRow[];
  counts: {
    total: number;
    ready: number;
    duplicate: number;
    invalid: number;
  };
}

function detectDelimiter(sampleLines: string[]): string {
  const candidates = [",", ";", "\t"];
  let bestDelim = ",";
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = sampleLines.map((line) => {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            i += 1;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === delim && !inQuotes) {
          count += 1;
        }
      }
      return count;
    });

    const first = counts[0] ?? 0;
    if (first === 0) continue;
    const consistent = counts.every((c) => c === first);
    const score = first * 10 + (consistent ? 50 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestDelim = delim;
    }
  }
  return bestDelim;
}

/**
 * RFC-4180 compliant local CSV/TSV parser supporting UTF-8 BOM, quoted fields,
 * escaped quotes (""), and embedded commas/newlines.
 */
export function parseCsvMatrix(rawInput: string): {
  delimiter: string;
  headers: string[];
  rows: string[][];
} {
  const cleaned = rawInput.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const sampleLines = cleaned
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 5);

  if (sampleLines.length === 0) {
    return { delimiter: ",", headers: [], rows: [] };
  }

  const delimiter = detectDelimiter(sampleLines);
  const allRows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        allRows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    allRows.push(row);
  }

  if (allRows.length === 0) {
    return { delimiter, headers: [], rows: [] };
  }

  const [headers = [], ...rows] = allRows;
  return {
    delimiter,
    headers: headers.map((h) => sanitizePlainText(h)),
    rows,
  };
}

/**
 * Heuristically maps common English & Vietnamese bank / Wise / Payoneer / Stripe / Polar headers.
 */
export function detectCsvColumnMapping(headers: string[]): CsvColumnMapping {
  const normalized = headers.map((h) =>
    h
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim(),
  );

  const findFirst = (patterns: RegExp[], exclude: Set<number> = new Set()): number | null => {
    for (let i = 0; i < normalized.length; i += 1) {
      if (exclude.has(i)) continue;
      const text = normalized[i] ?? "";
      if (patterns.some((re) => re.test(text))) {
        return i;
      }
    }
    return null;
  };

  const used = new Set<number>();

  const dateCol = findFirst([
    /\bdate\b/,
    /ngay/,
    /created/,
    /posted/,
    /timestamp/,
    /time/,
  ]);
  if (dateCol !== null) used.add(dateCol);

  const debitCol = findFirst(
    [/debit/, /outflow/, /withdrawal/, /ghi no/, /phat sinh no/, /tien ra/, /\bchi\b/],
    used,
  );
  if (debitCol !== null) used.add(debitCol);

  const creditCol = findFirst(
    [/credit/, /inflow/, /deposit/, /ghi co/, /phat sinh co/, /tien vao/, /\bthu\b/],
    used,
  );
  if (creditCol !== null) used.add(creditCol);

  const amountCol =
    debitCol !== null && creditCol !== null
      ? null
      : findFirst([/amount/, /so tien/, /\bnet\b/, /\bvalue\b/, /\btotal\b/], used);
  if (amountCol !== null) used.add(amountCol);

  const referenceCol = findFirst(
    [/reference/, /\bref\b/, /transaction.?id/, /\bma gd\b/, /ma giao dich/, /\bft\b/, /^id$/],
    used,
  );
  if (referenceCol !== null) used.add(referenceCol);

  const typeCol = findFirst([/\btype\b/, /loai/, /direction/, /dr.?cr/, /cr.?dr/], used);
  if (typeCol !== null) used.add(typeCol);

  const descriptionCol = findFirst(
    [
      /description/,
      /mo ta/,
      /noi dung/,
      /dien giai/,
      /details/,
      /memo/,
      /merchant/,
      /counterparty/,
      /payee/,
      /title/,
      /name/,
      /note/,
    ],
    used,
  );

  return {
    dateCol,
    descriptionCol,
    amountCol,
    debitCol,
    creditCol,
    typeCol,
    referenceCol,
  };
}

function isValidYmd(year: number, month: number, day: number): boolean {
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function formatYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Normalizes bank statement date strings into strict YYYY-MM-DD.
 * Supports YYYY-MM-DD, YYYY/MM/DD, ISO timestamps, DD/MM/YYYY, DD-MM-YYYY, MM/DD/YYYY.
 */
export function normalizeStatementDate(
  raw: string,
  preference: CsvDatePreference = "AUTO",
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ISO or YYYY-MM-DD / YYYY/MM/DD prefix (with optional time suffix)
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    return isValidYmd(y, m, d) ? formatYmd(y, m, d) : null;
  }

  // DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY (with optional time suffix)
  const slashMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:\s.*)?$/);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    let y = Number(slashMatch[3]);
    if (y < 100) y += 2000;

    let day: number;
    let month: number;
    if (preference === "MDY") {
      month = a;
      day = b;
    } else if (preference === "DMY") {
      day = a;
      month = b;
    } else {
      // AUTO: unambiguous if one > 12, otherwise prefer DMY (VN/EU/Wise standard)
      if (a > 12 && b <= 12) {
        day = a;
        month = b;
      } else if (b > 12 && a <= 12) {
        month = a;
        day = b;
      } else {
        day = a;
        month = b;
      }
    }
    return isValidYmd(y, month, day) ? formatYmd(y, month, day) : null;
  }

  return null;
}

export function buildTransactionFingerprint(input: {
  account_id: string;
  transaction_date: string;
  transaction_type: string;
  amount: number;
  description: string;
}): string {
  const normDesc = input.description.trim().toLowerCase().replace(/\s+/g, " ");
  return `${input.account_id}|${input.transaction_date}|${input.transaction_type}|${input.amount}|${normDesc}`;
}

function classifyExplicitType(rawType: string): "INCOME" | "EXPENSE" | null {
  const norm = rawType
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  if (!norm) return null;
  if (/^(in|cr|credit|income|deposit|refund|payout|thu|vao|co)$/.test(norm) || norm.includes("credit") || norm.includes("income") || norm.includes("deposit")) {
    return "INCOME";
  }
  if (/^(out|dr|debit|expense|withdrawal|payment|charge|fee|chi|ra|no)$/.test(norm) || norm.includes("debit") || norm.includes("expense") || norm.includes("withdraw")) {
    return "EXPENSE";
  }
  return null;
}

/**
 * Parses a raw bank/Wise/Stripe CSV statement into a deterministic, duplicate-checked preview
 * strictly isolated to the target account's currency (BR-009, BR-010, BR-023).
 */
export function buildCsvImportPreview(params: {
  raw: string;
  accountId: string;
  currency: string;
  mapping?: CsvColumnMapping;
  datePreference?: CsvDatePreference;
  existingTransactions: Transaction[];
  defaultCategoryId?: string | null;
  defaultStatus?: TransactionStatus;
  verificationStatus?: VerificationStatus;
}): CsvImportPreview {
  const {
    raw,
    accountId,
    currency,
    datePreference = "AUTO",
    existingTransactions,
    defaultCategoryId = null,
    defaultStatus = "CONFIRMED",
    verificationStatus = "USER_REPORTED",
  } = params;

  const byteSize = new TextEncoder().encode(raw).length;
  if (byteSize > MAX_CSV_IMPORT_BYTES) {
    return {
      valid: false,
      errors: ["Tệp CSV vượt quá giới hạn 5MB. / CSV file exceeds 5MB safety limit."],
      delimiter: ",",
      headers: [],
      mapping: {
        dateCol: null,
        descriptionCol: null,
        amountCol: null,
        debitCol: null,
        creditCol: null,
        typeCol: null,
        referenceCol: null,
      },
      rows: [],
      counts: { total: 0, ready: 0, duplicate: 0, invalid: 0 },
    };
  }

  const parsed = parseCsvMatrix(raw);
  if (parsed.headers.length === 0 || parsed.rows.length === 0) {
    return {
      valid: false,
      errors: ["Không tìm thấy tiêu đề hoặc dòng dữ liệu trong CSV. / No header or data rows found."],
      delimiter: parsed.delimiter,
      headers: parsed.headers,
      mapping: detectCsvColumnMapping(parsed.headers),
      rows: [],
      counts: { total: 0, ready: 0, duplicate: 0, invalid: 0 },
    };
  }

  if (parsed.rows.length > MAX_CSV_ROWS) {
    return {
      valid: false,
      errors: [`CSV có ${parsed.rows.length} dòng, vượt giới hạn tối đa ${MAX_CSV_ROWS} dòng/lần nhập.`],
      delimiter: parsed.delimiter,
      headers: parsed.headers,
      mapping: params.mapping ?? detectCsvColumnMapping(parsed.headers),
      rows: [],
      counts: { total: 0, ready: 0, duplicate: 0, invalid: 0 },
    };
  }

  const mapping = params.mapping ?? detectCsvColumnMapping(parsed.headers);
  const errors: string[] = [];
  if (mapping.dateCol === null) {
    errors.push("Chưa chọn cột Ngày giao dịch / Missing Date column mapping.");
  }
  if (mapping.descriptionCol === null) {
    errors.push("Chưa chọn cột Mô tả / Missing Description column mapping.");
  }
  if (mapping.amountCol === null && mapping.debitCol === null && mapping.creditCol === null) {
    errors.push("Chưa chọn cột Số tiền (hoặc cột Chi/Thu tách riêng) / Missing Amount or Debit/Credit column.");
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      delimiter: parsed.delimiter,
      headers: parsed.headers,
      mapping,
      rows: [],
      counts: { total: parsed.rows.length, ready: 0, duplicate: 0, invalid: parsed.rows.length },
    };
  }

  // Build existing deduplication sets strictly scoped to target account (excluding cancelled)
  const existingRefs = new Set<string>();
  const existingFingerprints = new Set<string>();
  for (const tx of existingTransactions) {
    if (tx.account_id !== accountId || tx.status === "CANCELLED") continue;
    if (tx.source_reference && tx.source_reference.trim()) {
      existingRefs.add(tx.source_reference.trim().toLowerCase());
    }
    existingFingerprints.add(buildTransactionFingerprint(tx));
  }

  const seenRefsInFile = new Set<string>();
  const seenFingerprintsInFile = new Set<string>();

  const previewRows: CsvPreviewRow[] = [];
  let ready = 0;
  let duplicate = 0;
  let invalid = 0;

  const readCell = (row: string[], idx: number | null) =>
    idx !== null && idx >= 0 && idx < row.length ? (row[idx] ?? "").trim() : "";

  parsed.rows.forEach((rawValues, idx) => {
    const rowIndex = idx + 1;
    const rawDate = readCell(rawValues, mapping.dateCol);
    const rawDesc = readCell(rawValues, mapping.descriptionCol);
    const rawRef = readCell(rawValues, mapping.referenceCol);
    const rawType = readCell(rawValues, mapping.typeCol);

    const normalizedDate = normalizeStatementDate(rawDate, datePreference);
    if (!normalizedDate) {
      invalid += 1;
      previewRows.push({
        rowIndex,
        rawValues,
        status: "INVALID",
        reason: `Ngày không hợp lệ / Invalid date: "${rawDate || "(trống)"}"`,
      });
      return;
    }

    const description = sanitizePlainText(rawDesc).slice(0, 300);
    if (!description) {
      invalid += 1;
      previewRows.push({
        rowIndex,
        rawValues,
        status: "INVALID",
        reason: "Thiếu mô tả giao dịch / Missing description",
      });
      return;
    }

    let txType: "INCOME" | "EXPENSE" = "EXPENSE";
    let absAmount: number | null = null;

    if (mapping.amountCol !== null) {
      const rawAmt = readCell(rawValues, mapping.amountCol);
      const parsedAmt = parseMoneyInput(rawAmt, currency);
      if (parsedAmt === null || parsedAmt === 0) {
        invalid += 1;
        previewRows.push({
          rowIndex,
          rawValues,
          status: "INVALID",
          reason: `Số tiền không hợp lệ (${currency}) / Invalid amount: "${rawAmt}"`,
        });
        return;
      }
      const explicitType = classifyExplicitType(rawType);
      if (explicitType) {
        txType = explicitType;
      } else {
        txType = parsedAmt < 0 ? "EXPENSE" : "INCOME";
      }
      absAmount = Math.abs(parsedAmt);
    } else {
      const rawDebit = readCell(rawValues, mapping.debitCol);
      const rawCredit = readCell(rawValues, mapping.creditCol);
      const parsedDebit = rawDebit ? parseMoneyInput(rawDebit, currency) : null;
      const parsedCredit = rawCredit ? parseMoneyInput(rawCredit, currency) : null;

      const debitVal = parsedDebit !== null ? Math.abs(parsedDebit) : 0;
      const creditVal = parsedCredit !== null ? Math.abs(parsedCredit) : 0;

      if (debitVal > 0 && creditVal > 0) {
        invalid += 1;
        previewRows.push({
          rowIndex,
          rawValues,
          status: "INVALID",
          reason: "Cả cột Chi (Debit) và Thu (Credit) đều > 0 / Both Debit and Credit populated",
        });
        return;
      }
      if (debitVal > 0) {
        txType = "EXPENSE";
        absAmount = debitVal;
      } else if (creditVal > 0) {
        txType = "INCOME";
        absAmount = creditVal;
      } else {
        invalid += 1;
        previewRows.push({
          rowIndex,
          rawValues,
          status: "INVALID",
          reason: `Không tìm thấy số tiền hợp lệ (${currency}) / Missing Debit or Credit value`,
        });
        return;
      }
    }

    const sourceRef = rawRef ? sanitizePlainText(rawRef).slice(0, 200) : null;
    const txDraft: DraftCsvTransaction = {
      account_id: accountId,
      destination_account_id: null,
      transaction_type: txType,
      amount: absAmount,
      category_id: defaultCategoryId,
      status: defaultStatus,
      verification_status: verificationStatus,
      transaction_date: normalizedDate,
      description,
      source_reference: sourceRef,
      is_demo: false,
    };

    const fingerprint = buildTransactionFingerprint(txDraft);
    const refLower = sourceRef?.toLowerCase() ?? "";

    const isExistingDupe =
      (refLower && existingRefs.has(refLower)) || existingFingerprints.has(fingerprint);
    const isInFileDupe =
      (refLower && seenRefsInFile.has(refLower)) || seenFingerprintsInFile.has(fingerprint);

    if (isExistingDupe || isInFileDupe) {
      duplicate += 1;
      previewRows.push({
        rowIndex,
        rawValues,
        status: "DUPLICATE",
        reason: isExistingDupe
          ? "Trùng giao dịch đã có trong sổ / Already exists in ledger"
          : "Trùng dòng trong cùng tệp CSV / Duplicate row inside CSV",
        fingerprint,
        transaction: txDraft,
      });
      return;
    }

    if (refLower) seenRefsInFile.add(refLower);
    seenFingerprintsInFile.add(fingerprint);
    ready += 1;
    previewRows.push({
      rowIndex,
      rawValues,
      status: "READY",
      fingerprint,
      transaction: txDraft,
    });
  });

  return {
    valid: true,
    errors: [],
    delimiter: parsed.delimiter,
    headers: parsed.headers,
    mapping,
    rows: previewRows,
    counts: {
      total: previewRows.length,
      ready,
      duplicate,
      invalid,
    },
  };
}

export function generateSampleCsvTemplate(currency = "VND"): string {
  const cur = currency.toUpperCase();
  if (cur === "VND") {
    return [
      "Date,Description,Amount,Reference",
      "2026-12-18,Thanh toan khach hang SaaS thang 12,15000000,FT26352001",
      "2026-12-19,Gia han ten mien & Cloud Server,-850000,FT26353002",
      "2026-12-20,Chi phi an uong & cafe lam viec,-240000,FT26354003",
    ].join("\n");
  }
  return [
    "Date,Description,Amount,Reference",
    "2026-12-18,Polar.sh Monthly SaaS Payout,420.00,POLAR-20261218-01",
    "2026-12-19,Vercel Pro & Domain Renewal,-24.50,INV-20261219-02",
    "2026-12-20,OpenRouter API Top-up,-15.00,OR-20261220-03",
  ].join("\n");
}
