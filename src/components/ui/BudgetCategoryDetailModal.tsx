import React from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, CircleDashed, PiggyBank, Receipt } from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import { CategoryIconRenderer } from './CategoryIconRenderer'
import { DetailModal } from './DetailModal'
import { SummaryMetricTile } from './SummaryMetricTile'
import type { CategoryBudgetAllocationDetail } from '@/features/reports/historicalBudgetService'
import type { EnrichedTransaction } from '@/features/transactions/transactionService'

export interface BudgetCategoryDetailModalProps {
  isOpen: boolean
  onClose: () => void
  category: CategoryBudgetAllocationDetail | null
  transactions?: EnrichedTransaction[]
}

export const BudgetCategoryDetailModal: React.FC<BudgetCategoryDetailModalProps> = ({
  isOpen,
  onClose,
  category,
  transactions = [],
}) => {
  const { t } = useTranslation()

  if (!category) return null

  const formatSignedVnd = (val: number) =>
    val < 0 ? `-${formatVnd(Math.abs(val))}` : formatVnd(val)

  const displayName =
    category.categoryId === 'cat-expenses'
      ? t('plan.cat_expenses', 'Chi Tiêu Hàng Ngày')
      : category.isFixedBills
        ? t('plan.cat_fixed', 'Hóa Đơn Cố Định')
        : category.isSavings
          ? t('plan.cat_savings', 'Tiết Kiệm')
          : category.name

  const relatedTransactions = transactions.filter((tx) => {
    if (tx.type === 'income') return false
    if (category.categoryId === 'cat-expenses') {
      return !tx.isExcludedFromDaily
    }
    return tx.categoryId === category.categoryId
  })

  const barWidth = Math.min(100, Math.max(0, category.spendingProgressPercent))
  const isOver =
    !category.isSavings && category.allocatedVnd > 0 && category.actualSpentVnd > category.allocatedVnd

  return (
    <DetailModal
      isOpen={isOpen}
      onClose={onClose}
      testId="budget-category-detail-modal"
      title={displayName}
      subtitle={`${category.allocationPercent}%`}
      headerIcon={
        category.isFixedBills ? (
          <Receipt className="h-4 w-4" />
        ) : category.isSavings ? (
          <PiggyBank className="h-4 w-4 text-[var(--color-income)]" />
        ) : (
          <CategoryIconRenderer icon={category.icon} size={18} />
        )
      }
    >
      {/* Core Numbers */}
      {category.isSavings ? (
        <div className="grid grid-cols-2 gap-2.5">
          <SummaryMetricTile
            label={t('reports.allocatedSavingsLabel', 'Phân bổ tiết kiệm')}
            amount={formatVnd(category.allocatedVnd)}
            tone="income"
          />
          <SummaryMetricTile
            label={t('reports.savingsNotExpenseBadge', 'Không tính chi tiêu')}
            amount={formatVnd(0)}
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <SummaryMetricTile
              label={t('reports.allocatedLabel', 'Phân bổ')}
              amount={formatVnd(category.allocatedVnd)}
            />
            <SummaryMetricTile
              label={
                category.isFixedBills
                  ? t('reports.paidBillsLabel', 'Đã đóng')
                  : t('reports.spent', 'Đã chi')
              }
              amount={formatVnd(
                category.isFixedBills ? (category.paidBillsVnd ?? 0) : category.actualSpentVnd,
              )}
              tone="expense"
            />
            <SummaryMetricTile
              label={
                category.isFixedBills
                  ? t('reports.unpaidBillsLabel', 'Chưa đóng')
                  : t('reports.remaining', 'Còn lại')
              }
              amount={
                category.isFixedBills
                  ? formatVnd(category.unpaidBillsVnd ?? 0)
                  : formatSignedVnd(category.remainingVnd)
              }
              tone={
                category.isFixedBills
                  ? (category.unpaidBillsVnd ?? 0) > 0
                    ? 'warning'
                    : 'income'
                  : category.remainingVnd < 0
                    ? 'expense'
                    : 'income'
              }
            />
          </div>

          {/* Progress Bar */}
          {!category.isExcludedFromExpenseTracking && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--color-text-secondary)]">
                <span>{t('dashboard.spendingProgress', 'Tiến độ chi tiêu')}</span>
                <span className="font-bold amount-display">{category.spendingProgressPercent}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isOver ? 'bg-[var(--color-expense)]' : 'bg-[var(--color-primary)]'
                  }`}
                  style={{ width: `${barWidth}%` }}
                />
              </div>
            </div>
          )}
        </>
      )}

      {/* Fixed Bills Buckets */}
      {category.isFixedBills && (
        <div data-testid="detail-modal-fixed-bills-list" className="space-y-2">
          <p className="text-xs font-semibold text-[var(--color-text-secondary)]">
            {t('plan.cat_fixed', 'Hóa Đơn Cố Định')} ({category.billBuckets?.length ?? 0})
          </p>
          {category.billBuckets && category.billBuckets.length > 0 ? (
            <div className="space-y-2">
              {category.billBuckets.map((bill) => (
                <div
                  key={bill.id}
                  className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)] min-w-0 truncate">
                      {bill.status === 'PAID' ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--color-income)] shrink-0" />
                      ) : (
                        <CircleDashed className="h-4 w-4 text-[var(--color-text-muted)] shrink-0" />
                      )}
                      <span className="truncate">{bill.name}</span>
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                        bill.status === 'PAID'
                          ? 'bg-[var(--color-income-soft)] text-[var(--color-income)]'
                          : 'bg-[var(--color-bg-surface)] text-[var(--color-text-muted)]'
                      }`}
                    >
                      {bill.status === 'PAID'
                        ? t('plan.filterPaid', 'Đã thanh toán')
                        : t('plan.filterUnpaid', 'Chưa thanh toán')}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[11px] text-[var(--color-text-muted)] pt-1 border-t border-[var(--color-border)]/60">
                    <span>
                      {t('reports.allocatedLabel', 'Phân bổ')}:{' '}
                      <strong className="text-[var(--color-text-primary)] amount-display">
                        {formatVnd(bill.allocatedVnd)}
                      </strong>
                    </span>
                    <span className="text-center">
                      {t('reports.paidBillsLabel', 'Đã đóng')}:{' '}
                      <strong className="text-[var(--color-income)] amount-display">
                        {formatVnd(bill.paidVnd)}
                      </strong>
                    </span>
                    <span className="text-right">
                      {t('reports.unpaidBillsLabel', 'Chưa đóng')}:{' '}
                      <strong className="text-[var(--color-expense)] amount-display">
                        {formatVnd(bill.unpaidVnd)}
                      </strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--color-text-muted)]">
              {t('reports.noBillBuckets', 'Không có khoản hóa đơn nào được cấu hình trong kỳ này.')}
            </p>
          )}
        </div>
      )}

      {/* Custom Category Itemized Buckets */}
      {category.enableItemizedRecords && (
        <div data-testid="detail-modal-record-buckets" className="space-y-2">
          <p className="text-xs font-semibold text-[var(--color-text-secondary)]">
            {t('records.itemsUnit', 'Khoản mục')} ({category.recordBuckets?.length ?? 0})
          </p>
          {category.recordBuckets && category.recordBuckets.length > 0 ? (
            <div className="space-y-1.5">
              {category.recordBuckets.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-semibold text-[var(--color-text-primary)] block truncate">
                      {rec.name}
                    </span>
                    <span className="text-[11px] text-[var(--color-text-muted)]">
                      {rec.date}
                      {rec.note ? ` · ${rec.note}` : ''}
                    </span>
                  </div>
                  <span className="font-bold text-[var(--color-expense)] amount-display shrink-0">
                    -{formatVnd(rec.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--color-text-muted)]">
              {t('reports.noItemizedRecordsInPeriod', 'Không có khoản ghi chép nào trong chu kỳ này.')}
            </p>
          )}
        </div>
      )}

      {/* Related Transactions */}
      {relatedTransactions.length > 0 && !category.enableItemizedRecords && (
        <div data-testid="detail-modal-related-transactions" className="space-y-2">
          <p className="text-xs font-semibold text-[var(--color-text-secondary)]">
            {t('transactions.expensesListTitle', {
              count: relatedTransactions.length,
              defaultValue: `Giao dịch (${relatedTransactions.length})`,
            })}
          </p>
          <div className="space-y-1.5">
            {relatedTransactions.slice(0, 15).map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-[var(--color-text-primary)] block truncate">
                    {tx.description || tx.categoryName}
                  </span>
                  <span className="text-[11px] text-[var(--color-text-muted)]">{tx.date}</span>
                </div>
                <span className="font-bold text-[var(--color-expense)] amount-display shrink-0">
                  -{formatVnd(tx.amountVnd)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </DetailModal>
  )
}
