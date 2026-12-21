import type {
  Account,
  Budget,
  Category,
  Debt,
  Transaction,
} from "@/domain/entities/types";
import { assertIntegerVnd } from "@/lib/currency";

export interface AccountBalanceSummary {
  account: Account;
  recordedBalance: number;
  reservedAmount: number;
  availableBalance: number;
  confirmedTxCount: number;
  expectedTxCount: number;
}

export interface BudgetUtilizationSummary {
  budget: Budget;
  categoryName: string;
  categoryColor: string;
  allocatedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  utilizationPercent: number;
  isOverBudget: boolean;
}

export interface CurrencyBalanceBucket {
  currency: string;
  recordedBalance: number;
  reservedFunds: number;
  availableFunds: number;
  accountCount: number;
}

export interface FinanceSummary {
  hasAccounts: boolean;
  hasConfirmedTransactions: boolean;
  effectiveCurrency: string | null;
  currenciesPresent: string[];
  hasMixedCurrencies: boolean;
  balancesByCurrency: CurrencyBalanceBucket[];
  totalConfirmedIncome: number;
  totalConfirmedExpenses: number;
  netCashFlow: number;
  totalExpectedIncome: number;
  totalExpectedExpenses: number;
  totalRecordedBalance: number | null;
  totalReservedFunds: number | null;
  totalAvailableFunds: number | null;
  unreconciledAccountsCount: number;
  upcomingDebtTotal: number;
  activeDebtCount: number;
  accountBalances: AccountBalanceSummary[];
  allAccountBalances: AccountBalanceSummary[];
  budgetUtilizations: BudgetUtilizationSummary[];
}

/**
 * Computes an account's recorded balance deterministically using integer VND math.
 * - BR-007: EXPECTED transactions are excluded from recorded balances.
 * - BR-008: TRANSFER deducts from source account and adds to destination account.
 * - BR-009: Strictly integer VND arithmetic.
 * - Reserved funds are NOT counted as expenses, only subtracted to derive available balance.
 */
export function calculateAccountBalance(
  account: Account,
  transactions: Transaction[],
): AccountBalanceSummary {
  let balance = assertIntegerVnd(account.opening_balance, "Số dư đầu kỳ");
  const reserved = assertIntegerVnd(account.reserved_amount, "Quỹ dự phòng");
  let confirmedTxCount = 0;
  let expectedTxCount = 0;

  for (const tx of transactions) {
    const involvesAccount =
      tx.account_id === account.id ||
      (tx.transaction_type === "TRANSFER" &&
        tx.destination_account_id === account.id);

    if (!involvesAccount) continue;

    if (tx.status === "EXPECTED") {
      expectedTxCount += 1;
      continue;
    }
    if (tx.status !== "CONFIRMED") {
      continue;
    }

    const amt = assertIntegerVnd(tx.amount, "Số tiền giao dịch");
    confirmedTxCount += 1;

    if (tx.transaction_type === "INCOME" && tx.account_id === account.id) {
      balance += amt;
    } else if (tx.transaction_type === "EXPENSE" && tx.account_id === account.id) {
      balance -= amt;
    } else if (tx.transaction_type === "TRANSFER") {
      if (tx.account_id === account.id) {
        balance -= amt;
      }
      if (tx.destination_account_id === account.id) {
        balance += amt;
      }
    }
  }

  return {
    account,
    recordedBalance: balance,
    reservedAmount: reserved,
    availableBalance: balance - reserved,
    confirmedTxCount,
    expectedTxCount,
  };
}

/**
 * Calculates full personal finance summary with strict separation of confirmed vs expected
 * and exclusion of internal transfers from income/expense totals (BR-007, BR-008, BR-009, BR-016).
 */
export function calculateFinanceSummary(params: {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  categories: Category[];
  debts: Debt[];
  periodStart?: string;
  periodEnd?: string;
  currency?: string;
}): FinanceSummary {
  const {
    accounts,
    transactions,
    budgets,
    categories,
    debts,
    periodStart,
    periodEnd,
    currency,
  } = params;

  const activeAccounts = accounts.filter((a) => a.archived_at === null);
  const allAccountBalances = activeAccounts.map((acc) =>
    calculateAccountBalance(acc, transactions),
  );

  // Group active account balances strictly by currency (BL-003: never sum mixed minor units)
  const bucketMap = new Map<string, CurrencyBalanceBucket>();
  for (const item of allAccountBalances) {
    const code = (item.account.currency || "VND").toUpperCase();
    const existing = bucketMap.get(code);
    if (existing) {
      existing.recordedBalance += item.recordedBalance;
      existing.reservedFunds += item.reservedAmount;
      existing.availableFunds += item.availableBalance;
      existing.accountCount += 1;
    } else {
      bucketMap.set(code, {
        currency: code,
        recordedBalance: item.recordedBalance,
        reservedFunds: item.reservedAmount,
        availableFunds: item.availableBalance,
        accountCount: 1,
      });
    }
  }

  const balancesByCurrency = Array.from(bucketMap.values()).sort((a, b) =>
    a.currency.localeCompare(b.currency),
  );
  const currenciesPresent = balancesByCurrency.map((b) => b.currency);
  const hasMixedCurrencies = currenciesPresent.length > 1;
  const effectiveCurrency = currency
    ? currency.toUpperCase()
    : (currenciesPresent[0] ?? null);

  const accountBalances = effectiveCurrency
    ? allAccountBalances.filter(
        (item) => (item.account.currency || "VND").toUpperCase() === effectiveCurrency,
      )
    : allAccountBalances;

  const accountCurrencyById = new Map<string, string>(
    accounts.map((a) => [a.id, (a.currency || "VND").toUpperCase()]),
  );

  const scopedTransactions = effectiveCurrency
    ? transactions.filter((tx) => {
        const srcCurrency = accountCurrencyById.get(tx.account_id);
        return !srcCurrency || srcCurrency === effectiveCurrency;
      })
    : transactions;

  const inPeriod = (dateKey: string) => {
    if (periodStart && dateKey < periodStart) return false;
    if (periodEnd && dateKey > periodEnd) return false;
    return true;
  };

  let totalConfirmedIncome = 0;
  let totalConfirmedExpenses = 0;
  let totalExpectedIncome = 0;
  let totalExpectedExpenses = 0;
  let hasConfirmedTransactions = false;

  for (const tx of scopedTransactions) {
    if (!inPeriod(tx.transaction_date)) continue;
    if (tx.status === "CANCELLED") continue;
    // BR-008: Internal transfers never count as income or expense
    if (tx.transaction_type === "TRANSFER") continue;

    const amt = assertIntegerVnd(tx.amount);
    if (tx.status === "CONFIRMED") {
      hasConfirmedTransactions = true;
      if (tx.transaction_type === "INCOME") {
        totalConfirmedIncome += amt;
      } else if (tx.transaction_type === "EXPENSE") {
        totalConfirmedExpenses += amt;
      }
    } else if (tx.status === "EXPECTED") {
      if (tx.transaction_type === "INCOME") {
        totalExpectedIncome += amt;
      } else if (tx.transaction_type === "EXPENSE") {
        totalExpectedExpenses += amt;
      }
    }
  }

  const hasAccounts = accountBalances.length > 0;
  const totalRecordedBalance = hasAccounts
    ? accountBalances.reduce((sum, item) => sum + item.recordedBalance, 0)
    : null;
  const totalReservedFunds = hasAccounts
    ? accountBalances.reduce((sum, item) => sum + item.reservedAmount, 0)
    : null;
  const totalAvailableFunds =
    totalRecordedBalance !== null && totalReservedFunds !== null
      ? totalRecordedBalance - totalReservedFunds
      : null;

  const unreconciledAccountsCount = accountBalances.filter(
    (item) => item.account.reconciliation_status !== "RECONCILED",
  ).length;

  const activeDebts = debts.filter((d) => d.status !== "PAID");
  const upcomingDebtTotal = activeDebts.reduce(
    (sum, d) => sum + assertIntegerVnd(d.outstanding_amount),
    0,
  );

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const budgetUtilizations: BudgetUtilizationSummary[] = budgets
    .filter((b) => b.status === "ACTIVE")
    .map((budget) => {
      const cat = categoryMap.get(budget.category_id);
      let spentAmount = 0;
      for (const tx of scopedTransactions) {
        if (
          tx.status === "CONFIRMED" &&
          tx.transaction_type === "EXPENSE" &&
          tx.category_id === budget.category_id &&
          tx.transaction_date >= budget.period_start &&
          tx.transaction_date <= budget.period_end
        ) {
          spentAmount += assertIntegerVnd(tx.amount);
        }
      }
      const allocated = assertIntegerVnd(budget.allocated_amount);
      const remainingAmount = allocated - spentAmount;
      const utilizationPercent =
        allocated > 0 ? Math.round((spentAmount / allocated) * 100) : 0;

      return {
        budget,
        categoryName: cat?.name ?? "Danh mục khác",
        categoryColor: cat?.color ?? "#6366f1",
        allocatedAmount: allocated,
        spentAmount,
        remainingAmount,
        utilizationPercent,
        isOverBudget: spentAmount > allocated,
      };
    });

  return {
    hasAccounts,
    hasConfirmedTransactions,
    effectiveCurrency,
    currenciesPresent,
    hasMixedCurrencies,
    balancesByCurrency,
    totalConfirmedIncome,
    totalConfirmedExpenses,
    netCashFlow: totalConfirmedIncome - totalConfirmedExpenses,
    totalExpectedIncome,
    totalExpectedExpenses,
    totalRecordedBalance,
    totalReservedFunds,
    totalAvailableFunds,
    unreconciledAccountsCount,
    upcomingDebtTotal,
    activeDebtCount: activeDebts.length,
    accountBalances,
    allAccountBalances,
    budgetUtilizations,
  };
}
