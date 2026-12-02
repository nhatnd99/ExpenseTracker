import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Wallet, PiggyBank, Receipt, ChevronRight } from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import { CategoryIconRenderer } from '@/components/ui/CategoryIconRenderer'
import { SummaryMetricTile } from '@/components/ui/SummaryMetricTile'
import { BudgetCategoryDetailModal } from '@/components/ui/BudgetCategoryDetailModal'
import { BudgetSummaryDetailModal } from '@/components/ui/BudgetSummaryDetailModal'
import type {
  CategoryBudgetAllocationDetail,
  HistoricalFinancialSummary,
} from '@/features/reports/historicalBudgetService'
import type { EnrichedTransaction } from '@/features/transactions/transactionService'
import type { PaydayCycle } from '@/features/reports/paydayCycle'

export interface MonthlyBudgetOverviewSectionProps {
  overview: HistoricalFinancialSummary
  cycle: PaydayCycle
  transactions?: EnrichedTransaction[]
}

export const MonthlyBudgetOverviewSection: React.FC<MonthlyBudgetOverviewSectionProps> = ({
  overview,
  cycle,
  transactions = [],
}) => {
  const { t } = useTranslation()
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryBudgetAllocationDetail | null>(null)
  const [isSummaryOpen, setIsSummaryOpen] = useState(false)

  const formatSignedVnd = (val: number) =>
    val < 0 ? `-${formatVnd(Math.abs(val))}` : formatVnd(val)

  const periodStr = `${cycle.startDate.slice(8)}/${cycle.startDate.slice(5, 7)} – ${cycle.endDate.slice(8)}/${cycle.endDate.slice(5, 7)}`

  return (
    <>
      <section
        data-testid="dashboard-monthly-budget-card"
        className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 sm:p-5 shadow-2xs space-y-4 transition-colors"
      >
        {/* Header: Title + Period + Edit Plan */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] shrink-0">
              <Wallet className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[var(--color-text-primary)] truncate">
                {t('dashboard.monthlyBudget', 'Ngân Sách Tháng')}
              </h2>
              <span
                data-testid="dashboard-reporting-period"
                className="text-[11px] text-[var(--color-text-muted)] font-mono"
              >
                {periodStr}
              </span>
            </div>
          </div>
          <Link
            to="/settings"
            className="text-xs font-semibold text-[var(--color-primary)] hover:underline shrink-0"
          >
            {t('dashboard.editPlan', 'Chỉnh sửa')} →
          </Link>
        </div>

        {/* Summary 2x2 Grid (Label + Amount, click any tile for calculation breakdown modal) */}
        <div
          data-testid="dashboard-financial-summary-grid"
          className="grid grid-cols-2 gap-2.5"
        >
          <SummaryMetricTile
            label={t('dashboard.totalMonthlyIncome', 'Thu Nhập Tháng')}
            amount={formatVnd(overview.monthlyIncomeVnd)}
            testId="dashboard-total-income"
            onClick={() => setIsSummaryOpen(true)}
          />
          <SummaryMetricTile
            label={t('dashboard.totalAllocatedBudget', 'Tổng Phân Bổ')}
            amount={formatVnd(overview.totalAllocatedVnd)}
            badge={`${overview.allocationPercentOfIncome}%`}
            tone={overview.allocationPercentOfIncome > 100 ? 'expense' : 'default'}
            testId="dashboard-total-allocated"
            onClick={() => setIsSummaryOpen(true)}
          />
          <SummaryMetricTile
            label={t('dashboard.actualSpendingLabel', 'Tổng Thực Chi')}
            amount={formatVnd(overview.totalActualSpendingVnd)}
            tone="expense"
            testId="dashboard-actual-spending"
            onClick={() => setIsSummaryOpen(true)}
          />
          <SummaryMetricTile
            label={t('dashboard.totalAvailableBalance', 'Số Dư Khả Dụng')}
            amount={formatSignedVnd(overview.remainingBalanceVnd)}
            tone={
              overview.remainingBalanceVnd < 0
                ? 'expense'
                : overview.remainingBalanceVnd > 0
                  ? 'income'
                  : 'default'
            }
            testId="dashboard-total-available-balance"
            onClick={() => setIsSummaryOpen(true)}
          />
        </div>

        {/* Compact Dynamic Budget Category List (Click any category for detail modal) */}
        <div
          data-testid="dashboard-category-breakdown"
          className="divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)]/50 overflow-hidden"
        >
          {overview.categories.map((cat) => {
            const label =
              cat.categoryId === 'cat-expenses'
                ? t('plan.cat_expenses', 'Chi Tiêu Hàng Ngày')
                : cat.isFixedBills
                  ? t('plan.cat_fixed', 'Hóa Đơn Cố Định')
                  : cat.isSavings
                    ? t('plan.cat_savings', 'Tiết Kiệm')
                    : cat.name

            const spentOrPaid = cat.isFixedBills
              ? (cat.paidBillsVnd ?? 0)
              : cat.isSavings
                ? 0
                : cat.actualSpentVnd

            const remainingDisplay = cat.isSavings
              ? formatVnd(cat.allocatedVnd)
              : cat.isFixedBills
                ? formatVnd(cat.unpaidBillsVnd ?? 0)
                : formatSignedVnd(cat.remainingVnd)

            const remainingTone = cat.isSavings
              ? 'text-[var(--color-income)]'
              : cat.isFixedBills
                ? (cat.unpaidBillsVnd ?? 0) > 0
                  ? 'text-[var(--color-warning)]'
                  : 'text-[var(--color-income)]'
                : cat.remainingVnd < 0
                  ? 'text-[var(--color-expense)]'
                  : 'text-[var(--color-income)]'

            return (
              <button
                key={cat.categoryId}
                type="button"
                data-testid={`dashboard-cat-row-${cat.categoryId}`}
                onClick={() => setSelectedCategory(cat)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-[var(--color-bg-subtle)] active:scale-[0.99] transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] text-[var(--color-primary)] shrink-0">
                    {cat.isFixedBills ? (
                      <Receipt className="h-4 w-4" />
                    ) : cat.isSavings ? (
                      <PiggyBank className="h-4 w-4 text-[var(--color-income)]" />
                    ) : (
                      <CategoryIconRenderer icon={cat.icon} size={16} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                      {label}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)] amount-display truncate">
                      {cat.isExcludedFromExpenseTracking
                        ? formatVnd(cat.actualSpentVnd)
                        : `${formatVnd(spentOrPaid)} / ${formatVnd(cat.allocatedVnd)}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-xs font-bold amount-display ${remainingTone}`}>
                    {remainingDisplay}
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" />
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Financial Summary Detail Modal */}
      <BudgetSummaryDetailModal
        isOpen={isSummaryOpen}
        onClose={() => setIsSummaryOpen(false)}
        summary={overview}
        periodLabel={periodStr}
      />

      {/* Category & Bucket Detail Modal */}
      <BudgetCategoryDetailModal
        isOpen={Boolean(selectedCategory)}
        onClose={() => setSelectedCategory(null)}
        category={selectedCategory}
        transactions={transactions}
      />
    </>
  )
}
