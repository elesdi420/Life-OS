import { describe, expect, it } from "vitest";
import {
  calculateAccountBalance,
  calculateFinanceSummary,
} from "@/domain/rules/financeRules";
import {
  formatMoney,
  formatMoneyForInput,
  formatVnd,
  parseMoneyInput,
  parseVndInput,
} from "@/lib/currency";
import type {
  Account,
  Budget,
  Category,
  Debt,
  Transaction,
} from "@/domain/entities/types";

const baseAccount: Account = {
  id: "acc-bank",
  name: "Ngân hàng",
  account_type: "BANK",
  opening_balance: 10000000,
  reserved_amount: 2000000,
  currency: "VND",
  reconciliation_status: "UNRECONCILED",
  reconciled_at: null,
  notes: null,
  archived_at: null,
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-01T00:00:00.000Z",
  is_demo: false,
};

const savingsAccount: Account = {
  ...baseAccount,
  id: "acc-save",
  name: "Quỹ dự phòng",
  account_type: "SAVINGS",
  opening_balance: 5000000,
  reserved_amount: 5000000,
};

const categories: Category[] = [
  { id: "cat-inc", name: "Lương", kind: "INCOME", color: "#10b981", is_demo: false },
  { id: "cat-food", name: "Ăn uống", kind: "EXPENSE", color: "#f59e0b", is_demo: false },
];

describe("Finance Domain Rules (BR-007, BR-008, BR-009, BR-016, AC-010..AC-015)", () => {
  it("BR-009: strictly parses integer VND and rejects decimal / floating-point values", () => {
    expect(parseVndInput("1500000")).toBe(1500000);
    expect(parseVndInput("1.500.000")).toBe(1500000);
    expect(parseVndInput("1,500,000 ₫")).toBe(1500000);
    expect(parseVndInput("1500.5")).toBeNull();
    expect(parseVndInput("12.34")).toBeNull();
    expect(parseVndInput("abc")).toBeNull();
    expect(formatVnd(null)).toBe("Chưa có dữ liệu");
  });

  it("AC-010, AC-011, AC-012, AC-013: confirmed income/expense update balance; expected excluded; transfer neutral to net income", () => {
    const txs: Transaction[] = [
      {
        id: "tx-1",
        account_id: "acc-bank",
        destination_account_id: null,
        transaction_type: "INCOME",
        amount: 20000000,
        category_id: "cat-inc",
        status: "CONFIRMED",
        verification_status: "USER_REPORTED",
        transaction_date: "2026-12-05",
        description: "Lương tháng",
        source_reference: null,
        created_at: "2026-12-05T00:00:00.000Z",
        updated_at: "2026-12-05T00:00:00.000Z",
        is_demo: false,
      },
      {
        id: "tx-2",
        account_id: "acc-bank",
        destination_account_id: null,
        transaction_type: "INCOME",
        amount: 7000000,
        category_id: "cat-inc",
        status: "EXPECTED",
        verification_status: "UNVERIFIED",
        transaction_date: "2026-12-20",
        description: "Hoa hồng dự kiến",
        source_reference: null,
        created_at: "2026-12-05T00:00:00.000Z",
        updated_at: "2026-12-05T00:00:00.000Z",
        is_demo: false,
      },
      {
        id: "tx-3",
        account_id: "acc-bank",
        destination_account_id: null,
        transaction_type: "EXPENSE",
        amount: 3500000,
        category_id: "cat-food",
        status: "CONFIRMED",
        verification_status: "USER_REPORTED",
        transaction_date: "2026-12-10",
        description: "Ăn uống",
        source_reference: null,
        created_at: "2026-12-10T00:00:00.000Z",
        updated_at: "2026-12-10T00:00:00.000Z",
        is_demo: false,
      },
      {
        id: "tx-4",
        account_id: "acc-bank",
        destination_account_id: "acc-save",
        transaction_type: "TRANSFER",
        amount: 4000000,
        category_id: null,
        status: "CONFIRMED",
        verification_status: "VERIFIED",
        transaction_date: "2026-12-12",
        description: "Chuyển sang quỹ dự phòng",
        source_reference: null,
        created_at: "2026-12-12T00:00:00.000Z",
        updated_at: "2026-12-12T00:00:00.000Z",
        is_demo: false,
      },
    ];

    // Bank: 10M + 20M (confirmed inc) - 3.5M (confirmed exp) - 4M (transfer out) = 22.5M
    // Expected 7M must NOT be included!
    const bankBal = calculateAccountBalance(baseAccount, txs);
    expect(bankBal.recordedBalance).toBe(22500000);
    expect(bankBal.availableBalance).toBe(20500000); // minus 2M reserved

    // Savings: 5M + 4M (transfer in) = 9M
    const saveBal = calculateAccountBalance(savingsAccount, txs);
    expect(saveBal.recordedBalance).toBe(9000000);

    const budgets: Budget[] = [
      {
        id: "b1",
        category_id: "cat-food",
        period_start: "2026-12-01",
        period_end: "2026-12-31",
        allocated_amount: 5000000,
        status: "ACTIVE",
        created_at: "2026-12-01T00:00:00.000Z",
        updated_at: "2026-12-01T00:00:00.000Z",
        is_demo: false,
      },
    ];

    const debts: Debt[] = [
      {
        id: "d1",
        creditor: "Trả góp A",
        outstanding_amount: 6000000,
        installment_amount: 1000000,
        due_date: "2026-12-25",
        status: "ACTIVE",
        verification_status: "USER_REPORTED",
        notes: null,
        created_at: "2026-12-01T00:00:00.000Z",
        updated_at: "2026-12-01T00:00:00.000Z",
        is_demo: false,
      },
    ];

    const summary = calculateFinanceSummary({
      accounts: [baseAccount, savingsAccount],
      transactions: txs,
      budgets,
      categories,
      debts,
      periodStart: "2026-12-01",
      periodEnd: "2026-12-31",
    });

    // Transfers excluded from total income & total expense!
    expect(summary.totalConfirmedIncome).toBe(20000000);
    expect(summary.totalConfirmedExpenses).toBe(3500000);
    expect(summary.netCashFlow).toBe(16500000);
    expect(summary.totalExpectedIncome).toBe(7000000);
    expect(summary.totalRecordedBalance).toBe(31500000);
    expect(summary.totalReservedFunds).toBe(7000000);
    expect(summary.totalAvailableFunds).toBe(24500000);
    expect(summary.upcomingDebtTotal).toBe(6000000);

    // AC-014: Budget calculation accuracy
    expect(summary.budgetUtilizations[0]?.spentAmount).toBe(3500000);
    expect(summary.budgetUtilizations[0]?.remainingAmount).toBe(1500000);
    expect(summary.budgetUtilizations[0]?.utilizationPercent).toBe(70);
    expect(summary.budgetUtilizations[0]?.isOverBudget).toBe(false);
  });

  it("BR-016 / AC-015: returns null balances when no accounts exist instead of fabricating zero", () => {
    const emptySummary = calculateFinanceSummary({
      accounts: [],
      transactions: [],
      budgets: [],
      categories: [],
      debts: [],
    });
    expect(emptySummary.hasAccounts).toBe(false);
    expect(emptySummary.totalRecordedBalance).toBeNull();
    expect(emptySummary.totalAvailableFunds).toBeNull();
  });

  it("Global SaaS Multi-Currency: stores USD/EUR as integer cents without float drift", () => {
    expect(parseMoneyInput("19.99", "USD")).toBe(1999);
    expect(parseMoneyInput("$1,250.50", "USD")).toBe(125050);
    expect(parseMoneyInput("49", "USD")).toBe(4900);
    expect(parseMoneyInput("19.999", "USD")).toBeNull();

    expect(formatMoney(1999, { currency: "USD", locale: "en-US" })).toBe("$19.99");
    expect(formatMoney(-125050, { currency: "USD", locale: "en-US" })).toBe("-$1,250.50");
    expect(formatMoneyForInput(1999, "USD")).toBe("19.99");
    expect(formatMoneyForInput(1500000, "VND")).toBe("1500000");
  });

  it("BL-003: isolates mixed-currency accounts & transactions instead of summing VND đồng with USD cents", () => {
    const usdAccount: Account = {
      ...baseAccount,
      id: "acc-usd",
      name: "Mercury Checking",
      opening_balance: 10000, // $100.00
      reserved_amount: 1000, // $10.00
      currency: "USD",
    };

    const mixedTxs: Transaction[] = [
      {
        id: "tx-vnd-in",
        account_id: "acc-bank",
        destination_account_id: null,
        transaction_type: "INCOME",
        amount: 2000000, // 2,000,000 VND
        category_id: "cat-inc",
        status: "CONFIRMED",
        verification_status: "USER_REPORTED",
        transaction_date: "2026-12-10",
        description: "Thu VND",
        source_reference: null,
        created_at: "2026-12-10T00:00:00.000Z",
        updated_at: "2026-12-10T00:00:00.000Z",
        is_demo: false,
      },
      {
        id: "tx-usd-in",
        account_id: "acc-usd",
        destination_account_id: null,
        transaction_type: "INCOME",
        amount: 5000, // $50.00
        category_id: "cat-inc",
        status: "CONFIRMED",
        verification_status: "USER_REPORTED",
        transaction_date: "2026-12-11",
        description: "Stripe Payout",
        source_reference: null,
        created_at: "2026-12-11T00:00:00.000Z",
        updated_at: "2026-12-11T00:00:00.000Z",
        is_demo: false,
      },
      {
        id: "tx-usd-out",
        account_id: "acc-usd",
        destination_account_id: null,
        transaction_type: "EXPENSE",
        amount: 2000, // $20.00
        category_id: "cat-food",
        status: "CONFIRMED",
        verification_status: "USER_REPORTED",
        transaction_date: "2026-12-12",
        description: "Hosting",
        source_reference: null,
        created_at: "2026-12-12T00:00:00.000Z",
        updated_at: "2026-12-12T00:00:00.000Z",
        is_demo: false,
      },
    ];

    const vndSummary = calculateFinanceSummary({
      accounts: [baseAccount, usdAccount],
      transactions: mixedTxs,
      budgets: [],
      categories,
      debts: [],
      currency: "VND",
    });

    expect(vndSummary.hasMixedCurrencies).toBe(true);
    expect(vndSummary.currenciesPresent).toEqual(["USD", "VND"]);
    expect(vndSummary.effectiveCurrency).toBe("VND");
    expect(vndSummary.allAccountBalances).toHaveLength(2);
    expect(vndSummary.accountBalances).toHaveLength(1);
    expect(vndSummary.totalRecordedBalance).toBe(12000000);
    expect(vndSummary.totalAvailableFunds).toBe(10000000);
    expect(vndSummary.totalConfirmedIncome).toBe(2000000);
    expect(vndSummary.totalConfirmedExpenses).toBe(0);

    const usdSummary = calculateFinanceSummary({
      accounts: [baseAccount, usdAccount],
      transactions: mixedTxs,
      budgets: [],
      categories,
      debts: [],
      currency: "USD",
    });

    expect(usdSummary.effectiveCurrency).toBe("USD");
    expect(usdSummary.accountBalances).toHaveLength(1);
    expect(usdSummary.totalRecordedBalance).toBe(13000); // $130.00
    expect(usdSummary.totalReservedFunds).toBe(1000); // $10.00
    expect(usdSummary.totalAvailableFunds).toBe(12000); // $120.00
    expect(usdSummary.totalConfirmedIncome).toBe(5000);
    expect(usdSummary.totalConfirmedExpenses).toBe(2000);
    expect(usdSummary.netCashFlow).toBe(3000);
    expect(usdSummary.balancesByCurrency).toEqual([
      {
        currency: "USD",
        recordedBalance: 13000,
        reservedFunds: 1000,
        availableFunds: 12000,
        accountCount: 1,
      },
      {
        currency: "VND",
        recordedBalance: 12000000,
        reservedFunds: 2000000,
        availableFunds: 10000000,
        accountCount: 1,
      },
    ]);
  });
});
