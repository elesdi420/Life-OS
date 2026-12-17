/**
 * Deterministic integer minor-unit currency formatting and parsing (BR-009, BR-016).
 * - Zero floating-point arithmetic is used for currency storage or math.
 * - VND stores integer đồng (0 decimals). USD / EUR / SGD store integer cents (2 decimals).
 */

export interface CurrencySpec {
  code: string;
  symbol: string;
  decimals: number;
  nameVi: string;
  nameEn: string;
  defaultLocale: string;
}

export const SUPPORTED_CURRENCIES: Record<string, CurrencySpec> = {
  VND: {
    code: "VND",
    symbol: "₫",
    decimals: 0,
    nameVi: "VND (₫ — Số nguyên)",
    nameEn: "VND (₫ — Integer)",
    defaultLocale: "vi-VN",
  },
  USD: {
    code: "USD",
    symbol: "$",
    decimals: 2,
    nameVi: "USD ($ — Lưu theo cent)",
    nameEn: "USD ($ — Stored as cents)",
    defaultLocale: "en-US",
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    decimals: 2,
    nameVi: "EUR (€ — Lưu theo cent)",
    nameEn: "EUR (€ — Stored as cents)",
    defaultLocale: "en-US",
  },
  SGD: {
    code: "SGD",
    symbol: "S$",
    decimals: 2,
    nameVi: "SGD (S$ — Lưu theo cent)",
    nameEn: "SGD (S$ — Stored as cents)",
    defaultLocale: "en-US",
  },
};

export function getCurrencySpec(currency = "VND"): CurrencySpec {
  const upper = currency.toUpperCase();
  return (
    SUPPORTED_CURRENCIES[upper] ?? {
      code: upper,
      symbol: upper,
      decimals: 0,
      nameVi: upper,
      nameEn: upper,
      defaultLocale: "en-US",
    }
  );
}

export function assertIntegerVnd(value: number, label = "Số tiền"): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} phải là số nguyên hợp lệ (minor unit).`);
  }
  return value;
}

export function formatMoney(
  amount: number | null | undefined,
  options?: {
    currency?: string;
    locale?: string;
    showSign?: boolean;
    fallback?: string;
  },
): string {
  const locale = options?.locale ?? "vi-VN";
  const fallback =
    options?.fallback ??
    (locale.toLowerCase().startsWith("en") ? "No data" : "Chưa có dữ liệu");
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return fallback;
  }

  const intVal = Math.trunc(amount);
  const spec = getCurrencySpec(options?.currency ?? "VND");
  const sign =
    options?.showSign && intVal > 0 ? "+" : intVal < 0 ? "-" : "";
  const absInt = Math.abs(intVal);

  if (spec.decimals === 0) {
    const formattedAbs = new Intl.NumberFormat(
      spec.code === "VND" ? "vi-VN" : locale,
      { maximumFractionDigits: 0 },
    ).format(absInt);
    if (spec.code === "VND") {
      return `${sign}${formattedAbs} ₫`;
    }
    return `${sign}${formattedAbs} ${spec.code}`;
  }

  const factor = 10 ** spec.decimals;
  const whole = Math.floor(absInt / factor);
  const frac = String(absInt % factor).padStart(spec.decimals, "0");
  const formattedWhole = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(whole);
  return `${sign}${spec.symbol}${formattedWhole}.${frac}`;
}

export const formatVnd = formatMoney;

/**
 * Formats integer minor units back to an editable plain string without currency symbol.
 * E.g. VND 1500000 -> "1500000"; USD 1999 -> "19.99".
 */
export function formatMoneyForInput(
  amount: number | null | undefined,
  currency = "VND",
): string {
  if (amount === null || amount === undefined || !Number.isSafeInteger(amount)) {
    return "";
  }
  const spec = getCurrencySpec(currency);
  if (spec.decimals === 0) {
    return String(amount);
  }
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  const factor = 10 ** spec.decimals;
  const whole = Math.floor(abs / factor);
  const frac = String(abs % factor).padStart(spec.decimals, "0");
  return `${sign}${whole}.${frac}`;
}

/**
 * Parses a user-entered monetary string into integer minor units for the given currency.
 * - For 0-decimal currencies (VND): rejects decimals; strips thousand separators like "1.500.000".
 * - For 2-decimal currencies (USD/EUR/SGD): parses up to 2 fractional digits into integer cents (e.g. "19.99" -> 1999) without float precision loss.
 */
export function parseMoneyInput(raw: string, currency = "VND"): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const spec = getCurrencySpec(currency);
  if (spec.decimals === 0) {
    const normalized = trimmed
      .replace(/[₫\s]/g, "")
      .replace(/[.,](?=\d{3}(?:[.,]|$))/g, "");
    if (!/^-?\d+$/.test(normalized)) {
      return null;
    }
    const parsed = Number(normalized);
    return Number.isSafeInteger(parsed) ? parsed : null;
  }

  // Strip symbols, spaces, and thousands commas like "1,250.50" -> "1250.50"
  let cleaned = trimmed.replace(/[$€S\s,]/g, "");
  if (cleaned.startsWith("-")) {
    const rest = parseMoneyInput(cleaned.slice(1), currency);
    return rest === null ? null : -rest;
  }
  // Support single comma decimal like "19,99" if caller didn't use dots
  if (/^\d+,\d{1,2}$/.test(trimmed.trim())) {
    cleaned = trimmed.trim().replace(",", ".");
  }
  const match = cleaned.match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;

  const wholePart = Number(match[1]);
  const fracStr = (match[2] ?? "").padEnd(spec.decimals, "0");
  const fracPart = Number(fracStr || "0");
  const minorUnits = wholePart * 10 ** spec.decimals + fracPart;
  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
}

export function parseVndInput(raw: string, currency = "VND"): number | null {
  return parseMoneyInput(raw, currency);
}
