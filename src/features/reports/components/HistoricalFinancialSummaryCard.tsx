import React from 'react'
import { useTranslation } from 'react-i18next'
import { Coins, Layers, Wallet, Scale } from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import type { HistoricalFinancialSummary } from '../historicalBudgetService'

export interface HistoricalFinancialSummaryCardProps {
  summary: HistoricalFinancialSummary
}

export const HistoricalFinancialSummaryCard: React.FC<HistoricalFinancialSummaryCardProps> = ({
  summary,
}) => {
  const { t } = useTranslation()

  const formatSignedVnd = (val: number) => {
    if (val < 0) return `-${formatVnd(Math.abs(val))}`
    if (val > 0) return `+${formatVnd(val)}`
    return formatVnd(0)
  }

  return (
    <section
      data-testid="historical-financial-summary"
      className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 sm:p-5 shadow-2xs space-y-4 transition-colors"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--color-income-soft)] text-[var(--color-income)] shrink-0">
            <Scale className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[var(--color-text-primary)] truncate">
              {t('reports.historicalSummaryTitle', 'Tổng Quan Tài Chính Chu Kỳ')}
            </h2>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">
              {t('reports.historicalSummarySubtitle', 'Thu nhập, tổng phân bổ & số dư thực tế cuối kỳ')}
            </p>
          </div>
        </div>

        {summary.isOverride && (
          <span
            data-testid="historical-override-badge"
            className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 shrink-0"
          >
            {t('reports.monthOverrideBadge', 'Tùy chỉnh riêng kỳ này')}
          </span>
        )}
      </div>

      {/* 3 Primary Financial Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* Monthly Income */}
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3.5 space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
            <Coins className="h-3.5 w-3.5 text-[var(--color-income)] shrink-0" />
            <span className="truncate">{t('reports.historicalIncome', 'Thu Nhập Tháng')}</span>
          </div>
          <p
            data-testid="historical-summary-income"
            className="text-base sm:text-lg font-extrabold amount-display text-[var(--color-text-primary)] break-words"
          >
            {formatVnd(summary.monthlyIncomeVnd)}
          </p>
        </div>

        {/* Total Budget Allocation */}
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3.5 space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
            <span className="flex items-center gap-1.5 min-w-0">
              <Layers className="h-3.5 w-3.5 text-[var(--color-primary)] shrink-0" />
              <span className="truncate">{t('reports.totalAllocated', 'Tổng Phân Bổ')}</span>
            </span>
            <span className="text-[10px] font-bold text-[var(--color-primary)] shrink-0">
              {summary.totalAllocatedPercent}%
            </span>
          </div>
          <p
            data-testid="historical-summary-allocated"
            className="text-base sm:text-lg font-extrabold amount-display text-[var(--color-text-primary)] break-words"
          >
            {formatVnd(summary.totalAllocatedVnd)}
          </p>
        </div>

        {/* Remaining Balance */}
        <div
          className={`rounded-2xl border p-3.5 space-y-1 min-w-0 ${
            summary.remainingBalanceVnd < 0
              ? 'border-[var(--color-expense-border)] bg-[var(--color-expense-soft)]'
              : summary.remainingBalanceVnd > 0
                ? 'border-[var(--color-income-border)] bg-[var(--color-income-soft)]'
                : 'border-[var(--color-border)] bg-[var(--color-bg-subtle)]'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
            <Wallet className="h-3.5 w-3.5 text-[var(--color-income)] shrink-0" />
            <span className="truncate">{t('reports.remainingBalance', 'Số Dư Còn Lại')}</span>
          </div>
          <p
            data-testid="historical-summary-remaining"
            className={`text-base sm:text-lg font-extrabold amount-display break-words ${
              summary.remainingBalanceVnd < 0
                ? 'text-[var(--color-expense)]'
                : summary.remainingBalanceVnd > 0
                  ? 'text-[var(--color-income)]'
                  : 'text-[var(--color-text-primary)]'
            }`}
          >
            {summary.remainingBalanceVnd < 0
              ? `-${formatVnd(Math.abs(summary.remainingBalanceVnd))}`
              : formatVnd(summary.remainingBalanceVnd)}
          </p>
        </div>
      </div>

      {/* Transparent Formula Calculation Breakdown */}
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)]/70 p-3.5 space-y-2 text-xs">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
          {t('reports.balanceFormulaTitle', 'Chi tiết cách tính số dư còn lại')}
        </p>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--color-text-secondary)]">
              1. {t('reports.remainingDailyFormula', 'Dư ngân sách chi tiêu hàng ngày')} (
              {formatVnd(summary.dailyExpensesAllocatedVnd)} − {formatVnd(summary.actualDailyExpensesSpentVnd)})
            </span>
            <span
              data-testid="historical-remaining-daily-budget"
              className={`font-bold amount-display shrink-0 ${
                summary.remainingDailyBudgetVnd < 0
                  ? 'text-[var(--color-expense)]'
                  : 'text-[var(--color-income)]'
              }`}
            >
              {formatSignedVnd(summary.remainingDailyBudgetVnd)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--color-border)]/60">
            <span className="text-[var(--color-text-secondary)]">
              2. {t('reports.finalBalanceFormula', 'Thu nhập − Tổng phân bổ + Dư chi tiêu ngày')} (
              {formatVnd(summary.monthlyIncomeVnd)} − {formatVnd(summary.totalAllocatedVnd)}{' '}
              {summary.remainingDailyBudgetVnd >= 0
                ? `+ ${formatVnd(summary.remainingDailyBudgetVnd)}`
                : `− ${formatVnd(Math.abs(summary.remainingDailyBudgetVnd))}`}
              )
            </span>
            <span
              className={`font-extrabold amount-display shrink-0 ${
                summary.remainingBalanceVnd < 0
                  ? 'text-[var(--color-expense)]'
                  : summary.remainingBalanceVnd > 0
                    ? 'text-[var(--color-income)]'
                    : 'text-[var(--color-text-primary)]'
              }`}
            >
              {summary.remainingBalanceVnd < 0
                ? `-${formatVnd(Math.abs(summary.remainingBalanceVnd))}`
                : formatVnd(summary.remainingBalanceVnd)}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
