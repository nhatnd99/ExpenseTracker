import React from 'react'
import { useTranslation } from 'react-i18next'
import { Edit3 } from 'lucide-react'
import { formatVnd, formatTime } from '@/services/dateService'
import { CategoryIconRenderer } from '@/components/ui/CategoryIconRenderer'
import type { EnrichedTransaction } from '../transactionService'

export interface ExpenseItemProps {
  expense: EnrichedTransaction
  onClick?: (expense: EnrichedTransaction) => void
  showEditIcon?: boolean
  className?: string
}

export const ExpenseItem: React.FC<ExpenseItemProps> = ({
  expense,
  onClick,
  showEditIcon = false,
  className = '',
}) => {
  const { t } = useTranslation()
  const formattedTime = formatTime(expense.transactionDate || expense.createdAt)

  return (
    <div
      onClick={() => onClick?.(expense)}
      className={`flex items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-3.5 py-3 shadow-2xs transition-all hover:border-[var(--color-primary)] active:scale-[0.99] cursor-pointer w-full box-border ${className}`}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          onClick?.(expense)
        }
      }}
    >
      {/* Left section: Icon + Label + Essential Date/Note */}
      <div className="flex items-center min-w-0 flex-1">
        <div className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-xl bg-[var(--color-bg-subtle)] text-[var(--color-primary)]">
          <CategoryIconRenderer icon={expense.categoryIcon} size={18} />
        </div>

        <div className="flex-1 ml-3 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
              {expense.categoryName}
            </p>
            {expense.isExcludedFromDaily && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--color-primary-soft)] text-[var(--color-primary)] shrink-0">
                {t('transactions.excludedShortBadge', 'Hóa đơn')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] min-w-0">
            {formattedTime && (
              <span className="font-mono text-[11px] text-[var(--color-text-muted)] shrink-0">
                {formattedTime}
              </span>
            )}
            {formattedTime && expense.description && <span className="opacity-40 shrink-0">•</span>}
            {expense.description ? (
              <span className="truncate">{expense.description}</span>
            ) : (
              !formattedTime && <span className="truncate font-mono text-[11px]">{expense.date}</span>
            )}
          </div>
        </div>
      </div>

      {/* Right section: Amount */}
      <div className="flex items-center gap-2 flex-shrink-0 pl-2">
        <span
          className={`text-sm font-bold amount-display ${
            expense.type === 'income' ? 'text-[var(--color-income)]' : 'text-[var(--color-expense)]'
          }`}
        >
          {expense.type === 'income' ? '+' : '-'}
          {formatVnd(expense.amountVnd)}
        </span>
        {showEditIcon && (
          <div className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--color-text-muted)]">
            <Edit3 className="h-3.5 w-3.5" />
          </div>
        )}
      </div>
    </div>
  )
}

