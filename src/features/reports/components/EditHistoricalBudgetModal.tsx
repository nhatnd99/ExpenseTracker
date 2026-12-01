import React, { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { X, Save, CheckCircle2, CircleDashed, Plus, Trash2 } from 'lucide-react'
import { formatVnd } from '@/services/dateService'
import { PercentageInput } from '@/features/settings/components/PercentageInput'
import { toggleBillPaymentStatus, getBillPaymentStatus } from '@/features/settings/utils/fixedBillsUtils'
import { isBaseBudgetCategory } from '@/repositories/budgetCategoryRepository'
import type { FixedBillItem } from '@/features/settings/types'
import {
  saveHistoricalPeriodOverride,
  type HistoricalPeriodConfig,
} from '../historicalBudgetService'

export interface EditHistoricalBudgetModalProps {
  isOpen: boolean
  onClose: () => void
  config: HistoricalPeriodConfig
  periodTitle: string
  onSaved: () => void | Promise<void>
}

export const EditHistoricalBudgetModal: React.FC<EditHistoricalBudgetModalProps> = ({
  isOpen,
  onClose,
  config,
  periodTitle,
  onSaved,
}) => {
  const { t } = useTranslation()

  const allocMap = useMemo(
    () => new Map(config.allocations.map((a) => [a.categoryId, a.allocationPercent])),
    [config.allocations],
  )

  const [income, setIncome] = useState<number>(config.incomeVnd)
  const [dailyPercent, setDailyPercent] = useState<number>(allocMap.get('cat-expenses') ?? 50)
  const [fixedPercent, setFixedPercent] = useState<number>(allocMap.get('cat-fixed') ?? 30)
  const [savingsPercent, setSavingsPercent] = useState<number>(allocMap.get('cat-savings') ?? 20)
  const [customPercents, setCustomPercents] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {}
    for (const cat of config.categories) {
      if (!isBaseBudgetCategory(cat.id) && !cat.excludeFromExpenseTracking) {
        map[cat.id] = allocMap.get(cat.id) ?? 0
      }
    }
    return map
  })
  const [bills, setBills] = useState<FixedBillItem[]>(config.fixedBills)
  const [newBillName, setNewBillName] = useState('')
  const [newBillAmount, setNewBillAmount] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const customCats = useMemo(
    () =>
      config.categories.filter(
        (c) => !isBaseBudgetCategory(c.id) && !c.excludeFromExpenseTracking,
      ),
    [config.categories],
  )

  const totalPercent = useMemo(() => {
    const customSum = customCats.reduce((sum, c) => sum + (customPercents[c.id] ?? 0), 0)
    return dailyPercent + fixedPercent + savingsPercent + customSum
  }, [dailyPercent, fixedPercent, savingsPercent, customCats, customPercents])

  if (!isOpen) return null

  const handleToggleBill = (billId: string) => {
    setBills((prev) => toggleBillPaymentStatus(prev, billId, config.month))
  }

  const handleAddBill = () => {
    const cleanName = newBillName.trim()
    const cleanAmt = parseInt(newBillAmount.replace(/\D/g, ''), 10)
    if (!cleanName || !Number.isFinite(cleanAmt) || cleanAmt <= 0) return
    const next: FixedBillItem = {
      id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      amountVnd: cleanAmt,
      paymentHistory: {
        [config.month]: { status: 'UNPAID', paidAt: null },
      },
    }
    setBills((prev) => [...prev, next])
    setNewBillName('')
    setNewBillAmount('')
  }

  const handleRemoveBill = (billId: string) => {
    setBills((prev) => prev.filter((b) => b.id !== billId))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (totalPercent !== 100) {
      setErrorMsg(t('plan.errorSum', { current: totalPercent }))
      return
    }

    setSaving(true)
    setErrorMsg(null)
    try {
      await saveHistoricalPeriodOverride({
        monthId: config.month,
        payDay: config.payDay,
        incomeVnd: income,
        allocations: [
          { categoryId: 'cat-expenses', allocationPercent: dailyPercent },
          { categoryId: 'cat-fixed', allocationPercent: fixedPercent },
          { categoryId: 'cat-savings', allocationPercent: savingsPercent },
          ...customCats.map((c) => ({
            categoryId: c.id,
            allocationPercent: customPercents[c.id] ?? 0,
          })),
        ],
        fixedBills: bills,
        categories: config.categories,
      })
      await onSaved()
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('common.error', 'Lỗi'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      data-testid="edit-historical-budget-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Sticky Header */}
        <div className="shrink-0 flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3.5">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[var(--color-text-primary)] truncate">
              {t('reports.editHistoricalBudgetTitle', 'Chỉnh Sửa Ngân Sách Lịch Sử')}
            </h3>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">
              {periodTitle} · {t('reports.overrideOnlyPeriodHint', 'Chỉ áp dụng cho chu kỳ này')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.cancel', 'Hủy')}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          id="edit-historical-budget-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {/* Monthly Income */}
          <div className="space-y-1.5">
            <label
              htmlFor="historical-income-input"
              className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]"
            >
              {t('reports.historicalIncome', 'Thu Nhập Tháng')}
            </label>
            <input
              id="historical-income-input"
              data-testid="historical-override-income-input"
              type="text"
              inputMode="numeric"
              value={income === 0 ? '' : new Intl.NumberFormat('en-US').format(income)}
              onChange={(e) => {
                const raw = e.target.value.replace(/\D/g, '')
                setIncome(raw ? parseInt(raw, 10) : 0)
              }}
              className="w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-4 py-2.5 text-base font-bold amount-display text-[var(--color-text-primary)] focus:border-[var(--color-border-focused)] focus:outline-none"
            />
          </div>

          {/* Allocation Percentages */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                {t('reports.allocationsSectionTitle', 'Phân Bổ Danh Mục')}
              </span>
              <span
                className={`text-xs font-bold ${
                  totalPercent === 100 ? 'text-[var(--color-income)]' : 'text-[var(--color-expense)]'
                }`}
              >
                {totalPercent}% / 100%
              </span>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--color-text-primary)]">
                {t('plan.cat_expenses', 'Chi Tiêu Hàng Ngày (Daily Expenses)')}
              </span>
              <PercentageInput
                value={dailyPercent}
                onChange={setDailyPercent}
                ariaLabel="Historical Daily Expenses Percent"
              />
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--color-text-primary)]">
                {t('plan.cat_fixed', 'Hóa Đơn Cố Định (Fixed Bills)')}
              </span>
              <PercentageInput
                value={fixedPercent}
                onChange={setFixedPercent}
                ariaLabel="Historical Fixed Bills Percent"
              />
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--color-text-primary)]">
                {t('plan.cat_savings', 'Tiết Kiệm (Savings)')}
              </span>
              <PercentageInput
                value={savingsPercent}
                onChange={setSavingsPercent}
                ariaLabel="Historical Savings Percent"
              />
            </div>

            {customCats.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 flex items-center justify-between gap-2"
              >
                <span className="text-xs font-bold text-[var(--color-text-primary)] truncate">
                  {c.name}
                </span>
                <PercentageInput
                  value={customPercents[c.id] ?? 0}
                  onChange={(val) => setCustomPercents((prev) => ({ ...prev, [c.id]: val }))}
                  ariaLabel={`${c.name} Percent`}
                />
              </div>
            ))}
          </div>

          {/* Fixed Bills Buckets for this period */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)] block">
              {t('plan.cat_fixed', 'Hóa Đơn Cố Định (Fixed Bills)')}
            </span>
            <div className="space-y-1.5">
              {bills.map((bill) => {
                const status = getBillPaymentStatus(bill, config.month)
                return (
                  <div
                    key={bill.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleBill(bill.id)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      {status === 'PAID' ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--color-income)] shrink-0" />
                      ) : (
                        <CircleDashed className="h-4 w-4 text-[var(--color-text-muted)] shrink-0" />
                      )}
                      <span className="font-semibold text-[var(--color-text-primary)] truncate">
                        {bill.name}
                      </span>
                    </button>
                    <span className="font-bold amount-display shrink-0">{formatVnd(bill.amountVnd)}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveBill(bill.id)}
                      aria-label={t('common.delete', 'Xóa')}
                      className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-expense)] cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                placeholder={t('reports.billNamePlaceholder', 'Tên hóa đơn...')}
                value={newBillName}
                onChange={(e) => setNewBillName(e.target.value)}
                className="flex-1 min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2 text-xs"
              />
              <input
                type="text"
                inputMode="numeric"
                placeholder={t('reports.amountPlaceholder', 'Số tiền')}
                value={newBillAmount}
                onChange={(e) => setNewBillAmount(e.target.value)}
                className="w-24 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2 text-xs amount-display"
              />
              <button
                type="button"
                onClick={handleAddBill}
                className="h-8 w-8 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center cursor-pointer shrink-0"
                aria-label={t('common.add', 'Thêm')}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl border border-[var(--color-expense-border)] bg-[var(--color-expense-soft)] p-2.5 text-xs text-[var(--color-expense)] font-medium text-center">
              ⚠️ {errorMsg}
            </p>
          )}
        </form>

        {/* Sticky Footer */}
        <div className="shrink-0 flex items-center justify-end gap-2 border-t border-[var(--color-border)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-bold text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
          >
            {t('common.cancel', 'Hủy')}
          </button>
          <button
            type="submit"
            form="edit-historical-budget-form"
            disabled={saving}
            data-testid="save-historical-budget-override-btn"
            className="px-4 py-2 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{t('common.save', 'Lưu thay đổi')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
