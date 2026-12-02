import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Coins, Receipt, PiggyBank, Pencil, ChevronRight, Wallet } from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import { CategoryIconRenderer } from '@/components/ui/CategoryIconRenderer'
import { BudgetCategoryDetailModal } from '@/components/ui/BudgetCategoryDetailModal'
import type {
  CategoryBudgetAllocationDetail,
  HistoricalFinancialSummary,
} from '../historicalBudgetService'
import type { EnrichedTransaction } from '@/features/transactions/transactionService'

export interface HistoricalBudgetPlanSectionProps {
  summary: HistoricalFinancialSummary
  transactions?: EnrichedTransaction[]
  onEditHistoricalBudget: () => void
}

export const HistoricalBudgetPlanSection: React.FC<HistoricalBudgetPlanSectionProps> = ({
  summary,
  transactions = [],
  onEditHistoricalBudget,
}) => {
  const { t } = useTranslation()
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryBudgetAllocationDetail | null>(null)

  return (
    <>
      <section
        data-testid="historical-budget-plan"
        className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 sm:p-5 shadow-2xs space-y-3.5 transition-colors"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-income-soft)] text-[var(--color-income)] shrink-0">
              <Coins className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold text-[var(--color-text-primary)] truncate">
              {t('plan.title', 'Kế Hoạch Ngân Sách')}
            </h2>
          </div>

          <button
            type="button"
            data-testid="edit-historical-budget-btn"
            onClick={onEditHistoricalBudget}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] hover:border-[var(--color-primary)] transition-all cursor-pointer shrink-0"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{t('common.edit', 'Sửa')}</span>
          </button>
        </div>

        {/* Compact Daily Limit Row */}
        <div className="rounded-2xl border border-[var(--color-income-border)] bg-[var(--color-income-soft)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5 truncate">
            <Wallet className="h-4 w-4 text-[var(--color-income)] shrink-0" />
            <span className="truncate">{t('plan.calculatedDaily', 'Hạn Mức Chi Tiêu Mỗi Ngày')}</span>
          </span>
          <span
            data-testid="historical-calculated-daily-budget"
            className="text-sm font-bold amount-display text-[var(--color-income)] shrink-0"
          >
            {formatVnd(summary.calculatedDailyBudgetVnd)}
          </span>
        </div>

        {/* Compact Dynamic Category Rows (Click to inspect full breakdown, buckets & transactions) */}
        <div className="divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)]/50 overflow-hidden">
          {summary.categories.map((cat) => {
            const label =
              cat.categoryId === 'cat-expenses'
                ? t('plan.cat_expenses', 'Chi Tiêu Hàng Ngày')
                : cat.isFixedBills
                  ? t('plan.cat_fixed', 'Hóa Đơn Cố Định')
                  : cat.isSavings
                    ? t('plan.cat_savings', 'Tiết Kiệm')
                    : cat.name

            const primaryAmount = cat.isSavings
              ? cat.allocatedVnd
              : cat.isFixedBills
                ? (cat.paidBillsVnd ?? 0)
                : cat.actualSpentVnd

            const rightSubLabel = cat.isSavings
              ? `${cat.allocationPercent}%`
              : cat.isExcludedFromExpenseTracking
                ? t('transactions.excludedBadge', 'Tách riêng')
                : `${cat.spendingProgressPercent}%`

            return (
              <button
                key={cat.categoryId}
                type="button"
                data-testid={`historical-cat-row-${cat.categoryId}`}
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
                    {!cat.isSavings && !cat.isExcludedFromExpenseTracking && (
                      <p className="text-[11px] text-[var(--color-text-muted)] amount-display truncate">
                        {formatVnd(cat.allocatedVnd)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 text-right">
                  <div>
                    <p
                      className={`text-xs font-bold amount-display ${
                        cat.isSavings
                          ? 'text-[var(--color-income)]'
                          : 'text-[var(--color-text-primary)]'
                      }`}
                    >
                      {formatVnd(primaryAmount)}
                    </p>
                    <p className="text-[10px] font-medium text-[var(--color-text-muted)]">
                      {rightSubLabel}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" />
                </div>
              </button>
            )
          })}
        </div>
      </section>

      <BudgetCategoryDetailModal
        isOpen={Boolean(selectedCategory)}
        onClose={() => setSelectedCategory(null)}
        category={selectedCategory}
        transactions={transactions}
      />
    </>
  )
}
