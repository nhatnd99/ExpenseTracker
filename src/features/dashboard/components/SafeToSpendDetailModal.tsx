import React from 'react'
import { useTranslation } from 'react-i18next'
import { Sparkles } from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import { DetailModal } from '@/components/ui/DetailModal'
import { SummaryMetricTile } from '@/components/ui/SummaryMetricTile'
import { CategoryIconRenderer } from '@/components/ui/CategoryIconRenderer'
import type { DynamicBudgetResult } from '@/domain/dynamicBudgetCalculator'
import type { Transaction } from '@/types/models'

export interface SafeToSpendDetailModalProps {
  isOpen: boolean
  onClose: () => void
  dynamicBudget: DynamicBudgetResult
  todaySpent: number
  startOfDayAllowance: number
  todayStr: string
  transactions: Transaction[]
}

export const SafeToSpendDetailModal: React.FC<SafeToSpendDetailModalProps> = ({
  isOpen,
  onClose,
  dynamicBudget,
  todaySpent,
  startOfDayAllowance,
  todayStr,
  transactions,
}) => {
  const { t } = useTranslation()

  const todayDailyTxs = transactions.filter(
    (tx) => tx.date === todayStr && tx.type !== 'income' && !tx.isExcludedFromDaily,
  )

  return (
    <DetailModal
      isOpen={isOpen}
      onClose={onClose}
      testId="safe-to-spend-detail-modal"
      title={t('dashboard.safeToSpendToday', 'Hôm nay bạn có thể tiêu')}
      heroAmount={
        <p className="text-xl font-bold amount-display text-[var(--color-primary)]">
          {formatVnd(dynamicBudget.todayLimit)}
        </p>
      }
      headerIcon={<Sparkles className="h-4 w-4 text-[var(--color-primary)]" />}
    >
      {/* Core Daily Metrics */}
      <div className="grid grid-cols-2 gap-2.5">
        <SummaryMetricTile
          label={t('dashboard.dailyAllowanceLabel', 'Hạn mức ngày')}
          amount={formatVnd(startOfDayAllowance)}
        />
        <SummaryMetricTile
          label={t('dashboard.todaySpent', 'Hôm Nay Đã Tiêu')}
          amount={formatVnd(todaySpent)}
          tone="expense"
        />
        <SummaryMetricTile
          label={t('dashboard.remainingMonthBudget', 'Quỹ Tháng Còn Lại')}
          amount={formatVnd(Math.max(0, dynamicBudget.remainingBudget))}
          tone={dynamicBudget.remainingBudget <= 0 ? 'expense' : 'income'}
        />
        <SummaryMetricTile
          label={t('dashboard.remainingDays', 'Số Ngày Còn Lại')}
          amount={`${dynamicBudget.remainingDays} ${t('common.days', 'ngày')}`}
        />
      </div>

      {/* Safe-to-Spend Calculation Breakdown */}
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3.5 space-y-2 text-xs">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          {t('dashboard.safeToSpendCalculation', 'Chi tiết tính toán')}
        </p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[var(--color-text-secondary)]">
            {t('plan.cat_expenses', 'Chi Tiêu Hàng Ngày')}
          </span>
          <span className="font-bold amount-display text-[var(--color-text-primary)]">
            {formatVnd(dynamicBudget.baseBudget)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[var(--color-text-secondary)]">
            {t('reports.spent', 'Đã chi')} ({dynamicBudget.passedDays}/{dynamicBudget.totalDays}{' '}
            {t('common.days', 'ngày')})
          </span>
          <span className="font-bold amount-display text-[var(--color-expense)]">
            -{formatVnd(dynamicBudget.spentToDate)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-border)]">
          <span className="font-semibold text-[var(--color-text-primary)]">
            {t('dashboard.safeToSpendToday', 'Hôm nay bạn có thể tiêu')}
          </span>
          <span className="font-bold amount-display text-[var(--color-primary)]">
            {formatVnd(dynamicBudget.todayLimit)}
          </span>
        </div>
      </div>

      {/* Today's Daily Spending History */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[var(--color-text-secondary)]">
          {t('transactions.today', 'Hôm nay')} ({todayDailyTxs.length})
        </p>
        {todayDailyTxs.length > 0 ? (
          <div className="space-y-1.5">
            {todayDailyTxs.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <CategoryIconRenderer
                    icon={(tx as { categoryIcon?: string }).categoryIcon || '💸'}
                    size={14}
                  />
                  <span className="font-medium text-[var(--color-text-primary)] truncate">
                    {tx.description || (tx as { categoryName?: string }).categoryName || tx.date}
                  </span>
                </div>
                <span className="font-bold amount-display text-[var(--color-expense)] shrink-0">
                  -{formatVnd(tx.amountVnd)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--color-text-muted)]">
            {t('transactions.noTransactionsForDay', 'Chưa có khoản chi nào trong ngày này')}
          </p>
        )}
      </div>
    </DetailModal>
  )
}
