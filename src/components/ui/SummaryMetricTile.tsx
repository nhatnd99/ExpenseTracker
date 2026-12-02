import React from 'react'

export type MetricTone = 'default' | 'income' | 'expense' | 'primary' | 'warning'

export interface SummaryMetricTileProps {
  label: string
  amount: string
  badge?: string
  tone?: MetricTone
  onClick?: () => void
  testId?: string
}

const TONE_VALUE_CLASS: Record<MetricTone, string> = {
  default: 'text-[var(--color-text-primary)]',
  income: 'text-[var(--color-income)]',
  expense: 'text-[var(--color-expense)]',
  primary: 'text-[var(--color-primary)]',
  warning: 'text-[var(--color-warning)]',
}

const TONE_BOX_CLASS: Record<MetricTone, string> = {
  default: 'border-[var(--color-border)] bg-[var(--color-bg-subtle)]',
  income: 'border-[var(--color-income-border)] bg-[var(--color-income-soft)]',
  expense: 'border-[var(--color-expense-border)] bg-[var(--color-expense-soft)]',
  primary: 'border-[var(--color-border)] bg-[var(--color-bg-subtle)]',
  warning: 'border-amber-500/30 bg-[var(--color-warning-soft)]',
}

export const SummaryMetricTile: React.FC<SummaryMetricTileProps> = ({
  label,
  amount,
  badge,
  tone = 'default',
  onClick,
  testId,
}) => {
  const baseClass = `rounded-2xl border p-3 space-y-1 min-w-0 text-left w-full box-border ${TONE_BOX_CLASS[tone]}`
  const content = (
    <>
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[11px] font-medium text-[var(--color-text-muted)] truncate">
          {label}
        </span>
        {badge && (
          <span className="text-[10px] font-semibold text-[var(--color-text-secondary)] shrink-0">
            {badge}
          </span>
        )}
      </div>
      <p
        data-testid={testId}
        className={`text-sm sm:text-base font-bold amount-display leading-tight break-words ${TONE_VALUE_CLASS[tone]}`}
      >
        {amount}
      </p>
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseClass} hover:border-[var(--color-primary)] active:scale-[0.99] transition-all cursor-pointer`}
      >
        {content}
      </button>
    )
  }

  return <div className={baseClass}>{content}</div>
}
