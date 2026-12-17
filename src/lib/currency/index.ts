/**
 * Deterministic integer VND formatting and parsing (BR-009, BR-016).
 * Zero floating-point arithmetic is used for currency storage or math.
 */

export function assertIntegerVnd(value: number, label = "Số tiền"): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} phải là số nguyên VND hợp lệ.`);
  }
  return value;
}

export function formatVnd(
  amount: number | null | undefined,
  options?: { currency?: string; showSign?: boolean; fallback?: string },
): string {
  const fallback = options?.fallback ?? "Chưa có dữ liệu";
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return fallback;
  }
  const intVal = Math.trunc(amount);
  const currency = options?.currency ?? "VND";
  const sign =
    options?.showSign && intVal > 0 ? "+" : intVal < 0 ? "-" : "";
  const formattedAbs = new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 0,
  }).format(Math.abs(intVal));

  if (currency === "VND") {
    return `${sign}${formattedAbs} ₫`;
  }
  return `${sign}${formattedAbs} ${currency}`;
}

/**
 * Parses a Vietnamese/numeric integer string (e.g., "1.500.000" or "1500000") into a safe integer.
 * Rejects decimals cleanly so floating-point amounts are never silently accepted.
 */
export function parseVndInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Allow dots/commas/spaces as thousand separators only if groups of 3 or clean integer digits
  const normalized = trimmed.replace(/[₫\s]/g, "").replace(/[.,](?=\d{3}(?:[.,]|$))/g, "");
  if (!/^-?\d+$/.test(normalized)) {
    return null;
  }
  const parsed = Number(normalized);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
