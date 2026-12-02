import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Scale } from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import { SummaryMetricTile } from '@/components/ui/SummaryMetricTile'
import { BudgetSummaryDetailModal } from '@/components/ui/BudgetSummaryDetailModal'
import type { HistoricalFinancialSummary } from '../historicalBudgetService'

export interface HistoricalFinancialSummaryCardProps {
  summary: HistoricalFinancialSummary
  periodLabel?: string
}

export const HistoricalFinancialSummaryCard: React.FC<HistoricalFinancialSummaryCardProps> = ({
  summary,
  periodLabel,
}) => {
  const { t } = useTranslation()
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  const formatSignedVnd = (val: number) =>
    val < 0 ? `-${formatVnd(Math.abs(val))}` : formatVnd(val)

  return (
    <>
      <section
        data-testid="historical-financial-summary"
        className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 sm:p-5 shadow-2xs space-y-3 transition-colors"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-income-soft)] text-[var(--color-income)] shrink-0">
              <Scale className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-bold text-[var(--color-text-primary)] truncate">
              {t('reports.historicalSummaryTitle', 'Tổng Quan Tài Chính')}
            </h2>
          </div>

          {summary.isOverride && (
            <span
              data-testid="historical-override-badge"
              className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--color-warning-soft)] text-[var(--color-warning)] shrink-0"
            >
              {t('reports.monthOverrideBadge', 'Tùy chỉnh')}
            </span>
          )}
        </div>

        {/* Minimalist 2x2 Summary Grid (Click any tile for calculation breakdown modal) */}
        <div className="grid grid-cols-2 gap-2.5">
          <SummaryMetricTile
            label={t('reports.historicalIncome', 'Thu Nhập Tháng')}
            amount={formatVnd(summary.monthlyIncomeVnd)}
            testId="historical-summary-income"
            onClick={() => setIsDetailOpen(true)}
          />
          <SummaryMetricTile
            label={t('reports.totalAllocated', 'Tổng Phân Bổ')}
            amount={formatVnd(summary.totalAllocatedVnd)}
            badge={`${summary.allocationPercentOfIncome}%`}
            testId="historical-summary-allocated"
            onClick={() => setIsDetailOpen(true)}
          />
          <SummaryMetricTile
            label={t('reports.totalActualSpending', 'Tổng Thực Chi')}
            amount={formatVnd(summary.totalActualSpendingVnd)}
            tone="expense"
            testId="historical-total-actual-spending"
            onClick={() => setIsDetailOpen(true)}
          />
          <SummaryMetricTile
            label={t('reports.remainingBalance', 'Số Dư Còn Lại')}
            amount={formatSignedVnd(summary.remainingBalanceVnd)}
            tone={
              summary.remainingBalanceVnd < 0
                ? 'expense'
                : summary.remainingBalanceVnd > 0
                  ? 'income'
                  : 'default'
            }
            testId="historical-summary-remaining"
            onClick={() => setIsDetailOpen(true)}
          />
        </div>
      </section>

      <BudgetSummaryDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        summary={summary}
        periodLabel={periodLabel}
      />
    </>
  )
}
