import React from 'react'
import { useTranslation } from 'react-i18next'
import { BarChart3 } from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import { CategoryIconRenderer } from '@/components/ui/CategoryIconRenderer'
import type { HistoricalFinancialSummary } from '../historicalBudgetService'

export interface HistoricalSpendingAnalysisSectionProps {
  summary: HistoricalFinancialSummary
}

export const HistoricalSpendingAnalysisSection: React.FC<HistoricalSpendingAnalysisSectionProps> = ({
  summary,
}) => {
  const { t } = useTranslation()

  return (
    <section
      data-testid="historical-spending-analysis"
      className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 sm:p-5 shadow-2xs space-y-4 transition-colors"
    >
      {/* Header + Total Actual Spending */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--color-expense-soft)] text-[var(--color-expense)] shrink-0">
            <BarChart3 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[var(--color-text-primary)] truncate">
              {t('reports.spendingAnalysisTitle', 'Phân Tích Chi Tiêu Thực Tế')}
            </h2>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">
              {t('reports.spendingAnalysisSubtitle', 'So sánh ngân sách phân bổ và chi tiêu thực tế')}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
            {t('reports.totalActualSpending', 'Tổng Thực Chi')}
          </span>
          <span
            data-testid="historical-total-actual-spending"
            className="text-sm sm:text-base font-extrabold amount-display text-[var(--color-expense)]"
          >
            {formatVnd(summary.totalActualSpendingVnd)}
          </span>
        </div>
      </div>

      {/* Category Budget vs Actual Bars */}
      <div className="space-y-3">
        {summary.spendingAnalysis.map((row) => {
          const isOver = row.allocatedVnd > 0 && row.actualSpentVnd > row.allocatedVnd
          const widthPct = Math.min(100, Math.max(0, row.utilizationPercent))
          return (
            <div key={row.categoryId} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--color-bg-subtle)] shrink-0 text-[var(--color-primary)]">
                    <CategoryIconRenderer icon={row.icon} size={14} />
                  </span>
                  <span className="font-semibold text-[var(--color-text-primary)] truncate">
                    {row.name}
                  </span>
                  {row.isExcluded && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 shrink-0">
                      {t('transactions.excludedBadge', 'Tách riêng')}
                    </span>
                  )}
                </div>

                <div className="text-right shrink-0 amount-display">
                  <span
                    className={`font-bold ${
                      isOver ? 'text-[var(--color-expense)]' : 'text-[var(--color-text-primary)]'
                    }`}
                  >
                    {formatVnd(row.actualSpentVnd)}
                  </span>
                  {row.allocatedVnd > 0 && (
                    <span className="text-[11px] text-[var(--color-text-muted)]">
                      {' / '}
                      {formatVnd(row.allocatedVnd)} ({row.utilizationPercent}%)
                    </span>
                  )}
                </div>
              </div>

              {row.allocatedVnd > 0 && (
                <div className="h-2 w-full rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isOver
                        ? 'bg-[var(--color-expense)]'
                        : row.utilizationPercent > 85
                          ? 'bg-[var(--color-warning)]'
                          : 'bg-[var(--color-primary)]'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
