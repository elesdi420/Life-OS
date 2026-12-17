export const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";

/**
 * Returns YYYY-MM-DD in the specified timezone (BR-019).
 */
export function getDateKeyInTimezone(
  date: Date | string = new Date(),
  timezone: string = DEFAULT_TIMEZONE,
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) {
    throw new Error("Ngày không hợp lệ.");
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Extracts YYYY-MM-DD from an ISO date or ISO datetime string in the given timezone.
 */
export function normalizeToDateKey(
  value: string,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  return getDateKeyInTimezone(new Date(value), timezone);
}

/**
 * Formats YYYY-MM-DD or ISO datetime as DD/MM/YYYY (or YYYY-MM-DD if configured).
 */
export function formatDateDisplay(
  value: string | null | undefined,
  options?: {
    timezone?: string;
    dateFormat?: "DD/MM/YYYY" | "YYYY-MM-DD";
    fallback?: string;
    locale?: string;
  },
): string {
  const isEn = options?.locale?.toLowerCase().startsWith("en");
  const fallback = options?.fallback ?? (isEn ? "Unset" : "Chưa đặt");
  if (!value) return fallback;
  const timezone = options?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = options?.dateFormat ?? "DD/MM/YYYY";
  const key = normalizeToDateKey(value, timezone);
  const [y, m, d] = key.split("-");
  if (!y || !m || !d) return fallback;
  return dateFormat === "YYYY-MM-DD" ? `${y}-${m}-${d}` : `${d}/${m}/${y}`;
}

export function formatDateTimeDisplay(
  value: string | null | undefined,
  options?: {
    timezone?: string;
    timeFormat?: "24h" | "12h";
    dateFormat?: "DD/MM/YYYY" | "YYYY-MM-DD";
    fallback?: string;
    locale?: string;
  },
): string {
  const isEn = options?.locale?.toLowerCase().startsWith("en");
  const fallback = options?.fallback ?? (isEn ? "No data" : "Chưa có dữ liệu");
  if (!value) return fallback;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fallback;
  const timezone = options?.timezone ?? DEFAULT_TIMEZONE;
  const datePart = formatDateDisplay(value, {
    timezone,
    dateFormat: options?.dateFormat ?? "DD/MM/YYYY",
    fallback,
    locale: options?.locale,
  });
  const timePart = new Intl.DateTimeFormat(isEn ? "en-US" : "vi-VN", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: options?.timeFormat === "12h",
  }).format(d);
  return `${datePart} ${timePart}`;
}

/**
 * Returns { weekStart, weekEnd } as YYYY-MM-DD where week starts on Monday (default) or Sunday.
 */
export function getWeekRange(
  date: Date = new Date(),
  timezone: string = DEFAULT_TIMEZONE,
  weekStartsOn: 1 | 0 = 1,
): { weekStart: string; weekEnd: string } {
  const todayKey = getDateKeyInTimezone(date, timezone);
  const [yStr, mStr, dStr] = todayKey.split("-");
  const utcDate = new Date(
    Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)),
  );
  const dayOfWeek = utcDate.getUTCDay(); // 0 = Sunday, 1 = Monday ... 6 = Saturday
  const diffToStart =
    weekStartsOn === 1 ? (dayOfWeek === 0 ? -6 : 1 - dayOfWeek) : -dayOfWeek;

  const start = new Date(utcDate);
  start.setUTCDate(utcDate.getUTCDate() + diffToStart);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);

  const fmt = (dt: Date) =>
    `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;

  return { weekStart: fmt(start), weekEnd: fmt(end) };
}

export function getMonthRange(
  date: Date = new Date(),
  timezone: string = DEFAULT_TIMEZONE,
): { monthStart: string; monthEnd: string } {
  const todayKey = getDateKeyInTimezone(date, timezone);
  const [yStr, mStr] = todayKey.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    monthStart: `${yStr}-${mStr}-01`,
    monthEnd: `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [yStr, mStr, dStr] = dateKey.split("-");
  const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function formatLiveClock(
  date: Date,
  timezone: string = DEFAULT_TIMEZONE,
  timeFormat: "24h" | "12h" = "24h",
  locale: string = "vi-VN",
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD" = "DD/MM/YYYY",
): { weekday: string; dateStr: string; timeStr: string } {
  const intlLocale = locale.toLowerCase().startsWith("en") ? "en-US" : "vi-VN";
  const weekday = new Intl.DateTimeFormat(intlLocale, {
    timeZone: timezone,
    weekday: "long",
  }).format(date);
  const dateStr = formatDateDisplay(date.toISOString(), {
    timezone,
    dateFormat,
    locale: intlLocale,
  });
  const timeStr = new Intl.DateTimeFormat(intlLocale, {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: timeFormat === "12h",
  }).format(date);
  return { weekday, dateStr, timeStr };
}
