import React from 'react'
import { useTranslation } from 'react-i18next'
import { Scale } from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import { DetailModal } from './DetailModal'
import { SummaryMetricTile } from './SummaryMetricTile'
import type { HistoricalFinancialSummary } from '@/features/reports/historicalBudgetService'

export interface BudgetSummaryDetailModalProps {
  isOpen: boolean
  onClose: () => void
  summary: HistoricalFinancialSummary
  periodLabel?: string
}

export const BudgetSummaryDetailModal: React.FC<BudgetSummaryDetailModalProps> = ({
  isOpen,
  onClose,
  summary,
  periodLabel,
}) => {
  const { t } = useTranslation()

  const formatSignedVnd = (val: number) =>
    val < 0 ? `-${formatVnd(Math.abs(val))}` : formatVnd(val)

  return (
    <DetailModal
      isOpen={isOpen}
      onClose={onClose}
      testId="budget-summary-detail-modal"
      title={t('reports.historicalSummaryTitle', 'Tổng Quan Tài Chính')}
      subtitle={periodLabel}
      headerIcon={<Scale className="h-4 w-4 text-[var(--color-primary)]" />}
    >
      {/* Core Totals */}
      <div className="grid grid-cols-2 gap-2.5">
        <SummaryMetricTile
          label={t('dashboard.totalMonthlyIncome', 'Thu Nhập Tháng')}
          amount={formatVnd(summary.monthlyIncomeVnd)}
        />
        <SummaryMetricTile
          label={t('dashboard.totalAllocatedBudget', 'Tổng Phân Bổ')}
          amount={formatVnd(summary.totalAllocatedVnd)}
          badge={`${summary.allocationPercentOfIncome}%`}
        />
        <SummaryMetricTile
          label={t('dashboard.actualSpendingLabel', 'Tổng Thực Chi')}
          amount={formatVnd(summary.totalActualSpendingVnd)}
          tone="expense"
          badge={`${summary.spendingPercentOfAllocated}%`}
        />
        <SummaryMetricTile
          label={t('dashboard.totalAvailableBalance', 'Số Dư Khả Dụng')}
          amount={formatSignedVnd(summary.remainingBalanceVnd)}
          tone={
            summary.remainingBalanceVnd < 0
              ? 'expense'
              : summary.remainingBalanceVnd > 0
                ? 'income'
                : 'default'
          }
        />
      </div>

      {/* Balance Calculation Breakdown */}
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3.5 space-y-2 text-xs">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          {t('reports.balanceFormulaTitle', 'Chi tiết số dư còn lại')}
        </p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[var(--color-text-secondary)]">
            {t('dashboard.unallocatedAmount', 'Thu nhập chưa phân bổ')}
          </span>
          <span
            className={`font-bold amount-display ${
              summary.unallocatedAmountVnd < 0 ? 'text-[var(--color-expense)]' : 'text-[var(--color-text-primary)]'
            }`}
          >
            {formatSignedVnd(summary.unallocatedAmountVnd)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[var(--color-text-secondary)]">
            {t('dashboard.unusedDailyBudget', 'Dư chi tiêu hàng ngày')}
          </span>
          <span
            className={`font-bold amount-display ${
              summary.remainingDailyBudgetVnd < 0 ? 'text-[var(--color-expense)]' : 'text-[var(--color-income)]'
            }`}
          >
            {formatSignedVnd(summary.remainingDailyBudgetVnd)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-border)]">
          <span className="font-semibold text-[var(--color-text-primary)]">
            {t('dashboard.totalAvailableBalance', 'Số Dư Khả Dụng')}
          </span>
          <span
            className={`font-bold amount-display ${
              summary.remainingBalanceVnd < 0
                ? 'text-[var(--color-expense)]'
                : summary.remainingBalanceVnd > 0
                  ? 'text-[var(--color-income)]'
                  : 'text-[var(--color-text-primary)]'
            }`}
          >
            {formatSignedVnd(summary.remainingBalanceVnd)}
          </span>
        </div>
      </div>

      {/* Category Distribution */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[var(--color-text-secondary)]">
          {t('dashboard.allocationOverviewTitle', 'Phân Bố Ngân Sách')}
        </p>
        <div className="space-y-1.5">
          {summary.categories.map((cat) => (
            <div
              key={cat.categoryId}
              className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2 text-xs"
            >
              <span className="font-medium text-[var(--color-text-primary)] truncate">
                {cat.categoryId === 'cat-expenses'
                  ? t('plan.cat_expenses', 'Chi Tiêu Hàng Ngày')
                  : cat.isFixedBills
                    ? t('plan.cat_fixed', 'Hóa Đơn Cố Định')
                    : cat.isSavings
                      ? t('plan.cat_savings', 'Tiết Kiệm')
                      : cat.name}
              </span>
              <span className="font-bold amount-display text-[var(--color-text-primary)] shrink-0">
                {cat.allocationPercent}% · {formatVnd(cat.allocatedVnd)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </DetailModal>
  )
}
