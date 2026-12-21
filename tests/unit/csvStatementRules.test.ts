import { describe, expect, it } from "vitest";
import {
  buildCsvImportPreview,
  detectCsvColumnMapping,
  generateSampleCsvTemplate,
  normalizeStatementDate,
  parseCsvMatrix,
} from "@/domain/rules/csvStatementRules";
import type { Transaction } from "@/domain/entities/types";

describe("Smart CSV Statement Importer Rules (BL-007 / BR-009 / BR-010 / BR-023)", () => {
  it("parses RFC-4180 CSV with UTF-8 BOM, quoted commas, and semicolon/tab delimiters", () => {
    const csv = `\uFEFFDate,Description,Amount,Reference\r\n2026-12-18,"Stripe, Inc. Payout",420.50,ST-01\r\n2026-12-19,"Coffee ""Meeting""",-12.25,ST-02`;
    const parsed = parseCsvMatrix(csv);
    expect(parsed.delimiter).toBe(",");
    expect(parsed.headers).toEqual(["Date", "Description", "Amount", "Reference"]);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]?.[1]).toBe("Stripe, Inc. Payout");
    expect(parsed.rows[1]?.[1]).toBe('Coffee "Meeting"');

    const semi = `Ngày GD;Diễn giải;Phát sinh nợ;Phát sinh có;Mã GD\n18/12/2026;Chuyển khoản ăn trưa;150.000;;FT001`;
    const semiParsed = parseCsvMatrix(semi);
    expect(semiParsed.delimiter).toBe(";");
    expect(semiParsed.rows[0]).toEqual(["18/12/2026", "Chuyển khoản ăn trưa", "150.000", "", "FT001"]);
  });

  it("auto-maps English Wise/Stripe and Vietnamese Bank split Debit/Credit headers", () => {
    const enMap = detectCsvColumnMapping(["Date", "Description", "Amount", "Reference"]);
    expect(enMap.dateCol).toBe(0);
    expect(enMap.descriptionCol).toBe(1);
    expect(enMap.amountCol).toBe(2);
    expect(enMap.referenceCol).toBe(3);

    const vnMap = detectCsvColumnMapping([
      "Ngày GD",
      "Diễn giải",
      "Phát sinh nợ",
      "Phát sinh có",
      "Mã giao dịch",
    ]);
    expect(vnMap.dateCol).toBe(0);
    expect(vnMap.descriptionCol).toBe(1);
    expect(vnMap.debitCol).toBe(2);
    expect(vnMap.creditCol).toBe(3);
    expect(vnMap.amountCol).toBeNull();
    expect(vnMap.referenceCol).toBe(4);
  });

  it("normalizes statement dates accurately and rejects impossible calendar dates", () => {
    expect(normalizeStatementDate("2026-12-20")).toBe("2026-12-20");
    expect(normalizeStatementDate("2026-12-20T09:15:00Z")).toBe("2026-12-20");
    expect(normalizeStatementDate("20/12/2026", "AUTO")).toBe("2026-12-20");
    expect(normalizeStatementDate("12/20/2026", "AUTO")).toBe("2026-12-20");
    expect(normalizeStatementDate("05/06/2026", "DMY")).toBe("2026-06-05");
    expect(normalizeStatementDate("05/06/2026", "MDY")).toBe("2026-05-06");
    expect(normalizeStatementDate("31/02/2026", "DMY")).toBeNull();
    expect(normalizeStatementDate("invalid-date")).toBeNull();
  });

  it("builds exact minor-unit USD preview and detects both existing and in-file duplicates", () => {
    const existing: Transaction[] = [
      {
        id: "tx-existing-1",
        account_id: "acc-usd",
        destination_account_id: null,
        transaction_type: "INCOME",
        amount: 42000,
        category_id: null,
        status: "CONFIRMED",
        verification_status: "VERIFIED",
        transaction_date: "2026-12-18",
        description: "Polar.sh Monthly SaaS Payout",
        source_reference: "POLAR-20261218-01",
        created_at: "2026-12-18T00:00:00.000Z",
        updated_at: "2026-12-18T00:00:00.000Z",
        is_demo: false,
      },
    ];

    const sampleUsd = generateSampleCsvTemplate("USD") + "\n2026-12-19,Vercel Pro & Domain Renewal,-24.50,INV-20261219-02\nbad-date,Broken Row,10.00,ERR-01";
    const preview = buildCsvImportPreview({
      raw: sampleUsd,
      accountId: "acc-usd",
      currency: "USD",
      existingTransactions: existing,
    });

    expect(preview.valid).toBe(true);
    expect(preview.counts.total).toBe(5);
    expect(preview.counts.ready).toBe(2); // Vercel (-2450) + OpenRouter (-1500)
    expect(preview.counts.duplicate).toBe(2); // 1 existing Polar + 1 in-file Vercel dupe
    expect(preview.counts.invalid).toBe(1); // bad-date row

    const readyTxs = preview.rows.filter((r) => r.status === "READY").map((r) => r.transaction);
    expect(readyTxs[0]).toMatchObject({
      transaction_type: "EXPENSE",
      amount: 2450,
      transaction_date: "2026-12-19",
      source_reference: "INV-20261219-02",
    });
    expect(readyTxs[1]).toMatchObject({
      transaction_type: "EXPENSE",
      amount: 1500,
      transaction_date: "2026-12-20",
    });
  });

  it("supports split Debit/Credit Vietnamese VND bank statements", () => {
    const vnCsv = [
      "Ngày GD;Diễn giải;Phát sinh nợ;Phát sinh có;Mã GD",
      "18/12/2026;Nhận lương tháng 12;;25.000.000;VCB-001",
      "19/12/2026;Thanh toán tiền điện;1.250.000;;VCB-002",
    ].join("\n");

    const preview = buildCsvImportPreview({
      raw: vnCsv,
      accountId: "acc-vcb",
      currency: "VND",
      existingTransactions: [],
    });

    expect(preview.valid).toBe(true);
    expect(preview.counts.ready).toBe(2);
    expect(preview.rows[0]?.transaction).toMatchObject({
      transaction_type: "INCOME",
      amount: 25000000,
      transaction_date: "2026-12-18",
    });
    expect(preview.rows[1]?.transaction).toMatchObject({
      transaction_type: "EXPENSE",
      amount: 1250000,
      transaction_date: "2026-12-19",
    });
  });
});
