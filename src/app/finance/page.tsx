"use client";

import React, { useMemo, useState } from "react";
import {
  Archive,
  ArrowLeftRight,
  CheckCircle2,
  Edit3,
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
import { FinanceRepository, ModuleEntryRepository } from "@/lib/repositories";
import { useFinanceData, useModuleEntries, useUserProfile } from "@/hooks/usePersonalOS";
import {
  DEFAULT_TIMEZONE,
  formatDateDisplay,
  getDateKeyInTimezone,
  getMonthRange,
} from "@/lib/dates";
import { formatMoneyForInput, formatVnd, parseMoneyInput } from "@/lib/currency";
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

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  BANK: "Ngân hàng",
  CASH: "Tiền mặt",
  E_WALLET: "Ví điện tử",
  SAVINGS: "Tiết kiệm / Dự phòng",
  INVESTMENT: "Đầu tư",
  CREDIT: "Thẻ tín dụng",
  OTHER: "Khác",
};

const RECONCILE_BADGES = {
  RECONCILED: {
    label: "Đã đối soát thủ công",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  },
  UNRECONCILED: {
    label: "Chưa đối soát nguồn ngoài",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  },
  NEEDS_REVIEW: {
    label: "Cần rà soát lệch số",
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
  | { kind: "subscription"; editing?: ModuleEntry };

export default function FinancePage() {
  const profile = useUserProfile();
  const { accounts, categories, transactions, budgets, debts, goals } =
    useFinanceData();
  const lifeEntries = useModuleEntries("LIFE");

  const subscriptions = useMemo(
    () =>
      lifeEntries.filter((e) => {
        const t = e.entry_type.toLowerCase();
        return t.includes("đăng ký") || t.includes("sub");
      }),
    [lifeEntries],
  );
  const activeSubscriptions = useMemo(
    () => subscriptions.filter((s) => s.status === "ACTIVE"),
    [subscriptions],
  );
  const monthlySubTotal = useMemo(
    () =>
      activeSubscriptions.reduce(
        (sum, s) => sum + (s.metric_value !== null ? Math.trunc(s.metric_value) : 0),
        0,
      ),
    [activeSubscriptions],
  );

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const dateFormat = profile?.preferences.date_format ?? "DD/MM/YYYY";
  const currency = profile?.currency ?? "VND";
  const todayKey = useMemo(() => getDateKeyInTimezone(new Date(), timezone), [timezone]);
  const { monthStart, monthEnd } = useMemo(() => getMonthRange(new Date(), timezone), [timezone]);

  const [tab, setTab] = useState<
    "transactions" | "accounts" | "budgets" | "debts_goals" | "subscriptions"
  >("transactions");
  const [periodMode, setPeriodMode] = useState<"MONTH" | "ALL">("MONTH");
  const [modal, setModal] = useState<ActiveModal>(null);
  const [txTypeUI, setTxTypeUI] = useState<TransactionType>("EXPENSE");

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.archived_at === null),
    [accounts],
  );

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
      }),
    [accounts, transactions, budgets, categories, debts, periodMode, monthStart, monthEnd],
  );

  const accountNameMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const categoryNameMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const cashFlowChartData = useMemo(
    () => [
      { name: "Thu xác nhận", value: summary.totalConfirmedIncome, fill: "#10b981" },
      { name: "Chi xác nhận", value: summary.totalConfirmedExpenses, fill: "#ef4444" },
      { name: "Thu dự kiến", value: summary.totalExpectedIncome, fill: "#94a3b8" },
    ],
    [summary],
  );

  const openTxModal = (editing?: Transaction) => {
    setTxTypeUI(editing?.transaction_type ?? "EXPENSE");
    setModal({ kind: "tx", editing });
  };

  const handleTxSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const amount = parseMoneyInput(String(fd.get("amount") ?? ""), currency);
    if (amount === null || amount <= 0) {
      toast.error(`Số tiền giao dịch phải lớn hơn 0 (${currency}).`);
      return;
    }
    const type = String(fd.get("transaction_type")) as TransactionType;
    const payload = {
      account_id: String(fd.get("account_id") ?? ""),
      destination_account_id: type === "TRANSFER" ? String(fd.get("destination_account_id") ?? "") || null : null,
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
        toast.success("Đã cập nhật giao dịch.");
      } else {
        await FinanceRepository.createTransaction(payload);
        toast.success("Đã ghi nhận giao dịch mới.");
      }
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể lưu giao dịch.");
    }
  };

  const handleAccountSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const opening = parseMoneyInput(String(fd.get("opening_balance") ?? "0"), currency);
    const reserved = parseMoneyInput(String(fd.get("reserved_amount") ?? "0"), currency);
    if (opening === null || reserved === null || reserved < 0) {
      toast.error(`Số dư đầu kỳ và quỹ dự phòng không hợp lệ (${currency}).`);
      return;
    }
    try {
      await FinanceRepository.createAccount({
        name: String(fd.get("name") ?? ""),
        account_type: String(fd.get("account_type")) as AccountType,
        opening_balance: opening,
        reserved_amount: reserved,
        currency,
        reconciliation_status: "UNRECONCILED",
        notes: String(fd.get("notes") ?? "").trim() || null,
        is_demo: false,
      });
      toast.success("Đã tạo tài khoản ghi nhận cục bộ.");
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tạo tài khoản.");
    }
  };

  const handleReservedSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (modal?.kind !== "reserved") return;
    const fd = new FormData(e.currentTarget);
    const reserved = parseMoneyInput(String(fd.get("reserved_amount") ?? ""), currency);
    if (reserved === null || reserved < 0) {
      toast.error(`Quỹ dự phòng không hợp lệ (${currency}).`);
      return;
    }
    try {
      await FinanceRepository.reconcileAccount(
        modal.account.id,
        modal.account.reconciliation_status,
        reserved,
      );
      toast.success(`Đã cập nhật quỹ dự phòng cho ${modal.account.name}.`);
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể cập nhật quỹ dự phòng.");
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
      toast.success("Đã thêm danh mục mới.");
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tạo danh mục.");
    }
  };

  const handleBudgetSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const allocated = parseMoneyInput(String(fd.get("allocated_amount") ?? ""), currency);
    if (allocated === null || allocated <= 0) {
      toast.error(`Hạn mức ngân sách phải lớn hơn 0 (${currency}).`);
      return;
    }
    try {
      if (modal?.kind === "budget" && modal.editing) {
        await FinanceRepository.updateBudget(modal.editing.id, {
          allocated_amount: allocated,
        });
        toast.success("Đã cập nhật hạn mức ngân sách.");
      } else {
        await FinanceRepository.createBudget({
          category_id: String(fd.get("category_id") ?? ""),
          period_start: String(fd.get("period_start") ?? monthStart),
          period_end: String(fd.get("period_end") ?? monthEnd),
          allocated_amount: allocated,
          status: "ACTIVE",
          is_demo: false,
        });
        toast.success("Đã tạo ngân sách mới.");
      }
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể lưu ngân sách.");
    }
  };

  const handleDebtSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const outstanding = parseMoneyInput(String(fd.get("outstanding_amount") ?? ""), currency);
    const rawInst = String(fd.get("installment_amount") ?? "").trim();
    const installment = rawInst ? parseMoneyInput(rawInst, currency) : null;
    if (outstanding === null || outstanding < 0 || (rawInst && (installment === null || installment < 0))) {
      toast.error(`Số tiền nợ / trả góp không hợp lệ (${currency}).`);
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
      toast.success("Đã thêm nghĩa vụ nợ.");
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể thêm khoản nợ.");
    }
  };

  const handleGoalSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const target = parseMoneyInput(String(fd.get("target_value") ?? ""), currency);
    const current = parseMoneyInput(String(fd.get("current_value") ?? "0"), currency);
    if (target === null || target <= 0 || current === null || current < 0) {
      toast.error(`Giá trị mục tiêu không hợp lệ (${currency}).`);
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
      toast.success("Đã tạo mục tiêu tài chính.");
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể tạo mục tiêu.");
    }
  };

  const handleGoalProgressSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (modal?.kind !== "goalProgress") return;
    const fd = new FormData(e.currentTarget);
    const nextVal = parseMoneyInput(String(fd.get("current_value") ?? ""), currency);
    if (nextVal === null || nextVal < 0) {
      toast.error(`Giá trị tiến độ không hợp lệ (${currency}).`);
      return;
    }
    try {
      await FinanceRepository.updateGoalProgress(modal.goal.id, nextVal);
      toast.success(`Đã cập nhật tiến độ "${modal.goal.title}".`);
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể cập nhật tiến độ.");
    }
  };

  const handleSubscriptionSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const amount = parseMoneyInput(String(fd.get("amount") ?? ""), currency);
    if (amount === null || amount < 0) {
      toast.error(`Chi phí định kỳ không hợp lệ (${currency}).`);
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
        toast.success("Đã cập nhật gói đăng ký định kỳ.");
      } else {
        await ModuleEntryRepository.create(payload);
        toast.success("Đã thêm gói đăng ký định kỳ mới.");
      }
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không thể lưu đăng ký định kỳ.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Theo dõi Tài chính — Finance Tracker
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Số nguyên VND chính xác (BR-009) • Tách bạch Thu dự kiến (BR-007), Chuyển nội bộ (BR-008) và Quỹ dự phòng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Kỳ tính toán tài chính"
            value={periodMode}
            onChange={(e) => setPeriodMode(e.target.value as "MONTH" | "ALL")}
            className="w-40"
          >
            <option value="MONTH">Tháng hiện tại</option>
            <option value="ALL">Toàn bộ lịch sử</option>
          </Select>
          <Button variant="outline" onClick={() => setModal({ kind: "category" })}>
            <Tag className="h-4 w-4" />
            Danh mục
          </Button>
          <Button variant="outline" onClick={() => setModal({ kind: "account" })}>
            <Landmark className="h-4 w-4" />
            Thêm tài khoản
          </Button>
          <Button onClick={() => openTxModal()} disabled={activeAccounts.length === 0}>
            <Plus className="h-4 w-4" />
            Ghi giao dịch
          </Button>
        </div>
      </div>

      <AlertBanner tone="warning" title="Ranh giới quản trị sổ tài chính (BR-022)">
        <strong>Finance OS</strong> trên Data Hub vẫn là sổ tài chính thẩm quyền gốc cho đến khi bạn phê duyệt di chuyển. Ứng dụng không kết nối tự động ngân hàng/MoMo/Binance và hiển thị <strong>số dư ghi nhận cục bộ</strong> riêng biệt với trạng thái đối soát ngoài.
      </AlertBanner>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Tổng thu đã xác nhận (CONFIRMED)</span>
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatVnd(summary.totalConfirmedIncome, { currency })}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              Thu dự kiến (không cộng số dư):{" "}
              <strong>{formatVnd(summary.totalExpectedIncome, { currency })}</strong>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Tổng chi đã xác nhận (CONFIRMED)</span>
              <TrendingDown className="h-4 w-4 text-red-500" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums text-red-600 dark:text-red-400">
              {formatVnd(summary.totalConfirmedExpenses, { currency })}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              Dòng tiền ròng:{" "}
              <strong
                className={
                  summary.netCashFlow >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-red-600 dark:text-red-400"
                }
              >
                {formatVnd(summary.netCashFlow, { currency, showSign: true })}
              </strong>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Số dư khả dụng (Ghi nhận cục bộ)</span>
              <Wallet className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatVnd(summary.totalAvailableFunds, { currency, fallback: "Chưa có dữ liệu" })}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              Tổng ghi nhận: {formatVnd(summary.totalRecordedBalance, { currency, fallback: "—" })} • Dự phòng:{" "}
              {formatVnd(summary.totalReservedFunds, { currency, fallback: "—" })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Nghĩa vụ nợ còn lại</span>
              <ShieldAlert className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {summary.activeDebtCount > 0
                ? formatVnd(summary.upcomingDebtTotal, { currency })
                : "Chưa có dữ liệu"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {summary.activeDebtCount} khoản đang theo dõi • {summary.unreconciledAccountsCount} TK chưa đối soát
            </p>
          </CardContent>
        </Card>
      </div>

      {/* macOS Tahoe Segmented Control Tabs */}
      <div className="tahoe-segmented inline-flex flex-wrap gap-1 rounded-2xl sm:rounded-full p-1">
        {[
          { id: "transactions", label: `Giao dịch (${transactions.length})`, icon: ArrowLeftRight },
          { id: "accounts", label: `Tài khoản & Đối soát (${activeAccounts.length})`, icon: Landmark },
          { id: "budgets", label: `Ngân sách (${summary.budgetUtilizations.length})`, icon: PieChart },
          { id: "debts_goals", label: `Nợ (${debts.length}) & Mục tiêu (${goals.length})`, icon: Target },
          { id: "subscriptions", label: `Đăng ký định kỳ (${subscriptions.length})`, icon: Repeat },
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
              <CardTitle>Sổ giao dịch tài chính</CardTitle>
              <CardDescription>
                Chuyển khoản nội bộ (TRANSFER) không làm tăng tổng thu/chi. Thu dự kiến (EXPECTED) không cộng vào số dư.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {transactions.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={<ArrowLeftRight className="h-5 w-5" />}
                    title="Chưa có giao dịch nào"
                    description={
                      activeAccounts.length === 0
                        ? "Hãy tạo ít nhất một tài khoản trước khi ghi giao dịch."
                        : "Nhấn 'Ghi giao dịch' để theo dõi thu nhập, chi tiêu hoặc chuyển khoản nội bộ."
                    }
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-900/[0.07] bg-slate-900/[0.025] text-slate-600 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-400">
                        <th className="px-4 py-2.5">Ngày</th>
                        <th className="px-4 py-2.5">Mô tả & Tài khoản</th>
                        <th className="px-4 py-2.5">Loại</th>
                        <th className="px-4 py-2.5">Trạng thái</th>
                        <th className="px-4 py-2.5 text-right">Số tiền (VND)</th>
                        <th className="px-4 py-2.5 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {transactions.map((tx) => {
                        const srcName = accountNameMap.get(tx.account_id) ?? "TK đã lưu trữ";
                        const dstName = tx.destination_account_id
                          ? accountNameMap.get(tx.destination_account_id)
                          : null;
                        const catName = tx.category_id ? categoryNameMap.get(tx.category_id) : null;
                        return (
                          <tr key={tx.id} className="hover:bg-white/60 dark:hover:bg-white/[0.04] transition-colors">
                            <td className="px-4 py-2.5 whitespace-nowrap tabular-nums text-slate-500">
                              {formatDateDisplay(tx.transaction_date, { timezone, dateFormat })}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {tx.description}
                                </span>
                                {tx.is_demo && <DemoBadge />}
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {srcName}
                                {dstName ? ` → ${dstName}` : ""}
                                {catName ? ` • ${catName}` : ""}
                              </p>
                            </td>
                            <td className="px-4 py-2.5">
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
                                  ? "Thu nhập"
                                  : tx.transaction_type === "EXPENSE"
                                    ? "Chi tiêu"
                                    : "Chuyển nội bộ"}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge
                                className={
                                  tx.status === "CONFIRMED"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900"
                                    : tx.status === "EXPECTED"
                                      ? "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900"
                                      : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                }
                              >
                                {tx.status}
                              </Badge>
                            </td>
                            <td
                              className={`px-4 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${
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
                              {formatVnd(tx.amount, { currency })}
                            </td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7"
                                onClick={() => openTxModal(tx)}
                                aria-label="Sửa giao dịch"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              {tx.status === "EXPECTED" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={async () => {
                                    await FinanceRepository.updateTransactionStatus(tx.id, "CONFIRMED");
                                    toast.success("Đã xác nhận giao dịch (CONFIRMED).");
                                  }}
                                >
                                  Xác nhận
                                </Button>
                              )}
                              {tx.status !== "CANCELLED" && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-red-600"
                                  onClick={async () => {
                                    await FinanceRepository.updateTransactionStatus(tx.id, "CANCELLED");
                                    toast.success("Đã hủy giao dịch.");
                                  }}
                                >
                                  Hủy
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
              <CardTitle className="text-sm">Biểu đồ dòng tiền</CardTitle>
              <CardDescription>Thu xác nhận, Chi xác nhận và Thu dự kiến.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cashFlowChartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${Math.round(Number(v) / 1000000)}tr`} />
                    <Tooltip formatter={(value) => [formatVnd(Number(value), { currency }), "Số tiền"]} />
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
          {summary.accountBalances.length === 0 ? (
            <EmptyState
              icon={<Landmark className="h-5 w-5" />}
              title="Chưa có tài khoản nào"
              description="Thêm tài khoản ngân hàng, tiền mặt hoặc quỹ tiết kiệm để bắt đầu ghi nhận cục bộ."
              action={
                <Button size="sm" onClick={() => setModal({ kind: "account" })}>
                  <Plus className="h-4 w-4" />
                  Thêm tài khoản đầu tiên
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {summary.accountBalances.map((item) => {
                const recMeta = RECONCILE_BADGES[item.account.reconciliation_status];
                return (
                  <Card key={item.account.id}>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <CardTitle className="text-sm">{item.account.name}</CardTitle>
                            {item.account.is_demo && <DemoBadge />}
                          </div>
                          <CardDescription>{ACCOUNT_TYPE_LABELS[item.account.account_type]}</CardDescription>
                        </div>
                        <Badge className={recMeta.cls}>{recMeta.label}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="rounded-2xl border border-slate-900/[0.06] bg-white/55 p-3 dark:border-white/[0.08] dark:bg-white/[0.04] space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Số dư ghi nhận cục bộ:</span>
                          <span className="font-bold tabular-nums">
                            {formatVnd(item.recordedBalance, { currency })}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Quỹ dự phòng (tách riêng):</span>
                          <span className="tabular-nums text-amber-700 dark:text-amber-300">
                            {formatVnd(item.reservedAmount, { currency })}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-slate-200 pt-1 dark:border-slate-800">
                          <span className="font-medium">Số dư khả dụng:</span>
                          <span className="font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                            {formatVnd(item.availableBalance, { currency })}
                          </span>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-500">
                        {item.confirmedTxCount} GD xác nhận • {item.expectedTxCount} GD dự kiến
                        {item.account.reconciled_at
                          ? ` • Đối soát: ${formatDateDisplay(item.account.reconciled_at, { timezone, dateFormat })}`
                          : " • Chưa đối soát"}
                      </p>

                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await FinanceRepository.reconcileAccount(item.account.id, "RECONCILED");
                            toast.success(`Đã đối soát thủ công: ${item.account.name}`);
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          Đối soát
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setModal({ kind: "reserved", account: item.account })}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Dự phòng
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            await FinanceRepository.reconcileAccount(item.account.id, "NEEDS_REVIEW");
                            toast.info("Đã gắn cờ rà soát lệch số.");
                          }}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Lệch số
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-slate-500"
                          onClick={async () => {
                            await FinanceRepository.archiveAccount(item.account.id);
                            toast.success(`Đã lưu trữ tài khoản ${item.account.name}.`);
                          }}
                        >
                          <Archive className="h-3.5 w-3.5" />
                          Lưu trữ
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
              Thêm ngân sách danh mục
            </Button>
          </div>
          {summary.budgetUtilizations.length === 0 ? (
            <EmptyState
              icon={<PieChart className="h-5 w-5" />}
              title="Chưa thiết lập ngân sách"
              description="Thiết lập hạn mức chi tiêu cho từng danh mục để theo dõi tỷ lệ sử dụng."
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
                          aria-label="Sửa hạn mức ngân sách"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={async () => {
                            await FinanceRepository.updateBudget(b.budget.id, { status: "ARCHIVED" });
                            toast.success("Đã lưu trữ ngân sách.");
                          }}
                          aria-label="Lưu trữ ngân sách"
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
                      <span>Đã chi: <strong>{formatVnd(b.spentAmount, { currency })}</strong></span>
                      <span>Hạn mức: <strong>{formatVnd(b.allocatedAmount, { currency })}</strong></span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>
                        {formatDateDisplay(b.budget.period_start, { timezone, dateFormat })} →{" "}
                        {formatDateDisplay(b.budget.period_end, { timezone, dateFormat })}
                      </span>
                      <span className="tabular-nums">Còn lại: {formatVnd(b.remainingAmount, { currency })}</span>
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
                <CardTitle>Nghĩa vụ nợ & Trả góp</CardTitle>
                <CardDescription>Theo dõi dư nợ và hạn thanh toán định kỳ.</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => setModal({ kind: "debt" })}>
                <Plus className="h-3.5 w-3.5" />
                Thêm khoản nợ
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {debts.length === 0 ? (
                <EmptyState title="Chưa có nghĩa vụ nợ nào" description="Ghi nhận các khoản trả góp để theo dõi hạn." />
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
                      <span>Dư nợ: <strong>{formatVnd(debt.outstanding_amount, { currency })}</strong></span>
                      <span>
                        Trả góp:{" "}
                        {debt.installment_amount !== null
                          ? formatVnd(debt.installment_amount, { currency })
                          : "Chưa đặt"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>Hạn: {formatDateDisplay(debt.due_date, { timezone, dateFormat })}</span>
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
                                toast.success("Đã trừ 1 kỳ trả góp vào dư nợ.");
                              }}
                            >
                              Trả 1 kỳ
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              await FinanceRepository.updateDebtStatus(debt.id, "PAID", 0);
                              toast.success(`Đã tất toán: ${debt.creditor}`);
                            }}
                          >
                            Tất toán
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
                <CardTitle>Mục tiêu tài chính</CardTitle>
                <CardDescription>Quỹ khẩn cấp, tích lũy nhà ở và các mục tiêu tích sản.</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => setModal({ kind: "goal" })}>
                <Plus className="h-3.5 w-3.5" />
                Thêm mục tiêu
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {goals.length === 0 ? (
                <EmptyState title="Chưa có mục tiêu tài chính" description="Đặt mục tiêu quỹ khẩn cấp hoặc tích lũy dài hạn." />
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
                            aria-label="Cập nhật tiến độ mục tiêu"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={async () => {
                              await FinanceRepository.deleteGoal(goal.id);
                              toast.success("Đã xóa mục tiêu.");
                            }}
                            aria-label="Xóa mục tiêu"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-500" />
                          </Button>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div className="h-full rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between text-xs tabular-nums">
                        <span>Hiện đạt: <strong>{formatVnd(goal.current_value, { currency: goal.unit })}</strong></span>
                        <span>Mục tiêu: <strong>{formatVnd(goal.target_value, { currency: goal.unit })}</strong></span>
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
              <CardTitle>Chi phí đăng ký định kỳ (Recurring Subscriptions)</CardTitle>
              <CardDescription>
                Quản lý tập trung gói SaaS, Canva, AI tools & dịch vụ định kỳ hàng tháng •{" "}
                Đang hoạt động:{" "}
                <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                  {activeSubscriptions.length} gói ({formatVnd(monthlySubTotal, { currency })}/tháng)
                </strong>
              </CardDescription>
            </div>
            <Button size="sm" onClick={() => setModal({ kind: "subscription" })}>
              <Plus className="h-3.5 w-3.5" />
              Thêm đăng ký định kỳ
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {subscriptions.length === 0 ? (
              <EmptyState
                icon={<Repeat className="h-5 w-5" />}
                title="Chưa có gói đăng ký định kỳ"
                description="Ghi lại các dịch vụ trả phí hàng tháng (Canva, ChatGPT, Hosting, Gym...) để kiểm soát chi phí cố định và tránh quên hủy gia hạn."
              />
            ) : (
              subscriptions.map((sub) => {
                const subCurrency = sub.metric_unit?.includes("USD")
                  ? "USD"
                  : sub.metric_unit?.includes("EUR")
                    ? "EUR"
                    : sub.metric_unit?.includes("SGD")
                      ? "SGD"
                      : currency;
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
                        Ngày rà soát / gia hạn: {formatDateDisplay(sub.entry_date, { timezone, dateFormat })}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatVnd(sub.metric_value, { currency: subCurrency })}/tháng
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const nextStatus = isActive ? "CANCELLED" : "ACTIVE";
                          await ModuleEntryRepository.updateStatus(sub.id, nextStatus);
                          toast.success(
                            nextStatus === "CANCELLED"
                              ? `Đã đánh dấu hủy "${sub.title}".`
                              : `Đã kích hoạt lại "${sub.title}".`,
                          );
                        }}
                      >
                        {isActive ? "Đánh dấu hủy" : "Kích hoạt lại"}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7.5 w-7.5"
                        onClick={() => setModal({ kind: "subscription", editing: sub })}
                        aria-label="Sửa gói đăng ký"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7.5 w-7.5"
                        onClick={async () => {
                          await ModuleEntryRepository.remove(sub.id);
                          toast.success("Đã xóa gói đăng ký định kỳ.");
                        }}
                        aria-label="Xóa gói đăng ký"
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
        title={modal?.kind === "tx" && modal.editing ? "Chỉnh sửa giao dịch" : "Ghi nhận giao dịch mới"}
        description="Số tiền bắt buộc là số nguyên VND (BR-009). EXPECTED không cộng vào số dư thực."
      >
        {modal?.kind === "tx" && (
          <form onSubmit={handleTxSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tx-type">Loại giao dịch</Label>
                <Select
                  id="tx-type"
                  name="transaction_type"
                  value={txTypeUI}
                  onChange={(e) => setTxTypeUI(e.target.value as TransactionType)}
                >
                  <option value="EXPENSE">Chi tiêu (EXPENSE)</option>
                  <option value="INCOME">Thu nhập (INCOME)</option>
                  <option value="TRANSFER">Chuyển khoản nội bộ (TRANSFER)</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="tx-status">Trạng thái</Label>
                <Select id="tx-status" name="status" defaultValue={modal.editing?.status ?? "CONFIRMED"}>
                  <option value="CONFIRMED">Đã xác nhận (CONFIRMED)</option>
                  <option value="EXPECTED">Dự kiến (EXPECTED)</option>
                  <option value="CANCELLED">Đã hủy (CANCELLED)</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tx-account">{txTypeUI === "TRANSFER" ? "Tài khoản nguồn *" : "Tài khoản *"}</Label>
                <Select
                  id="tx-account"
                  name="account_id"
                  defaultValue={modal.editing?.account_id ?? activeAccounts[0]?.id ?? ""}
                  required
                >
                  <option value="">Chọn tài khoản...</option>
                  {activeAccounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                  {modal.editing &&
                    !activeAccounts.some((a) => a.id === modal.editing!.account_id) && (
                      <option value={modal.editing.account_id}>
                        {accountNameMap.get(modal.editing.account_id) ?? "Tài khoản"} (Đã lưu trữ)
                      </option>
                    )}
                </Select>
              </div>

              {txTypeUI === "TRANSFER" ? (
                <div>
                  <Label htmlFor="tx-dest">Tài khoản đích *</Label>
                  <Select
                    id="tx-dest"
                    name="destination_account_id"
                    defaultValue={modal.editing?.destination_account_id ?? ""}
                    required
                  >
                    <option value="">Chọn tài khoản đích...</option>
                    {activeAccounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                    {modal.editing?.destination_account_id &&
                      !activeAccounts.some((a) => a.id === modal.editing!.destination_account_id) && (
                        <option value={modal.editing.destination_account_id}>
                          {accountNameMap.get(modal.editing.destination_account_id) ?? "Tài khoản"} (Đã lưu trữ)
                        </option>
                      )}
                  </Select>
                </div>
              ) : (
                <div>
                  <Label htmlFor="tx-category">Danh mục</Label>
                  <Select id="tx-category" name="category_id" defaultValue={modal.editing?.category_id ?? ""}>
                    <option value="">Chọn danh mục...</option>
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
                <Label htmlFor="tx-amount">Số tiền ({currency}) *</Label>
                <Input
                  id="tx-amount"
                  name="amount"
                  defaultValue={modal.editing ? formatMoneyForInput(modal.editing.amount, currency) : ""}
                  placeholder={currency === "VND" ? "VD: 500000" : "e.g. 19.99"}
                  required
                />
              </div>
              <div>
                <Label htmlFor="tx-date">Ngày giao dịch *</Label>
                <Input id="tx-date" name="transaction_date" type="date" defaultValue={modal.editing?.transaction_date ?? todayKey} required />
              </div>
            </div>

            <div>
              <Label htmlFor="tx-desc">Mô tả *</Label>
              <Input id="tx-desc" name="description" defaultValue={modal.editing?.description ?? ""} placeholder="VD: Tiền ăn, Lương tháng..." required />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tx-verif">Mức xác minh</Label>
                <Select id="tx-verif" name="verification_status" defaultValue={modal.editing?.verification_status ?? "USER_REPORTED"}>
                  <option value="USER_REPORTED">USER_REPORTED</option>
                  <option value="VERIFIED">VERIFIED</option>
                  <option value="UNVERIFIED">UNVERIFIED</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="tx-ref">Tham chiếu nguồn</Label>
                <Input id="tx-ref" name="source_reference" defaultValue={modal.editing?.source_reference ?? ""} />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModal(null)}>Hủy</Button>
              <Button type="submit">{modal.editing ? "Lưu thay đổi" : "Lưu giao dịch"}</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={modal?.kind === "account"} onClose={() => setModal(null)} title="Thêm tài khoản tài chính cục bộ">
        <form onSubmit={handleAccountSubmit} className="space-y-3">
          <div>
            <Label htmlFor="acc-name">Tên tài khoản *</Label>
            <Input id="acc-name" name="name" placeholder="VD: Vietcombank chi tiêu..." required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="acc-type">Loại tài khoản</Label>
              <Select id="acc-type" name="account_type" defaultValue="BANK">
                {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((k) => (
                  <option key={k} value={k}>{ACCOUNT_TYPE_LABELS[k]}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="acc-opening">Số dư đầu kỳ ({currency})</Label>
              <Input id="acc-opening" name="opening_balance" defaultValue="0" required />
            </div>
          </div>
          <div>
            <Label htmlFor="acc-reserved">Quỹ dự phòng tách riêng ({currency})</Label>
            <Input id="acc-reserved" name="reserved_amount" defaultValue="0" />
          </div>
          <div>
            <Label htmlFor="acc-notes">Ghi chú</Label>
            <Input id="acc-notes" name="notes" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModal(null)}>Hủy</Button>
            <Button type="submit">Lưu tài khoản</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modal?.kind === "reserved"}
        onClose={() => setModal(null)}
        title={modal?.kind === "reserved" ? `Quỹ dự phòng — ${modal.account.name}` : ""}
      >
        {modal?.kind === "reserved" && (
          <form onSubmit={handleReservedSubmit} className="space-y-3">
            <div>
              <Label htmlFor="res-amt">Số tiền dự phòng tách riêng ({currency})</Label>
              <Input id="res-amt" name="reserved_amount" defaultValue={formatMoneyForInput(modal.account.reserved_amount, currency)} required />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModal(null)}>Hủy</Button>
              <Button type="submit">Cập nhật</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={modal?.kind === "category"} onClose={() => setModal(null)} title="Thêm danh mục thu/chi tuỳ chỉnh">
        <form onSubmit={handleCategorySubmit} className="space-y-3">
          <div>
            <Label htmlFor="cat-name">Tên danh mục *</Label>
            <Input id="cat-name" name="name" placeholder="VD: Đầu tư sách, Quà tặng..." required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cat-kind">Loại</Label>
              <Select id="cat-kind" name="kind" defaultValue="EXPENSE">
                <option value="EXPENSE">Chi tiêu (EXPENSE)</option>
                <option value="INCOME">Thu nhập (INCOME)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="cat-color">Màu hiển thị</Label>
              <Input id="cat-color" name="color" type="color" defaultValue="#6366f1" className="h-9 p-1" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModal(null)}>Hủy</Button>
            <Button type="submit">Thêm danh mục</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modal?.kind === "budget"}
        onClose={() => setModal(null)}
        title={modal?.kind === "budget" && modal.editing ? "Cập nhật hạn mức ngân sách" : "Thiết lập ngân sách danh mục"}
      >
        {modal?.kind === "budget" && (
          <form onSubmit={handleBudgetSubmit} className="space-y-3">
            {!modal.editing && (
              <div>
                <Label>Danh mục chi tiêu *</Label>
                <Select name="category_id" required>
                  <option value="">Chọn danh mục...</option>
                  {categories.filter((c) => c.kind === "EXPENSE").map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
              </div>
            )}
            <div>
              <Label>Hạn mức phân bổ ({currency}) *</Label>
              <Input
                name="allocated_amount"
                defaultValue={modal.editing ? formatMoneyForInput(modal.editing.allocated_amount, currency) : ""}
                placeholder={currency === "VND" ? "VD: 4000000" : "e.g. 500.00"}
                required
              />
            </div>
            {!modal.editing && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Từ ngày</Label>
                  <Input name="period_start" type="date" defaultValue={monthStart} required />
                </div>
                <div>
                  <Label>Đến ngày</Label>
                  <Input name="period_end" type="date" defaultValue={monthEnd} required />
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModal(null)}>Hủy</Button>
              <Button type="submit">Lưu ngân sách</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={modal?.kind === "debt"} onClose={() => setModal(null)} title="Thêm nghĩa vụ nợ / trả góp">
        <form onSubmit={handleDebtSubmit} className="space-y-3">
          <div>
            <Label>Chủ nợ / Tổ chức *</Label>
            <Input name="creditor" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Dư nợ còn lại ({currency}) *</Label>
              <Input name="outstanding_amount" required />
            </div>
            <div>
              <Label>Trả góp mỗi kỳ (tùy chọn)</Label>
              <Input name="installment_amount" />
            </div>
          </div>
          <div>
            <Label>Ngày đến hạn kỳ tiếp theo</Label>
            <Input name="due_date" type="date" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModal(null)}>Hủy</Button>
            <Button type="submit">Lưu khoản nợ</Button>
          </div>
        </form>
      </Modal>

      <Modal open={modal?.kind === "goal"} onClose={() => setModal(null)} title="Thêm mục tiêu tài chính">
        <form onSubmit={handleGoalSubmit} className="space-y-3">
          <div>
            <Label>Tên mục tiêu *</Label>
            <Input name="title" placeholder="VD: Quỹ khẩn cấp 6 tháng" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Mục tiêu ({currency}) *</Label>
              <Input name="target_value" required />
            </div>
            <div>
              <Label>Hiện đạt ({currency})</Label>
              <Input name="current_value" defaultValue="0" />
            </div>
          </div>
          <div>
            <Label>Ngày mục tiêu</Label>
            <Input name="target_date" type="date" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModal(null)}>Hủy</Button>
            <Button type="submit">Lưu mục tiêu</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modal?.kind === "goalProgress"}
        onClose={() => setModal(null)}
        title={modal?.kind === "goalProgress" ? `Cập nhật tiến độ — ${modal.goal.title}` : ""}
      >
        {modal?.kind === "goalProgress" && (
          <form onSubmit={handleGoalProgressSubmit} className="space-y-3">
            <div>
              <Label htmlFor="gp-val">Giá trị hiện đạt mới ({currency})</Label>
              <Input id="gp-val" name="current_value" defaultValue={formatMoneyForInput(modal.goal.current_value, currency)} required />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModal(null)}>Hủy</Button>
              <Button type="submit">Cập nhật tiến độ</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={modal?.kind === "subscription"}
        onClose={() => setModal(null)}
        title={
          modal?.kind === "subscription" && modal.editing
            ? "Chỉnh sửa đăng ký định kỳ"
            : "Thêm gói đăng ký định kỳ"
        }
      >
        {modal?.kind === "subscription" && (
          <form onSubmit={handleSubscriptionSubmit} className="space-y-3">
            <div>
              <Label htmlFor="sub-title">Tên dịch vụ / gói phần mềm *</Label>
              <Input
                id="sub-title"
                name="title"
                required
                defaultValue={modal.editing?.title ?? ""}
                placeholder="VD: Canva Pro, ChatGPT Plus, Hosting..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="sub-amount">Chi phí mỗi tháng ({currency}) *</Label>
                <Input
                  id="sub-amount"
                  name="amount"
                  required
                  defaultValue={
                    modal.editing?.metric_value !== null && modal.editing?.metric_value !== undefined
                      ? formatMoneyForInput(modal.editing.metric_value, currency)
                      : ""
                  }
                  placeholder={currency === "VND" ? "VD: 150000" : "e.g. 15.00"}
                />
              </div>
              <div>
                <Label htmlFor="sub-date">Ngày gia hạn / rà soát</Label>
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
              <Label htmlFor="sub-status">Trạng thái</Label>
              <Select
                id="sub-status"
                name="status"
                defaultValue={modal.editing?.status ?? "ACTIVE"}
              >
                <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
                <option value="PAUSED">Tạm dừng (PAUSED)</option>
                <option value="CANCELLED">Đã hủy (CANCELLED)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="sub-detail">Ghi chú chu kỳ / điều kiện hủy</Label>
              <Input
                id="sub-detail"
                name="detail"
                defaultValue={modal.editing?.detail ?? ""}
                placeholder="VD: Tắt gia hạn tự động trước ngày 25..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModal(null)}>Hủy</Button>
              <Button type="submit">
                {modal.editing ? "Lưu thay đổi" : "Lưu đăng ký"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
