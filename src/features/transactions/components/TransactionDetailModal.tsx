import React from 'react'
import { useTranslation } from 'react-i18next'
import { Edit2, Trash2 } from 'lucide-react'
import { formatVnd, formatTime } from '@/services/dateService'
import { CategoryIconRenderer } from '@/components/ui/CategoryIconRenderer'
import { DetailModal } from '@/components/ui/DetailModal'
import type { EnrichedTransaction } from '../transactionService'

export interface TransactionDetailModalProps {
  transaction: EnrichedTransaction | null
  onClose: () => void
  onEdit: (tx: EnrichedTransaction) => void
  onDelete: (id: string) => Promise<void>
}

export const TransactionDetailModal: React.FC<TransactionDetailModalProps> = ({
  transaction,
  onClose,
  onEdit,
  onDelete,
}) => {
  const { t } = useTranslation()

  if (!transaction) return null

  const isIncome = transaction.type === 'income'
  const timeStr = formatTime(transaction.transactionDate || transaction.createdAt)

  const handleDelete = async () => {
    if (
      window.confirm(
        t('transactions.confirmDelete', 'Bạn có chắc chắn muốn xóa giao dịch này không?'),
      )
    ) {
      await onDelete(transaction.id)
      onClose()
    }
  }

  return (
    <DetailModal
      isOpen={Boolean(transaction)}
      onClose={onClose}
      testId="transaction-detail-modal"
      title={transaction.categoryName}
      subtitle={
        isIncome
          ? t('transactions.typeIncome', 'Thu nhập')
          : t('transactions.typeExpense', 'Chi tiêu')
      }
      headerIcon={<CategoryIconRenderer icon={transaction.categoryIcon} size={20} />}
      heroAmount={
        <p
          className={`text-2xl font-bold amount-display ${
            isIncome ? 'text-[var(--color-income)]' : 'text-[var(--color-expense)]'
          }`}
        >
          {isIncome ? '+' : '-'}
          {formatVnd(transaction.amountVnd)}
        </p>
      }
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <button
            type="button"
            data-testid="transaction-detail-delete-btn"
            onClick={() => void handleDelete()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--color-expense-border)] bg-[var(--color-expense-soft)] text-xs font-semibold text-[var(--color-expense)] hover:opacity-90 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t('common.delete', 'Xóa')}</span>
          </button>

          <button
            type="button"
            data-testid="transaction-detail-edit-btn"
            onClick={() => {
              onClose()
              onEdit(transaction)
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-primary)] text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] cursor-pointer"
          >
            <Edit2 className="h-3.5 w-3.5" />
            <span>{t('common.edit', 'Sửa')}</span>
          </button>
        </div>
      }
    >
      <div className="divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-xs overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 gap-3">
          <span className="text-[var(--color-text-muted)]">
            {t('transactions.dateLabel', 'Ngày')}
          </span>
          <span className="font-semibold text-[var(--color-text-primary)] font-mono">
            {transaction.date}
            {timeStr ? ` · ${timeStr}` : ''}
          </span>
        </div>

        <div className="flex items-center justify-between px-4 py-3 gap-3">
          <span className="text-[var(--color-text-muted)]">
            {t('transactions.categoryLabel', 'Danh mục')}
          </span>
          <span className="font-semibold text-[var(--color-text-primary)]">
            {transaction.categoryName}
          </span>
        </div>

        {transaction.description && (
          <div className="px-4 py-3 space-y-1">
            <span className="text-[var(--color-text-muted)] block">
              {t('transactions.noteLabel', 'Ghi chú')}
            </span>
            <p className="font-medium text-[var(--color-text-primary)] break-words">
              {transaction.description}
            </p>
          </div>
        )}

        {transaction.isExcludedFromDaily && (
          <div className="flex items-center justify-between px-4 py-3 gap-3">
            <span className="text-[var(--color-text-muted)]">
              {t('transactions.dailyLimitStatus', 'Hạn mức ngày')}
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
              {t('transactions.excludedBadge', 'Đã bảo vệ')}
            </span>
          </div>
        )}
      </div>
    </DetailModal>
  )
}
