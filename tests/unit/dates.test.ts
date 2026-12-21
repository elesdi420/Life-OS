import { describe, expect, it } from "vitest";
import {
  buildCalendarMonthGrid,
  getCalendarWeekdayHeaders,
} from "@/lib/dates";

describe("Calendar Week-Start & Locale Helpers (BL-004)", () => {
  it("returns localized weekday headers for Monday vs Sunday start in VI and EN", () => {
    expect(getCalendarWeekdayHeaders("vi", 1)).toEqual([
      "T2",
      "T3",
      "T4",
      "T5",
      "T6",
      "T7",
      "CN",
    ]);
    expect(getCalendarWeekdayHeaders("vi", 0)).toEqual([
      "CN",
      "T2",
      "T3",
      "T4",
      "T5",
      "T6",
      "T7",
    ]);
    expect(getCalendarWeekdayHeaders("en", 1)).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
    expect(getCalendarWeekdayHeaders("en", 0)).toEqual([
      "Sun",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
    ]);
  });

  it("aligns month grid leading cells correctly for Monday (1) vs Sunday (0) week start", () => {
    // December 2026: 2026-12-01 is a Tuesday (weekday === 2)
    const monGrid = buildCalendarMonthGrid(2026, 11, 1);
    expect(monGrid[0]).toMatchObject({ dateKey: "2026-11-30", inMonth: false, weekday: 1 });
    expect(monGrid[1]).toMatchObject({ dateKey: "2026-12-01", inMonth: true, weekday: 2 });
    expect(monGrid.filter((c) => c.inMonth)).toHaveLength(31);
    expect(monGrid.length).toBe(42);

    const sunGrid = buildCalendarMonthGrid(2026, 11, 0);
    expect(sunGrid[0]).toMatchObject({ dateKey: "2026-11-29", inMonth: false, weekday: 7 });
    expect(sunGrid[1]).toMatchObject({ dateKey: "2026-11-30", inMonth: false, weekday: 1 });
    expect(sunGrid[2]).toMatchObject({ dateKey: "2026-12-01", inMonth: true, weekday: 2 });
    expect(sunGrid.filter((c) => c.inMonth)).toHaveLength(31);
    expect(sunGrid.length).toBe(42);
  });
});
