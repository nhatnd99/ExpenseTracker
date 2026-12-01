import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Wallet,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  CircleDashed,
  PiggyBank,
  Receipt,
  Layers,
  Activity,
  ArrowUpRight,
} from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import { CategoryIconRenderer } from '@/components/ui/CategoryIconRenderer'
import type { HistoricalFinancialSummary } from '@/features/reports/historicalBudgetService'
import type { EnrichedTransaction } from '@/features/transactions/transactionService'
import type { PaydayCycle } from '@/features/reports/paydayCycle'

export interface MonthlyBudgetOverviewSectionProps {
  overview: HistoricalFinancialSummary
  cycle: PaydayCycle
  recentTransactions: EnrichedTransaction[]
  periodTransactionCount: number
}

const SEGMENT_COLORS = [
  'bg-blue-500',
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-purple-500',
  'bg-cyan-500',
]

export const MonthlyBudgetOverviewSection: React.FC<MonthlyBudgetOverviewSectionProps> = ({
  overview,
  cycle,
  recentTransactions,
  periodTransactionCount,
}) => {
  const { t } = useTranslation()
  const [expandedCatIds, setExpandedCatIds] = useState<Record<string, boolean>>({})

  const toggleCategory = (categoryId: string) => {
    setExpandedCatIds((prev) => ({ ...prev, [categoryId]: !prev[categoryId] }))
  }

  const formatSignedVnd = (val: number) =>
    val < 0 ? `-${formatVnd(Math.abs(val))}` : formatVnd(val)

  const allocatedCategories = overview.categories.filter(
    (c) => c.allocationPercent > 0 || c.isBase,
  )

  return (
    <section
      data-testid="dashboard-monthly-budget-card"
      className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 sm:p-5 shadow-2xs space-y-4 transition-colors"
    >
      {/* Header: Title, Reporting Period, Edit Plan */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] shrink-0">
            <Wallet className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[var(--color-text-primary)] uppercase tracking-wider truncate">
              {t('dashboard.monthlyBudget', 'Ngân Sách Tháng')}
            </h2>
            <span
              data-testid="dashboard-reporting-period"
              className="text-[11px] text-[var(--color-primary)] font-semibold font-mono"
            >
              {cycle.startDate.slice(8)}/{cycle.startDate.slice(5, 7)} –{' '}
              {cycle.endDate.slice(8)}/{cycle.endDate.slice(5, 7)}
            </span>
          </div>
        </div>
        <Link
          to="/settings"
          className="text-xs font-bold text-[var(--color-primary)] hover:underline shrink-0"
        >
          {t('dashboard.editPlan', 'Chỉnh sửa')} →
        </Link>
      </div>

      {/* Subsection A: Financial Summary */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          {/* 1. Monthly Income */}
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 space-y-0.5 min-w-0">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] block truncate">
              {t('dashboard.totalMonthlyIncome', 'Tổng Thu Nhập Tháng')}
            </span>
            <p
              data-testid="dashboard-total-income"
              className="text-sm sm:text-base font-extrabold amount-display text-[var(--color-text-primary)] break-words"
            >
              {formatVnd(overview.monthlyIncomeVnd)}
            </p>
            {overview.extraIncomeVnd > 0 && (
              <span
                data-testid="dashboard-extra-income"
                className="text-[10px] font-semibold text-[var(--color-income)] block truncate"
              >
                +{formatVnd(overview.extraIncomeVnd)} {t('dashboard.extraIncome', 'thu nhập thêm')}
              </span>
            )}
          </div>

          {/* 2. Total Allocated Budget */}
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 space-y-0.5 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-[var(--color-text-muted)] truncate">
                {t('dashboard.totalAllocatedBudget', 'Tổng Đã Phân Bổ')}
              </span>
              <span
                data-testid="dashboard-allocation-percent"
                className={`text-[10px] font-bold shrink-0 ${
                  overview.allocationPercentOfIncome > 100
                    ? 'text-[var(--color-expense)]'
                    : 'text-[var(--color-primary)]'
                }`}
              >
                {overview.allocationPercentOfIncome}%
              </span>
            </div>
            <p
              data-testid="dashboard-total-allocated"
              className="text-sm sm:text-base font-extrabold amount-display text-[var(--color-text-primary)] break-words"
            >
              {formatVnd(overview.totalAllocatedVnd)}
            </p>
          </div>

          {/* 3. Total Actual Spending */}
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 space-y-0.5 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-[var(--color-text-muted)] truncate">
                {t('dashboard.actualSpendingLabel', 'Tổng thực chi')}
              </span>
              <span
                data-testid="dashboard-actual-spending-percent"
                className="text-[10px] font-bold text-[var(--color-text-muted)] shrink-0"
              >
                {overview.spendingPercentOfAllocated}%
              </span>
            </div>
            <p
              data-testid="dashboard-actual-spending"
              className="text-sm sm:text-base font-extrabold amount-display text-[var(--color-expense)] break-words"
            >
              {formatVnd(overview.totalActualSpendingVnd)}
            </p>
          </div>

          {/* 4. Total Available Balance */}
          <div
            className={`rounded-2xl border p-3 space-y-0.5 min-w-0 ${
              overview.remainingBalanceVnd < 0
                ? 'border-[var(--color-expense-border)] bg-[var(--color-expense-soft)]'
                : overview.remainingBalanceVnd > 0
                  ? 'border-[var(--color-income-border)] bg-[var(--color-income-soft)]'
                  : 'border-[var(--color-border)] bg-[var(--color-bg-subtle)]'
            }`}
          >
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] block truncate">
              {t('dashboard.totalAvailableBalance', 'Số Dư Khả Dụng')}
            </span>
            <p
              data-testid="dashboard-total-available-balance"
              className={`text-sm sm:text-base font-extrabold amount-display break-words ${
                overview.remainingBalanceVnd < 0
                  ? 'text-[var(--color-expense)]'
                  : overview.remainingBalanceVnd > 0
                    ? 'text-[var(--color-income)]'
                    : 'text-[var(--color-text-primary)]'
              }`}
            >
              {formatSignedVnd(overview.remainingBalanceVnd)}
            </p>
          </div>
        </div>

        {/* Available Balance Breakdown: Unallocated + Unused Daily Budget */}
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)]/60 px-3 py-2.5 grid grid-cols-2 gap-2 text-[11px]">
          <div className="min-w-0">
            <span className="text-[var(--color-text-muted)] block truncate">
              {t('dashboard.unallocatedAmount', 'Thu nhập chưa phân bổ')}
            </span>
            <span
              data-testid="dashboard-unallocated-amount"
              className={`font-bold amount-display ${
                overview.unallocatedAmountVnd < 0
                  ? 'text-[var(--color-expense)]'
                  : 'text-[var(--color-text-primary)]'
              }`}
            >
              {formatSignedVnd(overview.unallocatedAmountVnd)}
            </span>
          </div>
          <div className="text-right min-w-0">
            <span className="text-[var(--color-text-muted)] block truncate">
              {t('dashboard.unusedDailyBudget', 'Dư chi tiêu hàng ngày')}
            </span>
            <span
              data-testid="dashboard-unused-daily-budget"
              className={`font-bold amount-display ${
                overview.remainingDailyBudgetVnd < 0
                  ? 'text-[var(--color-expense)]'
                  : 'text-[var(--color-income)]'
              }`}
            >
              {formatSignedVnd(overview.remainingDailyBudgetVnd)}
            </span>
          </div>
        </div>
      </div>

      {/* Subsection B: Budget Allocation Overview */}
      <div
        data-testid="dashboard-allocation-overview"
        className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)]/50 p-3 space-y-2.5"
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[var(--color-text-secondary)] uppercase tracking-wider text-[11px]">
            {t('dashboard.allocationOverviewTitle', 'Phân Bố Ngân Sách')}
          </span>
          <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
            {overview.totalAllocatedPercent}% {t('dashboard.ofIncome', 'thu nhập')}
          </span>
        </div>

        {/* Segmented distribution bar */}
        <div className="h-2.5 w-full rounded-full bg-[var(--color-bg-surface)] border border-[var(--color-border)] overflow-hidden flex">
          {allocatedCategories.map((cat, idx) => {
            const width =
              overview.monthlyIncomeVnd > 0
                ? Math.max(0, (cat.allocatedVnd / overview.monthlyIncomeVnd) * 100)
                : cat.allocationPercent
            if (width <= 0) return null
            return (
              <div
                key={cat.categoryId}
                className={`h-full ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]} border-r border-white/20 last:border-r-0`}
                style={{ width: `${Math.min(100, width)}%` }}
                title={`${cat.name}: ${cat.allocationPercent}%`}
              />
            )
          })}
        </div>

        {/* Category distribution list */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
          {allocatedCategories.map((cat, idx) => (
            <div key={cat.categoryId} className="flex items-center justify-between gap-2 min-w-0">
              <span className="flex items-center gap-1.5 min-w-0 truncate text-[var(--color-text-secondary)]">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}`}
                />
                <span className="truncate font-medium">{cat.name}</span>
              </span>
              <span className="font-bold amount-display text-[var(--color-text-primary)] shrink-0">
                {cat.allocationPercent}% · {formatVnd(cat.allocatedVnd)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Subsection C: Detailed Category & Bucket Breakdown */}
      <div data-testid="dashboard-category-breakdown" className="space-y-2.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] block px-1">
          {t('dashboard.detailedCategoryBreakdown', 'Chi Tiết Danh Mục & Khoản Mục')}
        </span>

        {overview.categories.map((cat) => {
          const isExpanded = Boolean(expandedCatIds[cat.categoryId])
          const isOver = !cat.isSavings && cat.allocatedVnd > 0 && cat.actualSpentVnd > cat.allocatedVnd
          const barWidth = Math.min(100, Math.max(0, cat.spendingProgressPercent))

          // Fixed Bills: paid/unpaid bucket details
          if (cat.isFixedBills) {
            const billBuckets = cat.billBuckets ?? []
            const paidCount = billBuckets.filter((b) => b.status === 'PAID').length
            return (
              <div
                key={cat.categoryId}
                data-testid="dashboard-cat-card-cat-fixed"
                className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 space-y-2"
              >
                <button
                  type="button"
                  data-testid="dashboard-expand-cat-fixed"
                  onClick={() => toggleCategory(cat.categoryId)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] shrink-0">
                      <Receipt className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-[var(--color-text-primary)] truncate">
                          {t('plan.cat_fixed', 'Hóa Đơn Cố Định')}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--color-bg-surface)] border border-[var(--color-border)] text-[var(--color-primary)]">
                          {cat.allocationPercent}%
                        </span>
                        <span className="text-[10px] text-[var(--color-text-muted)]">
                          ({paidCount}/{billBuckets.length} {t('dashboard.paidShort', 'đã đóng')})
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold amount-display text-[var(--color-text-primary)]">
                      {formatVnd(cat.paidBillsVnd ?? 0)} / {formatVnd(cat.allocatedVnd)}
                    </span>
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 text-[var(--color-text-muted)]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" />
                    )}
                  </div>
                </button>

                {/* Progress bar + 3 concise metrics */}
                <div className="space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-[var(--color-bg-surface)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOver ? 'bg-[var(--color-expense)]' : 'bg-[var(--color-primary)]'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[10px]">
                    <div>
                      <span className="text-[var(--color-text-muted)]">{t('reports.allocatedLabel', 'Phân bổ')}: </span>
                      <span className="font-bold text-[var(--color-text-primary)] amount-display">
                        {formatVnd(cat.allocatedVnd)}
                      </span>
                    </div>
                    <div className="text-center">
                      <span className="text-[var(--color-text-muted)]">{t('reports.paidBillsLabel', 'Đã đóng')}: </span>
                      <span data-testid="dashboard-fixed-bills-paid" className="font-bold text-[var(--color-expense)] amount-display">
                        {formatVnd(cat.paidBillsVnd ?? 0)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[var(--color-text-muted)]">{t('reports.unpaidBillsLabel', 'Chưa đóng')}: </span>
                      <span data-testid="dashboard-fixed-bills-unpaid" className="font-bold text-amber-600 dark:text-amber-400 amount-display">
                        {formatVnd(cat.unpaidBillsVnd ?? 0)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Expandable Fixed Bills Buckets */}
                {isExpanded && (
                  <div
                    data-testid="dashboard-fixed-bills-buckets"
                    className="pt-2 border-t border-[var(--color-border)] space-y-1.5"
                  >
                    {billBuckets.length > 0 ? (
                      billBuckets.map((bill) => (
                        <div
                          key={bill.id}
                          className="rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border)]/70 p-2.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 font-semibold text-[var(--color-text-primary)] min-w-0 truncate">
                              {bill.status === 'PAID' ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-income)] shrink-0" />
                              ) : (
                                <CircleDashed className="h-3.5 w-3.5 text-[var(--color-text-muted)] shrink-0" />
                              )}
                              <span className="truncate">{bill.name}</span>
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                                bill.status === 'PAID'
                                  ? 'bg-[var(--color-income-soft)] text-[var(--color-income)]'
                                  : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)]'
                              }`}
                            >
                              {bill.status === 'PAID'
                                ? t('plan.filterPaid', 'Đã thanh toán')
                                : t('plan.filterUnpaid', 'Chưa thanh toán')}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1 text-[10px] text-[var(--color-text-muted)]">
                            <span>
                              {t('reports.allocatedLabel', 'Phân bổ')}:{' '}
                              <strong className="text-[var(--color-text-primary)] amount-display">
                                {formatVnd(bill.allocatedVnd)}
                              </strong>
                            </span>
                            <span className="text-center">
                              {t('reports.paidBillsLabel', 'Đã đóng')}:{' '}
                              <strong className="text-[var(--color-income)] amount-display">
                                {formatVnd(bill.paidVnd)}
                              </strong>
                            </span>
                            <span className="text-right">
                              {t('reports.unpaidBillsLabel', 'Chưa đóng')}:{' '}
                              <strong className="text-[var(--color-expense)] amount-display">
                                {formatVnd(bill.unpaidVnd)}
                              </strong>
                            </span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-[11px] text-[var(--color-text-muted)] italic">
                        {t('reports.noBillBuckets', 'Không có khoản hóa đơn nào được cấu hình trong kỳ này.')}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          }

          // Savings: Explicitly non-expense allocation
          if (cat.isSavings) {
            return (
              <div
                key={cat.categoryId}
                data-testid="dashboard-cat-card-cat-savings"
                className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--color-income-soft)] text-[var(--color-income)] shrink-0">
                      <PiggyBank className="h-4 w-4" />
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="text-xs font-bold text-[var(--color-text-primary)] truncate">
                        {t('plan.cat_savings', 'Tiết Kiệm')}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--color-bg-surface)] border border-[var(--color-border)] text-[var(--color-income)]">
                        {cat.allocationPercent}%
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--color-income-soft)] text-[var(--color-income)]">
                        {t('reports.savingsNotExpenseBadge', 'Không tính chi tiêu')}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold amount-display text-[var(--color-income)] shrink-0">
                    {formatVnd(cat.allocatedVnd)}
                  </span>
                </div>
              </div>
            )
          }

          // Daily Expenses & Dynamic Custom Categories
          const hasBuckets = Boolean(cat.enableItemizedRecords)
          return (
            <div
              key={cat.categoryId}
              data-testid={`dashboard-cat-card-${cat.categoryId}`}
              className={`rounded-2xl border p-3 space-y-2 ${
                cat.isExcludedFromExpenseTracking
                  ? 'border-purple-500/30 bg-[var(--color-bg-surface)]'
                  : 'border-[var(--color-border)] bg-[var(--color-bg-subtle)]'
              }`}
            >
              <button
                type="button"
                data-testid={`dashboard-expand-${cat.categoryId}`}
                onClick={() => toggleCategory(cat.categoryId)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--color-bg-surface)] text-[var(--color-primary)] shrink-0">
                    <CategoryIconRenderer icon={cat.icon} size={15} />
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="text-xs font-bold text-[var(--color-text-primary)] truncate">
                      {cat.categoryId === 'cat-expenses'
                        ? t('plan.cat_expenses', 'Chi Tiêu Hàng Ngày')
                        : cat.name}
                    </span>
                    {!cat.isExcludedFromExpenseTracking && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--color-bg-surface)] border border-[var(--color-border)] text-[var(--color-primary)]">
                        {cat.allocationPercent}%
                      </span>
                    )}
                    {cat.isExcludedFromExpenseTracking && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400">
                        {t('transactions.excludedBadge', 'Tách riêng')}
                      </span>
                    )}
                    {hasBuckets && (
                      <span className="text-[10px] text-[var(--color-text-muted)] inline-flex items-center gap-0.5">
                        <Layers className="h-3 w-3" />
                        {cat.recordBuckets?.length ?? 0}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-bold amount-display text-[var(--color-text-primary)]">
                    {cat.isExcludedFromExpenseTracking
                      ? formatVnd(cat.actualSpentVnd)
                      : `${cat.spendingProgressPercent}%`}
                  </span>
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-[var(--color-text-muted)]" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" />
                  )}
                </div>
              </button>

              {!cat.isExcludedFromExpenseTracking && (
                <div className="h-1.5 w-full rounded-full bg-[var(--color-bg-surface)] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isOver
                        ? 'bg-[var(--color-expense)]'
                        : cat.spendingProgressPercent > 80
                          ? 'bg-[var(--color-warning)]'
                          : 'bg-[var(--color-primary)]'
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              )}

              {/* Expanded detail view */}
              {isExpanded && (
                <div className="pt-2 border-t border-[var(--color-border)]/70 space-y-2 text-[11px]">
                  {!cat.isExcludedFromExpenseTracking && (
                    <div className="grid grid-cols-3 gap-1">
                      <div>
                        <span className="block text-[var(--color-text-muted)]">
                          {t('reports.allocatedLabel', 'Phân bổ')}
                        </span>
                        <span className="font-bold text-[var(--color-text-primary)] amount-display">
                          {formatVnd(cat.allocatedVnd)}
                        </span>
                      </div>
                      <div className="text-center">
                        <span className="block text-[var(--color-text-muted)]">
                          {t('reports.spent', 'Đã chi')}
                        </span>
                        <span className="font-bold text-[var(--color-expense)] amount-display">
                          {formatVnd(cat.actualSpentVnd)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[var(--color-text-muted)]">
                          {t('reports.remaining', 'Còn lại')}
                        </span>
                        <span
                          className={`font-bold amount-display ${
                            cat.remainingVnd < 0
                              ? 'text-[var(--color-expense)]'
                              : 'text-[var(--color-income)]'
                          }`}
                        >
                          {formatSignedVnd(cat.remainingVnd)}
                        </span>
                      </div>
                    </div>
                  )}

                  {hasBuckets && (
                    <div
                      data-testid={`dashboard-buckets-${cat.categoryId}`}
                      className="space-y-1.5"
                    >
                      {cat.recordBuckets && cat.recordBuckets.length > 0 ? (
                        cat.recordBuckets.map((rec) => (
                          <div
                            key={rec.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-[var(--color-bg-surface)] px-2.5 py-1.5 border border-[var(--color-border)]/70"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="font-medium text-[var(--color-text-primary)] block truncate">
                                {rec.name}
                              </span>
                              <span className="text-[10px] text-[var(--color-text-muted)]">
                                {rec.date}
                              </span>
                            </div>
                            <span className="font-bold amount-display text-[var(--color-text-primary)] shrink-0">
                              {formatVnd(rec.amount)}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="text-[11px] text-[var(--color-text-muted)] italic">
                          {t('reports.noItemizedRecordsInPeriod', 'Không có khoản ghi chép nào trong chu kỳ này.')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Subsection D: Financial Activity */}
      <div
        data-testid="dashboard-financial-activity"
        className="pt-3 border-t border-[var(--color-border)] space-y-2"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[var(--color-text-muted)] text-[11px]">
            <Activity className="h-3.5 w-3.5 text-[var(--color-primary)] shrink-0" />
            <span>
              {t('dashboard.financialActivityTitle', 'Hoạt Động Trong Kỳ')} ({periodTransactionCount})
            </span>
          </span>
          <div className="flex items-center gap-3 text-[11px] font-bold">
            <Link
              to="/transactions"
              className="text-[var(--color-primary)] hover:underline inline-flex items-center gap-0.5"
            >
              <span>{t('dashboard.viewAll', 'Xem tất cả')}</span>
              <ArrowUpRight className="h-3 w-3" />
            </Link>
            <Link
              to="/reports"
              className="text-[var(--color-primary)] hover:underline inline-flex items-center gap-0.5"
            >
              <span>{t('nav.reports', 'Báo cáo')}</span>
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {recentTransactions.length > 0 ? (
          <div className="space-y-1.5">
            {recentTransactions.slice(0, 3).map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[var(--color-bg-subtle)] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <CategoryIconRenderer icon={tx.categoryIcon} size={14} />
                  <div className="min-w-0 flex-1">
                    <span className="font-semibold text-[var(--color-text-primary)] block truncate">
                      {tx.description || tx.categoryName}
                    </span>
                    <span className="text-[10px] text-[var(--color-text-muted)]">
                      {tx.date} · {tx.categoryName}
                    </span>
                  </div>
                </div>
                <span
                  className={`font-bold amount-display shrink-0 ${
                    tx.type === 'income' ? 'text-[var(--color-income)]' : 'text-[var(--color-expense)]'
                  }`}
                >
                  {tx.type === 'income' ? `+${formatVnd(tx.amountVnd)}` : `-${formatVnd(tx.amountVnd)}`}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--color-text-muted)] italic">
            {t('dashboard.noExpensesYet', 'Chưa có khoản chi tiêu nào trong tháng này.')}
          </p>
        )}
      </div>
    </section>
  )
}
