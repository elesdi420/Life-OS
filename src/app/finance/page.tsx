"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  ArrowLeftRight,
  CheckCircle2,
  Edit3,
  FileSpreadsheet,
  Landmark,
  PieChart,
  Plus,
  RefreshCw,
  Repeat,
  ShieldAlert,
  Tag,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { toast } from "sonner";
import type {
  Account,
  AccountType,
  Budget,
  Goal,
  ModuleEntry,
  Transaction,
  TransactionStatus,
  TransactionType,
  VerificationStatus,
} from "@/domain/entities/types";
import { calculateFinanceSummary } from "@/domain/rules/financeRules";
import { resolveAppLocale, tr } from "@/lib/i18n";
import { FinanceRepository, ModuleEntryRepository } from "@/lib/repositories";
import { useFinanceData, useModuleEntries, useUserProfile } from "@/hooks/usePersonalOS";
import {
  DEFAULT_TIMEZONE,
  formatDateDisplay,
  getDateKeyInTimezone,
  getMonthRange,
} from "@/lib/dates";
import {
  formatMoneyForInput,
  formatVnd,
  getCurrencySpec,
  parseMoneyInput,
  SUPPORTED_CURRENCIES,
} from "@/lib/currency";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DemoBadge,
  EmptyState,
  Input,
  Label,
  Modal,
  Select,
} from "@/components/ui/primitives";
import { CsvStatementImporterModal } from "@/components/finance/CsvStatementImporterModal";

const ACCOUNT_TYPE_LABELS: Record<AccountType, { vi: string; en: string }> = {
  BANK: { vi: "Ngân hàng", en: "Bank" },
  CASH: { vi: "Tiền mặt", en: "Cash" },
  E_WALLET: { vi: "Ví điện tử", en: "E-Wallet" },
  SAVINGS: { vi: "Tiết kiệm / Dự phòng", en: "Savings / Reserve" },
  INVESTMENT: { vi: "Đầu tư", en: "Investment" },
  CREDIT: { vi: "Thẻ tín dụng", en: "Credit Card" },
  OTHER: { vi: "Khác", en: "Other" },
};

const RECONCILE_BADGES = {
  RECONCILED: {
    vi: "Đã đối soát thủ công",
    en: "Manually Reconciled",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  },
  UNRECONCILED: {
    vi: "Chưa đối soát nguồn ngoài",
    en: "Unreconciled",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  },
  NEEDS_REVIEW: {
    vi: "Cần rà soát lệch số",
    en: "Needs Review",
    cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  },
};

type ActiveModal =
  | null
  | { kind: "tx"; editing?: Transaction }
  | { kind: "account" }
  | { kind: "reserved"; account: Account }
  | { kind: "category" }
  | { kind: "budget"; editing?: Budget }
  | { kind: "debt" }
  | { kind: "goal" }
  | { kind: "goalProgress"; goal: Goal }
  | { kind: "subscription"; editing?: ModuleEntry }
  | { kind: "csv" };

function FinanceContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const profile = useUserProfile();
  const { accounts, categories, transactions, budgets, debts, goals } =
    useFinanceData();
  const lifeEntries = useModuleEntries("LIFE");

  const locale = useMemo(() => resolveAppLocale(profile?.locale), [profile?.locale]);
  const t = (vi: string, en: string) => tr(locale, vi, en);
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const profileCurrency = (profile?.currency ?? "VND").toUpperCase();
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);
  const { monthStart, monthEnd } = useMemo(() => getMonthRange(new Date(), timezone), [timezone]);

  const [tab, setTab] = useState<
    "transactions" | "accounts" | "budgets" | "debts_goals" | "subscriptions"
  >("transactions");
  const [periodMode, setPeriodMode] = useState<"MONTH" | "ALL">("MONTH");
  const [selectedCurrencyOverride, setSelectedCurrencyOverride] = useState<string | null>(null);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [txTypeUI, setTxTypeUI] = useState<TransactionType>("EXPENSE");
  const [txAccountIdUI, setTxAccountIdUI] = useState<string>("");
  const [newAccCurrencyUI, setNewAccCurrencyUI] = useState<string>(profileCurrency);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.archived_at === null),
    [accounts],
  );

  const accountCurrencies = useMemo(
    () =>
      Array.from(
        new Set(activeAccounts.map((a) => (a.currency || "VND").toUpperCase())),
      ).sort(),
    [activeAccounts],
  );

  const currency = useMemo(() => {
    if (selectedCurrencyOverride && accountCurrencies.includes(selectedCurrencyOverride)) {
      return selectedCurrencyOverride;
    }
    if (accountCurrencies.includes(profileCurrency)) {
      return profileCurrency;
    }
    return accountCurrencies[0] ?? profileCurrency;
  }, [selectedCurrencyOverride, accountCurrencies, profileCurrency]);

  const summary = useMemo(
    () =>
      calculateFinanceSummary({
        accounts,
        transactions,
        budgets,
        categories,
        debts,
        periodStart: periodMode === "MONTH" ? monthStart : undefined,
        periodEnd: periodMode === "MONTH" ? monthEnd : undefined,
        currency,
      }),
    [accounts, transactions, budgets, categories, debts, periodMode, monthStart, monthEnd, currency],
  );

  const subscriptions = useMemo(
    () =>
      lifeEntries.filter((e) => {
        const typeStr = e.entry_type.toLowerCase();
        return typeStr.includes("đăng ký") || typeStr.includes("sub");
      }),
    [lifeEntries],
  );
  const activeSubscriptions = useMemo(
    () => subscriptions.filter((s) => s.status === "ACTIVE"),
    [subscriptions],
  );
  const detectSubCurrency = (unit: string | null) => {
    if (unit?.toUpperCase().includes("USD")) return "USD";
    if (unit?.toUpperCase().includes("EUR")) return "EUR";
    if (unit?.toUpperCase().includes("SGD")) return "SGD";
    if (unit?.toUpperCase().includes("VND")) return "VND";
    return currency;
  };
  const monthlySubTotalsByCurrency = useMemo(() => {
    const totals = new Map<string, number>();
    for (const s of activeSubscriptions) {
      const code = detectSubCurrency(s.metric_unit);
      const val = s.metric_value !== null ? Math.trunc(s.metric_value) : 0;
      totals.set(code, (totals.get(code) ?? 0) + val);
    }
    return Array.from(totals.entries());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubscriptions, currency]);

  const accountNameMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const accountCurrencyMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, (a.currency || "VND").toUpperCase()])),
    [accounts],
  );
  const categoryNameMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const scopedTransactions = useMemo(() => {
    if (!summary.hasMixedCurrencies) return transactions;
    return transactions.filter((tx) => {
      const srcCur = accountCurrencyMap.get(tx.account_id);
      return !srcCur || srcCur === currency;
    });
  }, [transactions, summary.hasMixedCurrencies, accountCurrencyMap, currency]);

  const cashFlowChartData = useMemo(
    () => [
      { name: t("Thu xác nhận", "Confirmed In"), value: summary.totalConfirmedIncome, fill: "#10b981" },
      { name: t("Chi xác nhận", "Confirmed Out"), value: summary.totalConfirmedExpenses, fill: "#ef4444" },
      { name: t("Thu dự kiến", "Expected In"), value: summary.totalExpectedIncome, fill: "#94a3b8" },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [summary, locale],
  );

  const actionParam = searchParams.get("action");
  const handledActionRef = useRef<string | null>(null);

  useEffect(() => {
    if (!actionParam || activeAccounts.length === 0) return;
    if (handledActionRef.current === actionParam) return;
    handledActionRef.current = actionParam;
    const defaultAccId =
      activeAccounts.find((a) => (a.currency || "VND").toUpperCase() === currency)?.id ??
      activeAccounts[0]?.id ??
      "";
    const timer = window.setTimeout(() => {
      if (actionParam === "tx") {
        setTxTypeUI("EXPENSE");
        setTxAccountIdUI(defaultAccId);
        setModal({ kind: "tx" });
        router.replace("/finance", { scroll: false });
      } else if (actionParam === "csv") {
        setModal({ kind: "csv" });
        router.replace("/finance", { scroll: false });
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [actionParam, activeAccounts, currency, router]);

  const openTxModal = (editing?: Transaction) => {
    setTxTypeUI(editing?.transaction_type ?? "EXPENSE");
    const defaultAccId =
      editing?.account_id ??
      activeAccounts.find((a) => (a.currency || "VND").toUpperCase() === currency)?.id ??
      activeAccounts[0]?.id ??
      "";
    setTxAccountIdUI(defaultAccId);
    setModal({ kind: "tx", editing });
  };

  const activeTxCurrency = accountCurrencyMap.get(txAccountIdUI) ?? currency;

  const handleTxSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const accountId = String(fd.get("account_id") ?? "");
    const txCurrency = accountCurrencyMap.get(accountId) ?? currency;
    const amount = parseMoneyInput(String(fd.get("amount") ?? ""), txCurrency);
    if (amount === null || amount <= 0) {
      toast.error(
        t(
          `Số tiền giao dịch phải lớn hơn 0 (${txCurrency}).`,
          `Transaction amount must be greater than 0 (${txCurrency}).`,
        ),
      );
      return;
    }
    const type = String(fd.get("transaction_type")) as TransactionType;
    const destId = type === "TRANSFER" ? String(fd.get("destination_account_id") ?? "") || null : null;
    if (type === "TRANSFER" && destId) {
      const destCur = accountCurrencyMap.get(destId);
      if (destCur && destCur !== txCurrency) {
        toast.error(
          t(
            `Không thể chuyển nội bộ khác đơn vị tiền tệ (${txCurrency} → ${destCur}).`,
            `Internal transfers require matching account currencies (${txCurrency} → ${destCur}).`,
          ),
        );
        return;
      }
    }
    const payload = {
      account_id: accountId,
      destination_account_id: destId,
      transaction_type: type,
      amount,
      category_id: type === "TRANSFER" ? null : String(fd.get("category_id") ?? "") || null,
      status: String(fd.get("status")) as TransactionStatus,
      verification_status: String(fd.get("verification_status")) as VerificationStatus,
      transaction_date: String(fd.get("transaction_date") ?? todayKey),
      description: String(fd.get("description") ?? ""),
      source_reference: String(fd.get("source_reference") ?? "").trim() || null,
      is_demo: false,
    };
    try {
      if (modal?.kind === "tx" && modal.editing) {
        await FinanceRepository.updateTransaction(modal.editing.id, payload);
        toast.success(t("Đã cập nhật giao dịch.", "Transaction updated."));
      } else {
        await FinanceRepository.createTransaction(payload);
        toast.success(t("Đã ghi nhận giao dịch mới.", "Transaction recorded."));
      }
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể lưu giao dịch.", "Could not save transaction."));
    }
  };

  const handleAccountSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const accCurrency = String(fd.get("currency") ?? currency).toUpperCase();
    const opening = parseMoneyInput(String(fd.get("opening_balance") ?? "0"), accCurrency);
    const reserved = parseMoneyInput(String(fd.get("reserved_amount") ?? "0"), accCurrency);
    if (opening === null || reserved === null || reserved < 0) {
      toast.error(
        t(
          `Số dư đầu kỳ và quỹ dự phòng không hợp lệ (${accCurrency}).`,
          `Opening balance or reserved amount is invalid (${accCurrency}).`,
        ),
      );
      return;
    }
    try {
      await FinanceRepository.createAccount({
        name: String(fd.get("name") ?? ""),
        account_type: String(fd.get("account_type")) as AccountType,
        opening_balance: opening,
        reserved_amount: reserved,
        currency: accCurrency,
        reconciliation_status: "UNRECONCILED",
        notes: String(fd.get("notes") ?? "").trim() || null,
        is_demo: false,
      });
      toast.success(t("Đã tạo tài khoản ghi nhận cục bộ.", "Local account created."));
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể tạo tài khoản.", "Could not create account."));
    }
  };

  const handleReservedSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (modal?.kind !== "reserved") return;
    const fd = new FormData(e.currentTarget);
    const accCur = (modal.account.currency || "VND").toUpperCase();
    const reserved = parseMoneyInput(String(fd.get("reserved_amount") ?? ""), accCur);
    if (reserved === null || reserved < 0) {
      toast.error(t(`Quỹ dự phòng không hợp lệ (${accCur}).`, `Invalid reserved amount (${accCur}).`));
      return;
    }
    try {
      await FinanceRepository.reconcileAccount(
        modal.account.id,
        modal.account.reconciliation_status,
        reserved,
      );
      toast.success(
        t(
          `Đã cập nhật quỹ dự phòng cho ${modal.account.name}.`,
          `Updated reserved funds for ${modal.account.name}.`,
        ),
      );
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể cập nhật quỹ dự phòng.", "Could not update reserve."));
    }
  };

  const handleCategorySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await FinanceRepository.createCategory({
        name: String(fd.get("name") ?? ""),
        kind: String(fd.get("kind")) as "INCOME" | "EXPENSE",
        color: String(fd.get("color") ?? "#6366f1"),
      });
      toast.success(t("Đã thêm danh mục mới.", "Category added."));
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể tạo danh mục.", "Could not create category."));
    }
  };

  const handleBudgetSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const allocated = parseMoneyInput(String(fd.get("allocated_amount") ?? ""), currency);
    if (allocated === null || allocated <= 0) {
      toast.error(t(`Hạn mức ngân sách phải lớn hơn 0 (${currency}).`, `Budget limit must be greater than 0 (${currency}).`));
      return;
    }
    try {
      if (modal?.kind === "budget" && modal.editing) {
        await FinanceRepository.updateBudget(modal.editing.id, {
          allocated_amount: allocated,
        });
        toast.success(t("Đã cập nhật hạn mức ngân sách.", "Budget limit updated."));
      } else {
        await FinanceRepository.createBudget({
          category_id: String(fd.get("category_id") ?? ""),
          period_start: String(fd.get("period_start") ?? monthStart),
          period_end: String(fd.get("period_end") ?? monthEnd),
          allocated_amount: allocated,
          status: "ACTIVE",
          is_demo: false,
        });
        toast.success(t("Đã tạo ngân sách mới.", "Budget created."));
      }
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể lưu ngân sách.", "Could not save budget."));
    }
  };

  const handleDebtSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const outstanding = parseMoneyInput(String(fd.get("outstanding_amount") ?? ""), currency);
    const rawInst = String(fd.get("installment_amount") ?? "").trim();
    const installment = rawInst ? parseMoneyInput(rawInst, currency) : null;
    if (outstanding === null || outstanding < 0 || (rawInst && (installment === null || installment < 0))) {
      toast.error(t(`Số tiền nợ / trả góp không hợp lệ (${currency}).`, `Invalid debt or installment amount (${currency}).`));
      return;
    }
    try {
      await FinanceRepository.createDebt({
        creditor: String(fd.get("creditor") ?? ""),
        outstanding_amount: outstanding,
        installment_amount: installment,
        due_date: String(fd.get("due_date") ?? "").trim() || null,
        status: "ACTIVE",
        verification_status: "USER_REPORTED",
        is_demo: false,
      });
      toast.success(t("Đã thêm nghĩa vụ nợ.", "Debt obligation added."));
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể thêm khoản nợ.", "Could not add debt."));
    }
  };

  const handleGoalSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const target = parseMoneyInput(String(fd.get("target_value") ?? ""), currency);
    const current = parseMoneyInput(String(fd.get("current_value") ?? "0"), currency);
    if (target === null || target <= 0 || current === null || current < 0) {
      toast.error(t(`Giá trị mục tiêu không hợp lệ (${currency}).`, `Invalid goal amount (${currency}).`));
      return;
    }
    try {
      await FinanceRepository.createGoal({
        module: "FINANCE",
        title: String(fd.get("title") ?? ""),
        target_value: target,
        current_value: current,
        unit: currency,
        target_date: String(fd.get("target_date") ?? "").trim() || null,
        status: "ACTIVE",
        is_demo: false,
      });
      toast.success(t("Đã tạo mục tiêu tài chính.", "Financial goal created."));
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể tạo mục tiêu.", "Could not create goal."));
    }
  };

  const handleGoalProgressSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (modal?.kind !== "goalProgress") return;
    const fd = new FormData(e.currentTarget);
    const goalCur = (modal.goal.unit || currency).toUpperCase();
    const nextVal = parseMoneyInput(String(fd.get("current_value") ?? ""), goalCur);
    if (nextVal === null || nextVal < 0) {
      toast.error(t(`Giá trị tiến độ không hợp lệ (${goalCur}).`, `Invalid progress value (${goalCur}).`));
      return;
    }
    try {
      await FinanceRepository.updateGoalProgress(modal.goal.id, nextVal);
      toast.success(t(`Đã cập nhật tiến độ "${modal.goal.title}".`, `Updated progress for "${modal.goal.title}".`));
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể cập nhật tiến độ.", "Could not update progress."));
    }
  };

  const handleSubscriptionSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const amount = parseMoneyInput(String(fd.get("amount") ?? ""), currency);
    if (amount === null || amount < 0) {
      toast.error(t(`Chi phí định kỳ không hợp lệ (${currency}).`, `Invalid recurring cost (${currency}).`));
      return;
    }
    const editing = modal?.kind === "subscription" ? modal.editing : undefined;
    const payload = {
      module: "LIFE" as const,
      entry_type: "Đăng ký định kỳ",
      title: String(fd.get("title") ?? ""),
      detail: String(fd.get("detail") ?? "").trim() || null,
      entry_date: String(fd.get("entry_date") ?? todayKey),
      metric_value: amount,
      metric_unit: `${currency}/mo`,
      status: String(fd.get("status") ?? "ACTIVE") as ModuleEntry["status"],
      is_demo: editing?.is_demo ?? false,
    };
    try {
      if (editing) {
        await ModuleEntryRepository.update(editing.id, payload);
        toast.success(t("Đã cập nhật gói đăng ký định kỳ.", "Subscription updated."));
      } else {
        await ModuleEntryRepository.create(payload);
        toast.success(t("Đã thêm gói đăng ký định kỳ mới.", "Subscription added."));
      }
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Không thể lưu đăng ký định kỳ.", "Could not save subscription."));
    }
  };

  const curSpec = getCurrencySpec(currency);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("Theo dõi Tài chính — Finance Tracker", "Finance Tracker")}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {t(
              `Tính toán số nguyên chuẩn xác theo từng đơn vị tiền tệ (${currency}, BR-009) • Tách bạch Thu dự kiến (BR-007), Chuyển nội bộ (BR-008) và Quỹ dự phòng.`,
              `Exact minor-unit integer accounting per currency (${currency}, BR-009) • Strictly separates Expected Income (BR-007), Internal Transfers (BR-008), and Reserved Funds.`,
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label={t("Kỳ tính toán tài chính", "Financial period")}
            value={periodMode}
            onChange={(e) => setPeriodMode(e.target.value as "MONTH" | "ALL")}
            className="w-40"
          >
            <option value="MONTH">{t("Tháng hiện tại", "Current Month")}</option>
            <option value="ALL">{t("Toàn bộ lịch sử", "All History")}</option>
          </Select>
          <Button variant="outline" onClick={() => setModal({ kind: "category" })}>
            <Tag className="h-4 w-4" />
            {t("Danh mục", "Categories")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setNewAccCurrencyUI(currency);
              setModal({ kind: "account" });
            }}
          >
            <Landmark className="h-4 w-4" />
            {t("Thêm tài khoản", "Add Account")}
          </Button>
          <Button
            variant="outline"
            onClick={() => setModal({ kind: "csv" })}
            disabled={activeAccounts.length === 0}
          >
            <FileSpreadsheet className="h-4 w-4 text-[#007AFF]" />
            {t("Nhập CSV sao kê", "Import CSV")}
          </Button>
          <Button onClick={() => openTxModal()} disabled={activeAccounts.length === 0}>
            <Plus className="h-4 w-4" />
            {t("Ghi giao dịch", "Record Tx")}
          </Button>
        </div>
      </div>

      {/* Multi-currency scope switcher (BL-003) */}
      {summary.hasMixedCurrencies && (
        <AlertBanner
          tone="info"
          title={t(
            `Đa tiền tệ được phát hiện (${summary.currenciesPresent.join(" • ")}) — Tách tổng an toàn`,
            `Multi-Currency Workspace (${summary.currenciesPresent.join(" • ")}) — Isolated Totals`,
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5 mt-1">
            <span>
              {t(
                "Các tài khoản khác loại tiền tệ không bao giờ bị cộng gộp thô. Chọn đơn vị tiền tệ để xem KPI, dòng tiền và giao dịch chuẩn xác:",
                "Accounts in different currencies are strictly isolated and never summed together. Pick a currency scope to view exact KPIs, cash flow, and ledgers:",
              )}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {summary.balancesByCurrency.map((bucket) => (
                <Button
                  key={bucket.currency}
                  size="sm"
                  variant={currency === bucket.currency ? "primary" : "outline"}
                  onClick={() => setSelectedCurrencyOverride(bucket.currency)}
                >
                  {bucket.currency} ({bucket.accountCount}):{" "}
                  {formatVnd(bucket.availableFunds, { currency: bucket.currency, locale: profile?.locale })}
                </Button>
              ))}
            </div>
          </div>
        </AlertBanner>
      )}

      <AlertBanner
        tone="warning"
        collapsibleKey="finance-br022"
        title={t("Ranh giới quản trị sổ tài chính (BR-022)", "Financial Ledger Governance (BR-022)")}
      >
        {locale === "en" ? (
          <>
            No automated bank, e-wallet, or crypto connections — zero credentials stored. This workspace tracks <strong>locally recorded balances</strong> separately from external manual reconciliation status.
          </>
        ) : (
          <>
            <strong>Finance OS</strong> trên Data Hub vẫn là sổ tài chính thẩm quyền gốc cho đến khi bạn phê duyệt di chuyển. Ứng dụng không kết nối tự động ngân hàng/MoMo/Binance và hiển thị <strong>số dư ghi nhận cục bộ</strong> riêng biệt với trạng thái đối soát ngoài.
          </>
        )}
      </AlertBanner>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{t("Tổng thu đã xác nhận (CONFIRMED)", `Confirmed Income (${currency})`)}</span>
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatVnd(summary.totalConfirmedIncome, { currency, locale: profile?.locale })}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              {t("Thu dự kiến (không cộng số dư):", "Expected income (excluded from balance):")}{" "}
              <strong className="whitespace-nowrap">{formatVnd(summary.totalExpectedIncome, { currency, locale: profile?.locale })}</strong>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{t("Tổng chi đã xác nhận (CONFIRMED)", `Confirmed Expenses (${currency})`)}</span>
              <TrendingDown className="h-4 w-4 text-red-500" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums text-red-600 dark:text-red-400">
              {formatVnd(summary.totalConfirmedExpenses, { currency, locale: profile?.locale })}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              {t("Dòng tiền ròng:", "Net cash flow:")}{" "}
              <strong
                className={`whitespace-nowrap ${
                  summary.netCashFlow >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {formatVnd(summary.netCashFlow, { currency, locale: profile?.locale, showSign: true })}
              </strong>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{t("Số dư khả dụng (Ghi nhận cục bộ)", `Available Funds (${currency})`)}</span>
              <Wallet className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatVnd(summary.totalAvailableFunds, {
                currency,
                locale: profile?.locale,
                fallback: t("Chưa có dữ liệu", "No data"),
              })}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              {t("Tổng ghi nhận:", "Recorded:")}{" "}
              <span className="whitespace-nowrap">{formatVnd(summary.totalRecordedBalance, { currency, locale: profile?.locale, fallback: "—" })}</span> •{" "}
              {t("Dự phòng:", "Reserved:")}{" "}
              <span className="whitespace-nowrap">{formatVnd(summary.totalReservedFunds, { currency, locale: profile?.locale, fallback: "—" })}</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{t("Nghĩa vụ nợ còn lại", "Remaining Debt Obligations")}</span>
              <ShieldAlert className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {summary.activeDebtCount > 0
                ? formatVnd(summary.upcomingDebtTotal, { currency, locale: profile?.locale })
                : t("Chưa có dữ liệu", "No data")}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {t(
                `${summary.activeDebtCount} khoản đang theo dõi • ${summary.unreconciledAccountsCount} TK chưa đối soát`,
                `${summary.activeDebtCount} active • ${summary.unreconciledAccountsCount} unreconciled acct(s)`,
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* macOS Tahoe Segmented Control Tabs */}
      <div className="tahoe-segmented inline-flex flex-wrap gap-1 rounded-2xl sm:rounded-full p-1">
        {[
          {
            id: "transactions",
            label: t(`Giao dịch (${scopedTransactions.length})`, `Transactions (${scopedTransactions.length})`),
            icon: ArrowLeftRight,
          },
          {
            id: "accounts",
            label: t(`Tài khoản & Đối soát (${activeAccounts.length})`, `Accounts & Recon (${activeAccounts.length})`),
            icon: Landmark,
          },
          {
            id: "budgets",
            label: t(`Ngân sách (${summary.budgetUtilizations.length})`, `Budgets (${summary.budgetUtilizations.length})`),
            icon: PieChart,
          },
          {
            id: "debts_goals",
            label: t(
              `Nợ (${debts.length}) & Mục tiêu (${goals.length})`,
              `Debts (${debts.length}) & Goals (${goals.length})`,
            ),
            icon: Target,
          },
          {
            id: "subscriptions",
            label: t(`Đăng ký định kỳ (${subscriptions.length})`, `Subscriptions (${subscriptions.length})`),
            icon: Repeat,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                active
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TRANSACTIONS */}
      {tab === "transactions" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>
                {t("Sổ giao dịch tài chính", `Transaction Ledger (${currency})`)}
              </CardTitle>
              <CardDescription>
                {t(
                  "Chuyển khoản nội bộ (TRANSFER) không làm tăng tổng thu/chi. Thu dự kiến (EXPECTED) không cộng vào số dư.",
                  "Internal transfers (TRANSFER) do not inflate income or expenses. Expected transactions (EXPECTED) are excluded from balances.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {scopedTransactions.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={<ArrowLeftRight className="h-5 w-5" />}
                    title={t("Chưa có giao dịch nào", "No transactions yet")}
                    description={
                      activeAccounts.length === 0
                        ? t(
                            "Hãy tạo ít nhất một tài khoản trước khi ghi giao dịch.",
                            "Create at least one account before recording transactions.",
                          )
                        : t(
                            "Nhấn 'Ghi giao dịch' để theo dõi thu nhập, chi tiêu hoặc chuyển khoản nội bộ.",
                            "Click 'Record Tx' to track income, expenses, or internal transfers.",
                          )
                    }
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-900/[0.07] bg-slate-900/[0.025] text-slate-600 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-400">
                        <th className="px-2.5 py-2.5 whitespace-nowrap">{t("Ngày", "Date")}</th>
                        <th className="px-2.5 py-2.5">{t("Mô tả & Tài khoản", "Description & Account")}</th>
                        <th className="px-2.5 py-2.5 whitespace-nowrap">{t("Loại / Trạng thái", "Type / Status")}</th>
                        <th className="px-2.5 py-2.5 text-right whitespace-nowrap">{t(`Số tiền (${currency})`, `Amount (${currency})`)}</th>
                        <th className="px-2.5 py-2.5 text-right whitespace-nowrap">{t("Thao tác", "Actions")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {scopedTransactions.map((tx) => {
                        const srcName = accountNameMap.get(tx.account_id) ?? t("TK đã lưu trữ", "Archived acct");
                        const txCur = accountCurrencyMap.get(tx.account_id) ?? currency;
                        const dstName = tx.destination_account_id
                          ? accountNameMap.get(tx.destination_account_id)
                          : null;
                        const catName = tx.category_id ? categoryNameMap.get(tx.category_id) : null;
                        return (
                          <tr key={tx.id} className="hover:bg-white/60 dark:hover:bg-white/[0.04] transition-colors">
                            <td className="px-2.5 py-2.5 whitespace-nowrap tabular-nums text-slate-500">
                              {formatDateDisplay(tx.transaction_date, { timezone, dateFormat, locale: profile?.locale })}
                            </td>
                            <td className="px-2.5 py-2.5 max-w-[250px]">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                                  {tx.description}
                                </span>
                                {tx.is_demo && <DemoBadge />}
                              </div>
                              <p className="text-[11px] text-slate-500 truncate">
                                {srcName}
                                {dstName ? ` → ${dstName}` : ""}
                                {catName ? ` • ${catName}` : ""}
                              </p>
                            </td>
                            <td className="px-2.5 py-2.5 whitespace-nowrap">
                              <div className="flex flex-col items-start gap-1">
                                <Badge
                                  className={
                                    tx.transaction_type === "INCOME"
                                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                                      : tx.transaction_type === "EXPENSE"
                                        ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
                                        : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                                  }
                                >
                                  {tx.transaction_type === "INCOME"
                                    ? t("Thu nhập", "Income")
                                    : tx.transaction_type === "EXPENSE"
                                      ? t("Chi tiêu", "Expense")
                                      : t("Chuyển nội bộ", "Transfer")}
                                </Badge>
                                <Badge
                                  className={
                                    tx.status === "CONFIRMED"
                                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900 text-[10px]"
                                      : tx.status === "EXPECTED"
                                        ? "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900 text-[10px]"
                                        : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-[10px]"
                                  }
                                >
                                  {tx.status}
                                </Badge>
                              </div>
                            </td>
                            <td
                              className={`px-2.5 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                                tx.status === "CANCELLED"
                                  ? "line-through text-slate-400"
                                  : tx.transaction_type === "INCOME"
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : tx.transaction_type === "EXPENSE"
                                      ? "text-red-600 dark:text-red-400"
                                      : "text-blue-600 dark:text-blue-400"
                              }`}
                            >
                              {tx.transaction_type === "INCOME" ? "+" : tx.transaction_type === "EXPENSE" ? "-" : ""}
                              {formatVnd(tx.amount, { currency: txCur, locale: profile?.locale })}
                            </td>
                            <td className="px-2.5 py-2.5 text-right whitespace-nowrap space-x-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7"
                                onClick={() => openTxModal(tx)}
                                aria-label={t("Sửa giao dịch", "Edit transaction")}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              {tx.status === "EXPECTED" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={async () => {
                                    await FinanceRepository.updateTransactionStatus(tx.id, "CONFIRMED");
                                    toast.success(t("Đã xác nhận giao dịch (CONFIRMED).", "Transaction confirmed."));
                                  }}
                                >
                                  {t("Xác nhận", "Confirm")}
                                </Button>
                              )}
                              {tx.status !== "CANCELLED" && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-red-600"
                                  onClick={async () => {
                                    const prevStatus = tx.status;
                                    await FinanceRepository.updateTransactionStatus(tx.id, "CANCELLED");
                                    toast.success(t("Đã hủy giao dịch.", "Transaction cancelled."), {
                                      action: {
                                        label: t("Hoàn tác", "Undo"),
                                        onClick: () => {
                                          void FinanceRepository.updateTransactionStatus(tx.id, prevStatus).then(() =>
                                            toast.success(t("Đã hoàn tác giao dịch.", "Restored transaction.")),
                                          );
                                        },
                                      },
                                    });
                                  }}
                                >
                                  {t("Hủy", "Cancel")}
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{t("Biểu đồ dòng tiền", `Cash Flow Chart (${currency})`)}</CardTitle>
              <CardDescription>
                {t("Thu xác nhận, Chi xác nhận và Thu dự kiến.", "Confirmed income, confirmed expenses, and expected income.")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cashFlowChartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      tickFormatter={(v) =>
                        curSpec.decimals === 0
                          ? `${Math.round(Number(v) / 1000000)}${locale === "en" ? "M" : "tr"}`
                          : `${curSpec.symbol}${Math.round(Number(v) / 100)}`
                      }
                    />
                    <Tooltip
                      formatter={(value) => [
                        formatVnd(Number(value), { currency, locale: profile?.locale }),
                        t("Số tiền", "Amount"),
                      ]}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {cashFlowChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: ACCOUNTS */}
      {tab === "accounts" && (
        <div className="space-y-4">
          {summary.allAccountBalances.length === 0 ? (
            <EmptyState
              icon={<Landmark className="h-5 w-5" />}
              title={t("Chưa có tài khoản nào", "No accounts yet")}
              description={t(
                "Thêm tài khoản ngân hàng, tiền mặt hoặc quỹ tiết kiệm để bắt đầu ghi nhận cục bộ.",
                "Add a bank, cash, or savings account to start local-first tracking.",
              )}
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setNewAccCurrencyUI(currency);
                    setModal({ kind: "account" });
                  }}
                >
                  <Plus className="h-4 w-4" />
                  {t("Thêm tài khoản đầu tiên", "Add First Account")}
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {summary.allAccountBalances.map((item) => {
                const recMeta = RECONCILE_BADGES[item.account.reconciliation_status];
                const accCur = (item.account.currency || "VND").toUpperCase();
                return (
                  <Card key={item.account.id}>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <CardTitle className="text-sm">{item.account.name}</CardTitle>
                            <Badge className="bg-slate-900/[0.06] text-slate-700 dark:bg-white/[0.1] dark:text-slate-200 text-[10px]">
                              {accCur}
                            </Badge>
                            {item.account.is_demo && <DemoBadge />}
                          </div>
                          <CardDescription>
                            {t(ACCOUNT_TYPE_LABELS[item.account.account_type].vi, ACCOUNT_TYPE_LABELS[item.account.account_type].en)}
                          </CardDescription>
                        </div>
                        <Badge className={recMeta.cls}>{t(recMeta.vi, recMeta.en)}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="rounded-2xl border border-slate-900/[0.06] bg-white/55 p-3 dark:border-white/[0.08] dark:bg-white/[0.04] space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">{t("Số dư ghi nhận cục bộ:", "Recorded balance:")}</span>
                          <span className="font-bold tabular-nums">
                            {formatVnd(item.recordedBalance, { currency: accCur, locale: profile?.locale })}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">{t("Quỹ dự phòng (tách riêng):", "Reserved funds:")}</span>
                          <span className="tabular-nums text-amber-700 dark:text-amber-300">
                            {formatVnd(item.reservedAmount, { currency: accCur, locale: profile?.locale })}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-slate-200 pt-1 dark:border-slate-800">
                          <span className="font-medium">{t("Số dư khả dụng:", "Available balance:")}</span>
                          <span className="font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                            {formatVnd(item.availableBalance, { currency: accCur, locale: profile?.locale })}
                          </span>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-500">
                        {t(
                          `${item.confirmedTxCount} GD xác nhận • ${item.expectedTxCount} GD dự kiến`,
                          `${item.confirmedTxCount} confirmed • ${item.expectedTxCount} expected`,
                        )}
                        {item.account.reconciled_at
                          ? ` • ${t("Đối soát:", "Reconciled:")} ${formatDateDisplay(item.account.reconciled_at, { timezone, dateFormat, locale: profile?.locale })}`
                          : ` • ${t("Chưa đối soát", "Unreconciled")}`}
                      </p>

                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await FinanceRepository.reconcileAccount(item.account.id, "RECONCILED");
                            toast.success(t(`Đã đối soát thủ công: ${item.account.name}`, `Reconciled: ${item.account.name}`));
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          {t("Đối soát", "Reconcile")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setModal({ kind: "reserved", account: item.account })}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          {t("Dự phòng", "Reserve")}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            await FinanceRepository.reconcileAccount(item.account.id, "NEEDS_REVIEW");
                            toast.info(t("Đã gắn cờ rà soát lệch số.", "Flagged for discrepancy review."));
                          }}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          {t("Lệch số", "Flag")}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-slate-500"
                          onClick={async () => {
                            await FinanceRepository.archiveAccount(item.account.id);
                            toast.success(t(`Đã lưu trữ tài khoản ${item.account.name}.`, `Archived account ${item.account.name}.`));
                          }}
                        >
                          <Archive className="h-3.5 w-3.5" />
                          {t("Lưu trữ", "Archive")}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BUDGETS */}
      {tab === "budgets" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setModal({ kind: "budget" })}>
              <Plus className="h-4 w-4" />
              {t("Thêm ngân sách danh mục", "Add Category Budget")}
            </Button>
          </div>
          {summary.budgetUtilizations.length === 0 ? (
            <EmptyState
              icon={<PieChart className="h-5 w-5" />}
              title={t("Chưa thiết lập ngân sách", "No budgets set")}
              description={t(
                "Thiết lập hạn mức chi tiêu cho từng danh mục để theo dõi tỷ lệ sử dụng.",
                "Set spending limits per category to monitor budget utilization.",
              )}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {summary.budgetUtilizations.map((b) => (
                <Card key={b.budget.id} className={b.isOverBudget ? "border-red-300 dark:border-red-900" : ""}>
                  <CardContent className="pt-4 pb-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: b.categoryColor }} />
                        <span className="text-sm font-semibold">{b.categoryName}</span>
                        {b.budget.is_demo && <DemoBadge />}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          className={
                            b.isOverBudget
                              ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200 tabular-nums"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 tabular-nums"
                          }
                        >
                          {b.utilizationPercent}%
                        </Badge>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => setModal({ kind: "budget", editing: b.budget })}
                          aria-label={t("Sửa hạn mức ngân sách", "Edit budget limit")}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={async () => {
                            await FinanceRepository.updateBudget(b.budget.id, { status: "ARCHIVED" });
                            toast.success(t("Đã lưu trữ ngân sách.", "Budget archived."));
                          }}
                          aria-label={t("Lưu trữ ngân sách", "Archive budget")}
                        >
                          <Archive className="h-3.5 w-3.5 text-slate-500" />
                        </Button>
                      </div>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          b.isOverBudget
                            ? "bg-red-500"
                            : b.utilizationPercent >= (profile?.preferences.default_budget_warning_percent ?? 80)
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                        }`}
                        style={{ width: `${Math.min(100, b.utilizationPercent)}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap justify-between gap-2 text-xs tabular-nums">
                      <span>{t("Đã chi:", "Spent:")} <strong>{formatVnd(b.spentAmount, { currency, locale: profile?.locale })}</strong></span>
                      <span>{t("Hạn mức:", "Allocated:")} <strong>{formatVnd(b.allocatedAmount, { currency, locale: profile?.locale })}</strong></span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>
                        {formatDateDisplay(b.budget.period_start, { timezone, dateFormat, locale: profile?.locale })} →{" "}
                        {formatDateDisplay(b.budget.period_end, { timezone, dateFormat, locale: profile?.locale })}
                      </span>
                      <span className="tabular-nums">
                        {t("Còn lại:", "Remaining:")} {formatVnd(b.remainingAmount, { currency, locale: profile?.locale })}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DEBTS & GOALS */}
      {tab === "debts_goals" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{t("Nghĩa vụ nợ & Trả góp", "Debt & Installments")}</CardTitle>
                <CardDescription>
                  {t("Theo dõi dư nợ và hạn thanh toán định kỳ.", "Track outstanding balances and payment due dates.")}
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => setModal({ kind: "debt" })}>
                <Plus className="h-3.5 w-3.5" />
                {t("Thêm khoản nợ", "Add Debt")}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {debts.length === 0 ? (
                <EmptyState
                  title={t("Chưa có nghĩa vụ nợ nào", "No debt obligations")}
                  description={t("Ghi nhận các khoản trả góp để theo dõi hạn.", "Record installments or debts to track upcoming payments.")}
                />
              ) : (
                debts.map((debt) => (
                  <div key={debt.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold">{debt.creditor}</span>
                        {debt.is_demo && <DemoBadge />}
                      </div>
                      <Badge
                        className={
                          debt.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                            : debt.status === "OVERDUE"
                              ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                        }
                      >
                        {debt.status}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap justify-between text-xs tabular-nums">
                      <span>{t("Dư nợ:", "Outstanding:")} <strong>{formatVnd(debt.outstanding_amount, { currency, locale: profile?.locale })}</strong></span>
                      <span>
                        {t("Trả góp:", "Installment:")}{" "}
                        {debt.installment_amount !== null
                          ? formatVnd(debt.installment_amount, { currency, locale: profile?.locale })
                          : t("Chưa đặt", "Unset")}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>{t("Hạn:", "Due:")} {formatDateDisplay(debt.due_date, { timezone, dateFormat, locale: profile?.locale })}</span>
                      {debt.status !== "PAID" && (
                        <div className="flex gap-1.5">
                          {debt.installment_amount && debt.outstanding_amount > debt.installment_amount && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                await FinanceRepository.updateDebtStatus(
                                  debt.id,
                                  "ACTIVE",
                                  debt.outstanding_amount - debt.installment_amount!,
                                );
                                toast.success(t("Đã trừ 1 kỳ trả góp vào dư nợ.", "Deducted 1 installment from balance."));
                              }}
                            >
                              {t("Trả 1 kỳ", "Pay 1 Term")}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              await FinanceRepository.updateDebtStatus(debt.id, "PAID", 0);
                              toast.success(t(`Đã tất toán: ${debt.creditor}`, `Marked paid off: ${debt.creditor}`));
                            }}
                          >
                            {t("Tất toán", "Mark Paid")}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{t("Mục tiêu tài chính", "Financial Goals")}</CardTitle>
                <CardDescription>
                  {t("Quỹ khẩn cấp, tích lũy nhà ở và các mục tiêu tích sản.", "Emergency fund, runway targets, and savings milestones.")}
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => setModal({ kind: "goal" })}>
                <Plus className="h-3.5 w-3.5" />
                {t("Thêm mục tiêu", "Add Goal")}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {goals.length === 0 ? (
                <EmptyState
                  title={t("Chưa có mục tiêu tài chính", "No financial goals yet")}
                  description={t("Đặt mục tiêu quỹ khẩn cấp hoặc tích lũy dài hạn.", "Set an emergency fund or long-term savings goal.")}
                />
              ) : (
                goals.map((goal) => {
                  const pct =
                    goal.target_value > 0
                      ? Math.min(100, Math.round((goal.current_value / goal.target_value) * 100))
                      : 0;
                  return (
                    <div key={goal.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold">{goal.title}</span>
                          {goal.is_demo && <DemoBadge />}
                        </div>
                        <div className="flex items-center gap-1">
                          <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 tabular-nums">
                            {pct}%
                          </Badge>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => setModal({ kind: "goalProgress", goal })}
                            aria-label={t("Cập nhật tiến độ mục tiêu", "Update goal progress")}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={async () => {
                              await FinanceRepository.deleteGoal(goal.id);
                              toast.success(t("Đã xóa mục tiêu.", "Goal deleted."));
                            }}
                            aria-label={t("Xóa mục tiêu", "Delete goal")}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-500" />
                          </Button>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div className="h-full rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between text-xs tabular-nums">
                        <span>{t("Hiện đạt:", "Current:")} <strong>{formatVnd(goal.current_value, { currency: goal.unit, locale: profile?.locale })}</strong></span>
                        <span>{t("Mục tiêu:", "Target:")} <strong>{formatVnd(goal.target_value, { currency: goal.unit, locale: profile?.locale })}</strong></span>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 5: RECURRING SUBSCRIPTIONS (Consolidated from Life OS) */}
      {tab === "subscriptions" && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>{t("Chi phí đăng ký định kỳ (Recurring Subscriptions)", "Recurring Subscriptions")}</CardTitle>
              <CardDescription>
                {t(
                  "Quản lý tập trung gói SaaS, Canva, AI tools & dịch vụ định kỳ hàng tháng • Đang hoạt động:",
                  "Centralize SaaS, AI tools & recurring bills • Active:",
                )}{" "}
                <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                  {activeSubscriptions.length} {t("gói", "active")}
                  {monthlySubTotalsByCurrency.length > 0 && (
                    <>
                      {" "}
                      (
                      {monthlySubTotalsByCurrency
                        .map(
                          ([code, amt]) =>
                            `${formatVnd(amt, { currency: code, locale: profile?.locale })}/${t("tháng", "mo")}`,
                        )
                        .join(" + ")}
                      )
                    </>
                  )}
                </strong>
              </CardDescription>
            </div>
            <Button size="sm" onClick={() => setModal({ kind: "subscription" })}>
              <Plus className="h-3.5 w-3.5" />
              {t("Thêm đăng ký định kỳ", "Add Subscription")}
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {subscriptions.length === 0 ? (
              <EmptyState
                icon={<Repeat className="h-5 w-5" />}
                title={t("Chưa có gói đăng ký định kỳ", "No recurring subscriptions yet")}
                description={t(
                  "Ghi lại các dịch vụ trả phí hàng tháng (Canva, ChatGPT, Hosting, Gym...) để kiểm soát chi phí cố định và tránh quên hủy gia hạn.",
                  "Log monthly SaaS and recurring bills (Canva, ChatGPT, Hosting, Gym...) to control burn and prevent unwanted renewals.",
                )}
              />
            ) : (
              subscriptions.map((sub) => {
                const subCurrency = detectSubCurrency(sub.metric_unit);
                const isActive = sub.status === "ACTIVE";
                return (
                  <div
                    key={sub.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {sub.title}
                        </span>
                        <Badge
                          className={
                            isActive
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                              : sub.status === "PAUSED"
                                ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                                : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }
                        >
                          {sub.status}
                        </Badge>
                        {sub.is_demo && <DemoBadge />}
                      </div>
                      {sub.detail && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {sub.detail}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {t("Ngày rà soát / gia hạn:", "Renewal / review date:")}{" "}
                        {formatDateDisplay(sub.entry_date, { timezone, dateFormat, locale: profile?.locale })}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatVnd(sub.metric_value, { currency: subCurrency, locale: profile?.locale })}/{t("tháng", "mo")}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const nextStatus = isActive ? "CANCELLED" : "ACTIVE";
                          await ModuleEntryRepository.updateStatus(sub.id, nextStatus);
                          toast.success(
                            nextStatus === "CANCELLED"
                              ? t(`Đã đánh dấu hủy "${sub.title}".`, `Marked "${sub.title}" cancelled.`)
                              : t(`Đã kích hoạt lại "${sub.title}".`, `Reactivated "${sub.title}".`),
                          );
                        }}
                      >
                        {isActive ? t("Đánh dấu hủy", "Mark Cancelled") : t("Kích hoạt lại", "Reactivate")}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7.5 w-7.5"
                        onClick={() => setModal({ kind: "subscription", editing: sub })}
                        aria-label={t("Sửa gói đăng ký", "Edit subscription")}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7.5 w-7.5"
                        onClick={async () => {
                          await ModuleEntryRepository.remove(sub.id);
                          toast.success(t("Đã xóa gói đăng ký định kỳ.", "Subscription deleted."));
                        }}
                        aria-label={t("Xóa gói đăng ký", "Delete subscription")}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      {/* MODALS (Native FormData — zero redundant useState hooks) */}
      <Modal
        open={modal?.kind === "tx"}
        onClose={() => setModal(null)}
        title={
          modal?.kind === "tx" && modal.editing
            ? t("Chỉnh sửa giao dịch", "Edit Transaction")
            : t("Ghi nhận giao dịch mới", "Record New Transaction")
        }
        description={t(
          "Số tiền lưu theo đơn vị nguyên chính xác (BR-009). EXPECTED không cộng vào số dư thực.",
          "Stored as exact minor-unit integers (BR-009). EXPECTED does not affect confirmed balances.",
        )}
      >
        {modal?.kind === "tx" && (
          <form onSubmit={handleTxSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tx-type">{t("Loại giao dịch", "Transaction Type")}</Label>
                <Select
                  id="tx-type"
                  name="transaction_type"
                  value={txTypeUI}
                  onChange={(e) => setTxTypeUI(e.target.value as TransactionType)}
                >
                  <option value="EXPENSE">{t("Chi tiêu (EXPENSE)", "Expense (EXPENSE)")}</option>
                  <option value="INCOME">{t("Thu nhập (INCOME)", "Income (INCOME)")}</option>
                  <option value="TRANSFER">{t("Chuyển khoản nội bộ (TRANSFER)", "Internal Transfer (TRANSFER)")}</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="tx-status">{t("Trạng thái", "Status")}</Label>
                <Select id="tx-status" name="status" defaultValue={modal.editing?.status ?? "CONFIRMED"}>
                  <option value="CONFIRMED">{t("Đã xác nhận (CONFIRMED)", "Confirmed (CONFIRMED)")}</option>
                  <option value="EXPECTED">{t("Dự kiến (EXPECTED)", "Expected (EXPECTED)")}</option>
                  <option value="CANCELLED">{t("Đã hủy (CANCELLED)", "Cancelled (CANCELLED)")}</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tx-account">
                  {txTypeUI === "TRANSFER"
                    ? t("Tài khoản nguồn *", "Source Account *")
                    : t("Tài khoản *", "Account *")}
                </Label>
                <Select
                  id="tx-account"
                  name="account_id"
                  value={txAccountIdUI}
                  onChange={(e) => setTxAccountIdUI(e.target.value)}
                  required
                >
                  <option value="">{t("Chọn tài khoản...", "Select account...")}</option>
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({(a.currency || "VND").toUpperCase()})
                    </option>
                  ))}
                  {modal.editing &&
                    !activeAccounts.some((a) => a.id === modal.editing!.account_id) && (
                      <option value={modal.editing.account_id}>
                        {accountNameMap.get(modal.editing.account_id) ?? t("Tài khoản", "Account")} ({t("Đã lưu trữ", "Archived")})
                      </option>
                    )}
                </Select>
              </div>

              {txTypeUI === "TRANSFER" ? (
                <div>
                  <Label htmlFor="tx-dest">{t("Tài khoản đích *", "Destination Account *")}</Label>
                  <Select
                    id="tx-dest"
                    name="destination_account_id"
                    defaultValue={modal.editing?.destination_account_id ?? ""}
                    required
                  >
                    <option value="">{t("Chọn tài khoản đích...", "Select destination...")}</option>
                    {activeAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({(a.currency || "VND").toUpperCase()})
                      </option>
                    ))}
                    {modal.editing?.destination_account_id &&
                      !activeAccounts.some((a) => a.id === modal.editing!.destination_account_id) && (
                        <option value={modal.editing.destination_account_id}>
                          {accountNameMap.get(modal.editing.destination_account_id) ?? t("Tài khoản", "Account")} ({t("Đã lưu trữ", "Archived")})
                        </option>
                      )}
                  </Select>
                </div>
              ) : (
                <div>
                  <Label htmlFor="tx-category">{t("Danh mục", "Category")}</Label>
                  <Select id="tx-category" name="category_id" defaultValue={modal.editing?.category_id ?? ""}>
                    <option value="">{t("Chọn danh mục...", "Select category...")}</option>
                    {categories
                      .filter((c) => c.kind === txTypeUI)
                      .map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                  </Select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tx-amount">{t("Số tiền", "Amount")} ({activeTxCurrency}) *</Label>
                <Input
                  id="tx-amount"
                  name="amount"
                  defaultValue={modal.editing ? formatMoneyForInput(modal.editing.amount, activeTxCurrency) : ""}
                  placeholder={activeTxCurrency === "VND" ? t("VD: 500000", "e.g. 500000") : "e.g. 19.99"}
                  required
                />
              </div>
              <div>
                <Label htmlFor="tx-date">{t("Ngày giao dịch *", "Transaction Date *")}</Label>
                <Input id="tx-date" name="transaction_date" type="date" defaultValue={modal.editing?.transaction_date ?? todayKey} required />
              </div>
            </div>

            <div>
              <Label htmlFor="tx-desc">{t("Mô tả *", "Description *")}</Label>
              <Input
                id="tx-desc"
                name="description"
                defaultValue={modal.editing?.description ?? ""}
                placeholder={t("VD: Tiền ăn, Lương tháng...", "e.g. SaaS invoice, Monthly retainer...")}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tx-verif">{t("Mức xác minh", "Verification")}</Label>
                <Select id="tx-verif" name="verification_status" defaultValue={modal.editing?.verification_status ?? "USER_REPORTED"}>
                  <option value="USER_REPORTED">USER_REPORTED</option>
                  <option value="VERIFIED">VERIFIED</option>
                  <option value="UNVERIFIED">UNVERIFIED</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="tx-ref">{t("Tham chiếu nguồn", "Source Reference")}</Label>
                <Input id="tx-ref" name="source_reference" defaultValue={modal.editing?.source_reference ?? ""} />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModal(null)}>{t("Hủy", "Cancel")}</Button>
              <Button type="submit">
                {modal.editing ? t("Lưu thay đổi", "Save Changes") : t("Lưu giao dịch", "Save Transaction")}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={modal?.kind === "account"}
        onClose={() => setModal(null)}
        title={t("Thêm tài khoản tài chính cục bộ", "Add Local Financial Account")}
      >
        <form onSubmit={handleAccountSubmit} className="space-y-3">
          <div>
            <Label htmlFor="acc-name">{t("Tên tài khoản *", "Account Name *")}</Label>
            <Input
              id="acc-name"
              name="name"
              placeholder={t("VD: Vietcombank chi tiêu...", "e.g. Mercury Business Checking...")}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="acc-type">{t("Loại tài khoản", "Account Type")}</Label>
              <Select id="acc-type" name="account_type" defaultValue="BANK">
                {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((k) => (
                  <option key={k} value={k}>
                    {t(ACCOUNT_TYPE_LABELS[k].vi, ACCOUNT_TYPE_LABELS[k].en)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="acc-currency">{t("Đơn vị tiền tệ", "Currency")}</Label>
              <Select
                id="acc-currency"
                name="currency"
                value={newAccCurrencyUI}
                onChange={(e) => setNewAccCurrencyUI(e.target.value)}
              >
                {Object.values(SUPPORTED_CURRENCIES).map((spec) => (
                  <option key={spec.code} value={spec.code}>
                    {locale === "en" ? spec.nameEn : spec.nameVi}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="acc-opening">{t("Số dư đầu kỳ", "Opening Balance")} ({newAccCurrencyUI})</Label>
              <Input id="acc-opening" name="opening_balance" defaultValue="0" required />
            </div>
            <div>
              <Label htmlFor="acc-reserved">{t("Quỹ dự phòng", "Reserved Funds")} ({newAccCurrencyUI})</Label>
              <Input id="acc-reserved" name="reserved_amount" defaultValue="0" />
            </div>
          </div>
          <div>
            <Label htmlFor="acc-notes">{t("Ghi chú", "Notes")}</Label>
            <Input id="acc-notes" name="notes" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModal(null)}>{t("Hủy", "Cancel")}</Button>
            <Button type="submit">{t("Lưu tài khoản", "Save Account")}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modal?.kind === "reserved"}
        onClose={() => setModal(null)}
        title={modal?.kind === "reserved" ? `${t("Quỹ dự phòng", "Reserved Funds")} — ${modal.account.name}` : ""}
      >
        {modal?.kind === "reserved" && (
          <form onSubmit={handleReservedSubmit} className="space-y-3">
            <div>
              <Label htmlFor="res-amt">
                {t("Số tiền dự phòng tách riêng", "Reserved Amount")} ({(modal.account.currency || "VND").toUpperCase()})
              </Label>
              <Input
                id="res-amt"
                name="reserved_amount"
                defaultValue={formatMoneyForInput(
                  modal.account.reserved_amount,
                  (modal.account.currency || "VND").toUpperCase(),
                )}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModal(null)}>{t("Hủy", "Cancel")}</Button>
              <Button type="submit">{t("Cập nhật", "Update")}</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={modal?.kind === "category"}
        onClose={() => setModal(null)}
        title={t("Thêm danh mục thu/chi tuỳ chỉnh", "Add Custom Category")}
      >
        <form onSubmit={handleCategorySubmit} className="space-y-3">
          <div>
            <Label htmlFor="cat-name">{t("Tên danh mục *", "Category Name *")}</Label>
            <Input
              id="cat-name"
              name="name"
              placeholder={t("VD: Đầu tư sách, Quà tặng...", "e.g. Cloud Infra, Books...")}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cat-kind">{t("Loại", "Type")}</Label>
              <Select id="cat-kind" name="kind" defaultValue="EXPENSE">
                <option value="EXPENSE">{t("Chi tiêu (EXPENSE)", "Expense (EXPENSE)")}</option>
                <option value="INCOME">{t("Thu nhập (INCOME)", "Income (INCOME)")}</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="cat-color">{t("Màu hiển thị", "Color")}</Label>
              <Input id="cat-color" name="color" type="color" defaultValue="#6366f1" className="h-9 p-1" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModal(null)}>{t("Hủy", "Cancel")}</Button>
            <Button type="submit">{t("Thêm danh mục", "Add Category")}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modal?.kind === "budget"}
        onClose={() => setModal(null)}
        title={
          modal?.kind === "budget" && modal.editing
            ? t("Cập nhật hạn mức ngân sách", "Update Budget Limit")
            : t("Thiết lập ngân sách danh mục", "Create Category Budget")
        }
      >
        {modal?.kind === "budget" && (
          <form onSubmit={handleBudgetSubmit} className="space-y-3">
            {!modal.editing && (
              <div>
                <Label>{t("Danh mục chi tiêu *", "Expense Category *")}</Label>
                <Select name="category_id" required>
                  <option value="">{t("Chọn danh mục...", "Select category...")}</option>
                  {categories.filter((c) => c.kind === "EXPENSE").map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
              </div>
            )}
            <div>
              <Label>{t("Hạn mức phân bổ", "Allocated Limit")} ({currency}) *</Label>
              <Input
                name="allocated_amount"
                defaultValue={modal.editing ? formatMoneyForInput(modal.editing.allocated_amount, currency) : ""}
                placeholder={currency === "VND" ? t("VD: 4000000", "e.g. 4000000") : "e.g. 500.00"}
                required
              />
            </div>
            {!modal.editing && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>{t("Từ ngày", "Start Date")}</Label>
                  <Input name="period_start" type="date" defaultValue={monthStart} required />
                </div>
                <div>
                  <Label>{t("Đến ngày", "End Date")}</Label>
                  <Input name="period_end" type="date" defaultValue={monthEnd} required />
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModal(null)}>{t("Hủy", "Cancel")}</Button>
              <Button type="submit">{t("Lưu ngân sách", "Save Budget")}</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={modal?.kind === "debt"}
        onClose={() => setModal(null)}
        title={t("Thêm nghĩa vụ nợ / trả góp", "Add Debt / Installment")}
      >
        <form onSubmit={handleDebtSubmit} className="space-y-3">
          <div>
            <Label>{t("Chủ nợ / Tổ chức *", "Creditor / Lender *")}</Label>
            <Input name="creditor" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t("Dư nợ còn lại", "Outstanding Balance")} ({currency}) *</Label>
              <Input name="outstanding_amount" required />
            </div>
            <div>
              <Label>{t("Trả góp mỗi kỳ (tùy chọn)", "Installment (optional)")}</Label>
              <Input name="installment_amount" />
            </div>
          </div>
          <div>
            <Label>{t("Ngày đến hạn kỳ tiếp theo", "Next Due Date")}</Label>
            <Input name="due_date" type="date" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModal(null)}>{t("Hủy", "Cancel")}</Button>
            <Button type="submit">{t("Lưu khoản nợ", "Save Debt")}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modal?.kind === "goal"}
        onClose={() => setModal(null)}
        title={t("Thêm mục tiêu tài chính", "Add Financial Goal")}
      >
        <form onSubmit={handleGoalSubmit} className="space-y-3">
          <div>
            <Label>{t("Tên mục tiêu *", "Goal Title *")}</Label>
            <Input
              name="title"
              placeholder={t("VD: Quỹ khẩn cấp 6 tháng", "e.g. 6-Month Runway Fund")}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t("Mục tiêu", "Target")} ({currency}) *</Label>
              <Input name="target_value" required />
            </div>
            <div>
              <Label>{t("Hiện đạt", "Current")} ({currency})</Label>
              <Input name="current_value" defaultValue="0" />
            </div>
          </div>
          <div>
            <Label>{t("Ngày mục tiêu", "Target Date")}</Label>
            <Input name="target_date" type="date" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModal(null)}>{t("Hủy", "Cancel")}</Button>
            <Button type="submit">{t("Lưu mục tiêu", "Save Goal")}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modal?.kind === "goalProgress"}
        onClose={() => setModal(null)}
        title={modal?.kind === "goalProgress" ? `${t("Cập nhật tiến độ", "Update Progress")} — ${modal.goal.title}` : ""}
      >
        {modal?.kind === "goalProgress" && (
          <form onSubmit={handleGoalProgressSubmit} className="space-y-3">
            <div>
              <Label htmlFor="gp-val">
                {t("Giá trị hiện đạt mới", "New Current Value")} ({(modal.goal.unit || currency).toUpperCase()})
              </Label>
              <Input
                id="gp-val"
                name="current_value"
                defaultValue={formatMoneyForInput(modal.goal.current_value, (modal.goal.unit || currency).toUpperCase())}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModal(null)}>{t("Hủy", "Cancel")}</Button>
              <Button type="submit">{t("Cập nhật tiến độ", "Update Progress")}</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={modal?.kind === "subscription"}
        onClose={() => setModal(null)}
        title={
          modal?.kind === "subscription" && modal.editing
            ? t("Chỉnh sửa đăng ký định kỳ", "Edit Subscription")
            : t("Thêm gói đăng ký định kỳ", "Add Recurring Subscription")
        }
      >
        {modal?.kind === "subscription" && (
          <form onSubmit={handleSubscriptionSubmit} className="space-y-3">
            <div>
              <Label htmlFor="sub-title">{t("Tên dịch vụ / gói phần mềm *", "Service / SaaS Name *")}</Label>
              <Input
                id="sub-title"
                name="title"
                required
                defaultValue={modal.editing?.title ?? ""}
                placeholder={t("VD: Canva Pro, ChatGPT Plus, Hosting...", "e.g. Canva Pro, ChatGPT Plus, Vercel...")}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="sub-amount">{t("Chi phí mỗi tháng", "Monthly Cost")} ({currency}) *</Label>
                <Input
                  id="sub-amount"
                  name="amount"
                  required
                  defaultValue={
                    modal.editing?.metric_value !== null && modal.editing?.metric_value !== undefined
                      ? formatMoneyForInput(modal.editing.metric_value, currency)
                      : ""
                  }
                  placeholder={currency === "VND" ? t("VD: 150000", "e.g. 150000") : "e.g. 15.00"}
                />
              </div>
              <div>
                <Label htmlFor="sub-date">{t("Ngày gia hạn / rà soát", "Renewal / Review Date")}</Label>
                <Input
                  id="sub-date"
                  name="entry_date"
                  type="date"
                  required
                  defaultValue={modal.editing?.entry_date ?? todayKey}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="sub-status">{t("Trạng thái", "Status")}</Label>
              <Select
                id="sub-status"
                name="status"
                defaultValue={modal.editing?.status ?? "ACTIVE"}
              >
                <option value="ACTIVE">{t("Đang hoạt động (ACTIVE)", "Active (ACTIVE)")}</option>
                <option value="PAUSED">{t("Tạm dừng (PAUSED)", "Paused (PAUSED)")}</option>
                <option value="CANCELLED">{t("Đã hủy (CANCELLED)", "Cancelled (CANCELLED)")}</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="sub-detail">{t("Ghi chú chu kỳ / điều kiện hủy", "Billing cycle / cancellation notes")}</Label>
              <Input
                id="sub-detail"
                name="detail"
                defaultValue={modal.editing?.detail ?? ""}
                placeholder={t("VD: Tắt gia hạn tự động trước ngày 25...", "e.g. Cancel auto-renew before the 25th...")}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModal(null)}>{t("Hủy", "Cancel")}</Button>
              <Button type="submit">
                {modal.editing ? t("Lưu thay đổi", "Save Changes") : t("Lưu đăng ký", "Save Subscription")}
              </Button>
            </div>
          </form>
        )}
      </Modal>
      <CsvStatementImporterModal
        open={modal?.kind === "csv"}
        onClose={() => setModal(null)}
        accounts={activeAccounts}
        categories={categories}
        transactions={transactions}
        defaultAccountId={
          activeAccounts.find((a) => (a.currency || "VND").toUpperCase() === currency)?.id ??
          activeAccounts[0]?.id
        }
        locale={locale}
        rawLocale={profile?.locale}
        timezone={timezone}
        dateFormat={dateFormat}
      />
    </div>
  );
}

export default function FinancePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading finance workspace...</div>}>
      <FinanceContent />
    </Suspense>
  );
}
