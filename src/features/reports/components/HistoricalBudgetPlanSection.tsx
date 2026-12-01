import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Coins,
  Wallet,
  Lock,
  Receipt,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  CircleDashed,
  PiggyBank,
  Pencil,
  Layers,
} from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import { CategoryIconRenderer } from '@/components/ui/CategoryIconRenderer'
import type { HistoricalFinancialSummary } from '../historicalBudgetService'

export interface HistoricalBudgetPlanSectionProps {
  summary: HistoricalFinancialSummary
  onEditHistoricalBudget: () => void
}

export const HistoricalBudgetPlanSection: React.FC<HistoricalBudgetPlanSectionProps> = ({
  summary,
  onEditHistoricalBudget,
}) => {
  const { t } = useTranslation()
  const [expandedFixedBills, setExpandedFixedBills] = useState<boolean>(false)
  const [expandedCustomIds, setExpandedCustomIds] = useState<Record<string, boolean>>({})

  const toggleCustomBucket = (id: string) => {
    setExpandedCustomIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <section
      data-testid="historical-budget-plan"
      className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 sm:p-5 shadow-2xs space-y-4 transition-colors"
    >
      {/* Header matching Settings -> Monthly Budget Plan */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--color-income-soft)] text-[var(--color-income)] shrink-0">
            <Coins className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[var(--color-text-primary)] leading-tight truncate">
              {t('plan.title', 'Kế Hoạch Ngân Sách')}
            </h2>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              {t('reports.historicalReadOnlyNote', 'Cấu hình đã lưu cho chu kỳ này (chỉ xem)')}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="edit-historical-budget-btn"
          onClick={onEditHistoricalBudget}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-xs font-bold text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] hover:border-[var(--color-primary)] active:scale-95 transition-all cursor-pointer shrink-0"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>{t('reports.editHistoricalBudget', 'Sửa ngân sách kỳ này')}</span>
        </button>
      </div>

      {/* Monthly Income (Read-only display) */}
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-4 py-3 flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
          {t('reports.historicalIncome', 'Thu Nhập Tháng')}
        </span>
        <span className="text-base sm:text-lg font-extrabold amount-display text-[var(--color-text-primary)]">
          {formatVnd(summary.monthlyIncomeVnd)}
        </span>
      </div>

      {/* Calculated Daily Spending Budget Callout */}
      <div className="rounded-2xl border border-[var(--color-income-border)] bg-[var(--color-income-soft)] p-3.5 text-xs space-y-1 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-[var(--color-text-primary)] flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-[var(--color-income)] shrink-0" />
            <span>{t('plan.calculatedDaily', 'Hạn Mức Chi Tiêu Mỗi Ngày')}:</span>
          </span>
          <span
            data-testid="historical-calculated-daily-budget"
            className="text-lg sm:text-xl font-extrabold amount-display text-[var(--color-income)] shrink-0"
          >
            {formatVnd(summary.calculatedDailyBudgetVnd)}
          </span>
        </div>
        <p className="text-[11px] text-[var(--color-text-muted)]">
          {t('reports.dailyBudgetCycleInfo', {
            days: summary.cycle.totalDays,
            defaultValue: `Tính theo chu kỳ ${summary.cycle.totalDays} ngày`,
          })}
        </p>
      </div>

      {/* Budget Categories Dynamic List */}
      <div className="space-y-3">
        {summary.categories.map((cat) => {
          // 1. Daily Expenses
          if (cat.categoryId === 'cat-expenses') {
            return (
              <div
                key={cat.categoryId}
                data-testid="historical-cat-card-cat-expenses"
                className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Lock className="h-3.5 w-3.5 text-[var(--color-text-muted)] shrink-0" />
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--color-bg-surface)] text-sm shadow-2xs shrink-0 text-[var(--color-primary)]">
                      <CategoryIconRenderer icon={cat.icon} size={16} />
                    </span>
                    <span className="font-bold text-xs text-[var(--color-text-primary)] truncate">
                      {t('plan.cat_expenses', 'Chi Tiêu Hàng Ngày (Daily Expenses)')}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] text-xs font-extrabold text-[var(--color-primary)] shrink-0">
                    {cat.allocationPercent}%
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--color-border)]/60 text-[11px]">
                  <div className="min-w-0">
                    <span className="block text-[var(--color-text-muted)]">{t('reports.allocatedLabel', 'Phân bổ')}</span>
                    <span className="font-bold text-[var(--color-text-primary)] amount-display">
                      {formatVnd(cat.allocatedVnd)}
                    </span>
                  </div>
                  <div className="min-w-0 text-center">
                    <span className="block text-[var(--color-text-muted)]">{t('reports.spent', 'Đã chi')}</span>
                    <span className="font-bold text-[var(--color-expense)] amount-display">
                      {formatVnd(cat.actualSpentVnd)}
                    </span>
                  </div>
                  <div className="min-w-0 text-right">
                    <span className="block text-[var(--color-text-muted)]">{t('reports.remaining', 'Còn lại')}</span>
                    <span
                      className={`font-bold amount-display ${
                        cat.remainingVnd < 0 ? 'text-[var(--color-expense)]' : 'text-[var(--color-income)]'
                      }`}
                    >
                      {cat.remainingVnd < 0
                        ? `-${formatVnd(Math.abs(cat.remainingVnd))}`
                        : formatVnd(cat.remainingVnd)}
                    </span>
                  </div>
                </div>
              </div>
            )
          }

          // 2. Fixed Bills (with expandable payment buckets)
          if (cat.isFixedBills) {
            const billCount = cat.billBuckets?.length ?? 0
            return (
              <div
                key={cat.categoryId}
                data-testid="historical-cat-card-cat-fixed"
                className="rounded-2xl border-2 border-[var(--color-primary)]/25 bg-[var(--color-bg-surface)] p-3.5 space-y-2.5 shadow-2xs"
              >
                <button
                  type="button"
                  data-testid="historical-fixed-bills-toggle"
                  onClick={() => setExpandedFixedBills((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Lock className="h-3.5 w-3.5 text-[var(--color-text-muted)] shrink-0" />
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-sm shrink-0 text-[var(--color-primary)]">
                      <Receipt className="h-4 w-4" />
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0 flex-1 flex-wrap">
                      <span className="font-bold text-xs text-[var(--color-text-primary)]">
                        {t('plan.cat_fixed', 'Hóa Đơn Cố Định (Fixed Bills)')}
                      </span>
                      <span className="text-[10px] font-semibold text-[var(--color-primary)] bg-[var(--color-primary-soft)] px-1.5 py-0.5 rounded-md border border-[var(--color-primary)]/20 inline-flex items-center gap-0.5">
                        {expandedFixedBills ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                        <span>{billCount} {t('settings.billsCountUnit', 'khoản')}</span>
                      </span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] text-xs font-extrabold text-[var(--color-primary)] shrink-0">
                    {cat.allocationPercent}%
                  </span>
                </button>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--color-border)]/60 text-[11px]">
                  <div className="min-w-0">
                    <span className="block text-[var(--color-text-muted)]">{t('reports.allocatedLabel', 'Phân bổ')}</span>
                    <span className="font-bold text-[var(--color-text-primary)] amount-display">
                      {formatVnd(cat.allocatedVnd)}
                    </span>
                  </div>
                  <div className="min-w-0 text-center">
                    <span className="block text-[var(--color-text-muted)]">{t('reports.paidBillsLabel', 'Đã thanh toán')}</span>
                    <span className="font-bold text-[var(--color-expense)] amount-display">
                      {formatVnd(cat.paidBillsVnd ?? 0)}
                    </span>
                  </div>
                  <div className="min-w-0 text-right">
                    <span className="block text-[var(--color-text-muted)]">{t('reports.unpaidBillsLabel', 'Chưa thanh toán')}</span>
                    <span className="font-bold text-[var(--color-text-secondary)] amount-display">
                      {formatVnd(cat.unpaidBillsVnd ?? 0)}
                    </span>
                  </div>
                </div>

                {/* Expandable Fixed Bills Buckets */}
                {expandedFixedBills && (
                  <div
                    data-testid="historical-fixed-bills-buckets"
                    className="pt-2 border-t border-[var(--color-border)]/60 space-y-1.5"
                  >
                    {cat.billBuckets && cat.billBuckets.length > 0 ? (
                      cat.billBuckets.map((bill) => (
                        <div
                          key={bill.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[var(--color-bg-subtle)] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {bill.status === 'PAID' ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-income)] shrink-0" />
                            ) : (
                              <CircleDashed className="h-3.5 w-3.5 text-[var(--color-text-muted)] shrink-0" />
                            )}
                            <span className="font-medium text-[var(--color-text-primary)] truncate">
                              {bill.name}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                                bill.status === 'PAID'
                                  ? 'bg-[var(--color-income-soft)] text-[var(--color-income)]'
                                  : 'bg-[var(--color-bg-surface)] text-[var(--color-text-muted)] border border-[var(--color-border)]'
                              }`}
                            >
                              {bill.status === 'PAID'
                                ? t('plan.filterPaid', 'Đã thanh toán')
                                : t('plan.filterUnpaid', 'Chưa thanh toán')}
                            </span>
                          </div>
                          <span className="font-bold text-[var(--color-text-primary)] amount-display shrink-0">
                            {formatVnd(bill.amountVnd)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-[11px] text-[var(--color-text-muted)] italic px-1">
                        {t('reports.noBillBuckets', 'Không có khoản hóa đơn nào được cấu hình trong kỳ này.')}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          }

          // 3. Savings (Explicitly non-expense allocation)
          if (cat.isSavings) {
            return (
              <div
                key={cat.categoryId}
                data-testid="historical-cat-card-cat-savings"
                className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Lock className="h-3.5 w-3.5 text-[var(--color-text-muted)] shrink-0" />
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--color-bg-surface)] text-sm shadow-2xs shrink-0 text-[var(--color-income)]">
                      <PiggyBank className="h-4 w-4" />
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0 flex-1 flex-wrap">
                      <span className="font-bold text-xs text-[var(--color-text-primary)]">
                        {t('plan.cat_savings', 'Tiết Kiệm (Savings)')}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--color-income-soft)] text-[var(--color-income)] border border-[var(--color-income-border)] shrink-0">
                        {t('reports.savingsNotExpenseBadge', 'Không tính chi tiêu')}
                      </span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] text-xs font-extrabold text-[var(--color-income)] shrink-0">
                    {cat.allocationPercent}%
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border)]/60 text-[11px]">
                  <span className="text-[var(--color-text-muted)]">
                    {t('reports.allocatedSavingsLabel', 'Phân bổ tiết kiệm')}:
                  </span>
                  <span className="font-bold text-xs text-[var(--color-income)] amount-display">
                    {formatVnd(cat.allocatedVnd)}
                  </span>
                </div>
              </div>
            )
          }

          // 4. Custom Categories (Dynamic + optional expandable itemized record buckets)
          const hasBuckets = Boolean(cat.enableItemizedRecords && cat.recordBuckets)
          const isExpanded = Boolean(expandedCustomIds[cat.categoryId])

          return (
            <div
              key={cat.categoryId}
              data-testid={`historical-cat-card-${cat.categoryId}`}
              className={`rounded-2xl border p-3.5 space-y-2.5 ${
                cat.isExcludedFromExpenseTracking
                  ? 'border-purple-500/30 bg-[var(--color-bg-surface)]'
                  : 'border-[var(--color-border)] bg-[var(--color-bg-subtle)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--color-bg-surface)] text-sm shadow-2xs shrink-0 text-[var(--color-primary)]">
                    <CategoryIconRenderer icon={cat.icon} size={16} />
                  </span>
                  <div className="flex items-center gap-1.5 min-w-0 flex-1 flex-wrap">
                    <span className="font-bold text-xs text-[var(--color-text-primary)] truncate">
                      {cat.name}
                    </span>
                    {cat.isExcludedFromExpenseTracking && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0">
                        {t('transactions.excludedBadge', 'Tách riêng')}
                      </span>
                    )}
                    {hasBuckets && (
                      <button
                        type="button"
                        data-testid={`historical-custom-toggle-${cat.categoryId}`}
                        onClick={() => toggleCustomBucket(cat.categoryId)}
                        className="text-[10px] font-semibold text-[var(--color-primary)] bg-[var(--color-primary-soft)] px-1.5 py-0.5 rounded-md border border-[var(--color-primary)]/20 inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                        <Layers className="h-3 w-3" />
                        <span>{cat.recordBuckets?.length ?? 0} {t('records.itemsUnit', 'khoản')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {!cat.isExcludedFromExpenseTracking && (
                  <span className="px-2.5 py-1 rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] text-xs font-extrabold text-[var(--color-primary)] shrink-0">
                    {cat.allocationPercent}%
                  </span>
                )}
              </div>

              {cat.isExcludedFromExpenseTracking ? (
                <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border)]/60 text-[11px]">
                  <span className="text-[var(--color-text-muted)]">
                    {t('reports.excludedRecordsTotal', 'Tổng chi ghi chép riêng')}:
                  </span>
                  <span className="font-bold text-xs text-[var(--color-text-primary)] amount-display">
                    {formatVnd(cat.actualSpentVnd)}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--color-border)]/60 text-[11px]">
                  <div className="min-w-0">
                    <span className="block text-[var(--color-text-muted)]">{t('reports.allocatedLabel', 'Phân bổ')}</span>
                    <span className="font-bold text-[var(--color-text-primary)] amount-display">
                      {formatVnd(cat.allocatedVnd)}
                    </span>
                  </div>
                  <div className="min-w-0 text-center">
                    <span className="block text-[var(--color-text-muted)]">{t('reports.spent', 'Đã chi')}</span>
                    <span className="font-bold text-[var(--color-expense)] amount-display">
                      {formatVnd(cat.actualSpentVnd)}
                    </span>
                  </div>
                  <div className="min-w-0 text-right">
                    <span className="block text-[var(--color-text-muted)]">{t('reports.remaining', 'Còn lại')}</span>
                    <span
                      className={`font-bold amount-display ${
                        cat.remainingVnd < 0 ? 'text-[var(--color-expense)]' : 'text-[var(--color-income)]'
                      }`}
                    >
                      {cat.remainingVnd < 0
                        ? `-${formatVnd(Math.abs(cat.remainingVnd))}`
                        : formatVnd(cat.remainingVnd)}
                    </span>
                  </div>
                </div>
              )}

              {hasBuckets && isExpanded && (
                <div
                  data-testid={`historical-custom-buckets-${cat.categoryId}`}
                  className="pt-2 border-t border-[var(--color-border)]/60 space-y-1.5"
                >
                  {cat.recordBuckets && cat.recordBuckets.length > 0 ? (
                    cat.recordBuckets.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--color-bg-surface)] px-3 py-2 text-xs border border-[var(--color-border)]/60"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-[var(--color-text-primary)] block truncate">
                            {rec.name}
                          </span>
                          <span className="text-[10px] text-[var(--color-text-muted)]">
                            {rec.date}
                            {rec.note ? ` · ${rec.note}` : ''}
                          </span>
                        </div>
                        <span className="font-bold text-[var(--color-text-primary)] amount-display shrink-0">
                          {formatVnd(rec.amount)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[11px] text-[var(--color-text-muted)] italic px-1">
                      {t('reports.noItemizedRecordsInPeriod', 'Không có khoản ghi chép nào trong chu kỳ này.')}
                    </p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
