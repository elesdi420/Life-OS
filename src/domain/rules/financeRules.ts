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

export interface FinanceSummary {
  hasAccounts: boolean;
  hasConfirmedTransactions: boolean;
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
}): FinanceSummary {
  const {
    accounts,
    transactions,
    budgets,
    categories,
    debts,
    periodStart,
    periodEnd,
  } = params;

  const activeAccounts = accounts.filter((a) => a.archived_at === null);
  const accountBalances = activeAccounts.map((acc) =>
    calculateAccountBalance(acc, transactions),
  );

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

  for (const tx of transactions) {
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

  const hasAccounts = activeAccounts.length > 0;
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

  const unreconciledAccountsCount = activeAccounts.filter(
    (a) => a.reconciliation_status !== "RECONCILED",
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
      for (const tx of transactions) {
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
    budgetUtilizations,
  };
}
