import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Wallet,
  WalletCards,
  PlusCircle,
  SlidersHorizontal,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Receipt,
  Sparkles,
} from 'lucide-react'
import { PageContainer } from '@/components/layout/PageContainer'
import { useSettings } from '@/context/useSettings'
import { getDashboardData, type DashboardData } from './dashboardService'
import { formatVnd, getTodayString } from '@/services/dateService'
import { getCycleMonthForDate } from '@/features/reports/paydayCycle'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useDynamicBudget } from './hooks/useDynamicBudget'

export function DashboardPage() {
  const { t } = useTranslation()
  const { payDay } = useSettings()
  const todayStr = useMemo(() => getTodayString(), [])
  const currentCycleMonth = useMemo(() => getCycleMonthForDate(todayStr, payDay), [todayStr, payDay])
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  const dynamicBudget = useDynamicBudget({
    cycle: data?.cycle,
    baseBudget: data?.summary.totalExpenseBudgetVnd,
    transactions: data?.transactions,
    todayStr,
  })

  useEffect(() => {
    let active = true

    getDashboardData(currentCycleMonth, payDay, todayStr)
      .then((res) => {
        if (active) setData(res)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [currentCycleMonth, payDay, todayStr])

  if (loading) {
    return (
      <PageContainer title={t('app.dashboard')}>
        <div className="py-20 flex justify-center">
          <LoadingSpinner label={t('common.loading')} />
        </div>
      </PageContainer>
    )
  }

  // When no plan has been set up yet
  if (!data) {
    return (
      <PageContainer title={t('app.dashboard')}>
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6 text-white shadow-xl border border-[var(--color-border)]">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white shadow-lg shadow-blue-500/30 ring-2 ring-white/10 mb-4">
              <WalletCards className="h-7 w-7 stroke-[2.25]" />
            </div>
            <h2 className="text-xl font-bold tracking-tight">{t('dashboard.welcomeTitle')}</h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              {t('dashboard.welcomeDesc')}
            </p>
            <Link
              to="/settings"
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-[var(--color-primary)] px-5 py-3.5 text-sm font-bold text-white shadow-md transition-transform hover:bg-[var(--color-primary-hover)] active:scale-[0.98] cursor-pointer"
            >
              <span>{t('dashboard.setupPlanBtn')}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-3xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg-surface)] p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)]">
              <Calendar className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-[var(--color-text-primary)]">
              {t('dashboard.noActivePlan')}
            </p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)] max-w-xs mx-auto">
              {t('dashboard.noActivePlanDesc')}
            </p>
          </div>
        </div>
      </PageContainer>
    )
  }

  const { summary, overview, todayStatus } = data
  const allocationBarWidth = Math.min(100, Math.max(0, overview.allocationPercentOfIncome))
  const isOverAllocated = overview.totalAllocatedVnd > overview.monthlyIncomeVnd
  const spendingBarWidth = Math.min(100, Math.max(0, overview.spendingPercentOfAllocated))
  const isOverAllocatedSpending =
    overview.totalAllocatedVnd > 0 && overview.totalActualSpendingVnd > overview.totalAllocatedVnd

  const fixedBillsDetail = overview.categories.find((c) => c.isFixedBills)
  const billBuckets = fixedBillsDetail?.billBuckets ?? []
  const paidBillCount = billBuckets.filter((b) => b.status === 'PAID').length
  const totalBillCount = billBuckets.length
  const totalBillsBucketAmount = overview.paidFixedBillsVnd + overview.unpaidFixedBillsVnd
  const fixedBillsPaidPercent =
    totalBillsBucketAmount > 0
      ? Math.min(100, Math.round((overview.paidFixedBillsVnd / totalBillsBucketAmount) * 100))
      : 0

  const formatSignedVnd = (val: number) =>
    val < 0 ? `-${formatVnd(Math.abs(val))}` : formatVnd(val)

  return (
    <PageContainer title={t('app.dashboard')}>
      <div className="space-y-4">
        {/* Monthly Budget Overview Card */}
        <div
          data-testid="dashboard-monthly-budget-card"
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-850 to-blue-950 p-5 sm:p-6 text-white shadow-xl border border-slate-800/80 space-y-4"
        >
          {/* Header: Title, Reporting Period, Edit Plan */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-blue-400 shrink-0">
                <Wallet className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 block truncate">
                  {t('dashboard.monthlyBudget')}
                </span>
                <span
                  data-testid="dashboard-reporting-period"
                  className="text-[11px] text-blue-300/90 font-medium font-mono"
                >
                  {data.cycle
                    ? `${data.cycle.startDate.slice(8)}/${data.cycle.startDate.slice(5, 7)} – ${data.cycle.endDate.slice(8)}/${data.cycle.endDate.slice(5, 7)}`
                    : summary.month}
                </span>
              </div>
            </div>
            <Link
              to="/settings"
              className="text-xs font-medium text-blue-400 transition-colors hover:text-blue-300 shrink-0"
            >
              {t('dashboard.editPlan')} →
            </Link>
          </div>

          {/* Primary Financial Summary: Total Monthly Income & Total Allocated Budget */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="min-w-0">
              <p className="text-[11px] text-slate-400 font-medium truncate">
                {t('dashboard.totalMonthlyIncome', 'Tổng Thu Nhập Tháng')}
              </p>
              <p
                data-testid="dashboard-total-income"
                className="text-lg sm:text-xl font-extrabold amount-display text-white leading-tight break-words mt-0.5"
              >
                {formatVnd(overview.monthlyIncomeVnd)}
              </p>
            </div>
            <div className="text-right min-w-0">
              <p className="text-[11px] text-slate-400 font-medium truncate">
                {t('dashboard.totalAllocatedBudget', 'Tổng Đã Phân Bổ')}
              </p>
              <p
                data-testid="dashboard-total-allocated"
                className="text-lg sm:text-xl font-extrabold amount-display text-blue-300 leading-tight break-words mt-0.5"
              >
                {formatVnd(overview.totalAllocatedVnd)}
              </p>
            </div>
          </div>

          {/* Remaining Balance Breakdown */}
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-300">
                {t('dashboard.totalAvailableBalance', 'Số Dư Khả Dụng')}
              </span>
              <span
                data-testid="dashboard-total-available-balance"
                className={`text-base sm:text-lg font-extrabold amount-display ${
                  overview.remainingBalanceVnd < 0
                    ? 'text-[var(--color-expense)]'
                    : overview.remainingBalanceVnd > 0
                      ? 'text-[var(--color-income)]'
                      : 'text-white'
                }`}
              >
                {formatSignedVnd(overview.remainingBalanceVnd)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-white/10 text-[11px]">
              <div className="min-w-0">
                <span className="text-slate-400 block truncate">
                  {t('dashboard.unallocatedAmount', 'Chưa phân bổ')}
                </span>
                <span
                  data-testid="dashboard-unallocated-amount"
                  className={`font-bold amount-display ${
                    overview.unallocatedAmountVnd < 0 ? 'text-rose-400' : 'text-slate-200'
                  }`}
                >
                  {formatSignedVnd(overview.unallocatedAmountVnd)}
                </span>
              </div>
              <div className="text-right min-w-0">
                <span className="text-slate-400 block truncate">
                  {t('dashboard.unusedDailyBudget', 'Dư chi tiêu ngày')}
                </span>
                <span
                  data-testid="dashboard-unused-daily-budget"
                  className={`font-bold amount-display ${
                    overview.remainingDailyBudgetVnd < 0 ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {formatSignedVnd(overview.remainingDailyBudgetVnd)}
                </span>
              </div>
            </div>
          </div>

          {/* Budget Allocation Progress & Actual Spending */}
          <div className="space-y-3">
            {/* Budget Allocation Progress */}
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1 font-medium gap-2">
                <span className="truncate">
                  {t('dashboard.allocationProgress', 'Phân bổ ngân sách')}:{' '}
                  <span className="text-white font-semibold amount-display">
                    {formatVnd(overview.totalAllocatedVnd)} / {formatVnd(overview.monthlyIncomeVnd)}
                  </span>
                </span>
                <span
                  data-testid="dashboard-allocation-percent"
                  className={`font-bold shrink-0 ${
                    isOverAllocated ? 'text-rose-400' : 'text-blue-300'
                  }`}
                >
                  {overview.allocationPercentOfIncome}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/80 p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isOverAllocated
                      ? 'bg-[var(--color-expense)]'
                      : 'bg-gradient-to-r from-blue-500 to-cyan-400'
                  }`}
                  style={{ width: `${allocationBarWidth}%` }}
                />
              </div>
            </div>

            {/* Actual Spending */}
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1 font-medium gap-2">
                <span className="truncate">
                  {t('dashboard.actualSpendingLabel', 'Tổng thực chi')}:{' '}
                  <span
                    data-testid="dashboard-actual-spending"
                    className="text-white font-semibold amount-display"
                  >
                    {formatVnd(overview.totalActualSpendingVnd)}
                  </span>
                </span>
                <span
                  data-testid="dashboard-actual-spending-percent"
                  className={`font-bold shrink-0 ${
                    isOverAllocatedSpending ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {overview.spendingPercentOfAllocated}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/80 p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isOverAllocatedSpending
                      ? 'bg-[var(--color-expense)]'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                  }`}
                  style={{ width: `${spendingBarWidth}%` }}
                />
              </div>
            </div>
          </div>

          {/* Fixed Bills Summary */}
          <div className="pt-2.5 border-t border-slate-800/80 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-slate-300 font-medium">
                <Receipt className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                <span>
                  {t('dashboard.totalExcludedBills', 'Tổng hóa đơn đã đóng')}
                  {totalBillCount > 0 ? ` (${paidBillCount}/${totalBillCount})` : ''}:
                </span>
              </span>
              <span
                data-testid="dashboard-fixed-bills-paid"
                className="font-bold text-white amount-display shrink-0"
              >
                {formatVnd(overview.paidFixedBillsVnd)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>
                {t('dashboard.fixedBillsAllocation', 'Phân bổ hóa đơn')}:{' '}
                <span className="text-slate-200 font-semibold amount-display">
                  {formatVnd(overview.fixedBillsAllocatedVnd)}
                </span>
              </span>
              <span>
                {t('dashboard.unpaidBillsLabel', 'Còn chưa đóng')}:{' '}
                <span
                  data-testid="dashboard-fixed-bills-unpaid"
                  className={`font-semibold amount-display ${
                    overview.unpaidFixedBillsVnd > 0 ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                >
                  {formatVnd(overview.unpaidFixedBillsVnd)}
                </span>
              </span>
            </div>

            {totalBillCount > 0 && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/80">
                <div
                  className="h-full rounded-full bg-blue-400 transition-all duration-500"
                  style={{ width: `${fixedBillsPaidPercent}%` }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Safe-to-Spend Dashboard Card (Cohesive 3-Column Layout matching Expenses Daily Budget) */}
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 sm:p-5 shadow-2xs transition-colors space-y-3.5">
          {/* Card Top: Title & Status Indicator */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[var(--color-text-muted)] text-[11px] min-w-0">
              <Sparkles className="h-4 w-4 text-[var(--color-primary)] shrink-0" />
              <span className="leading-tight">{t('dashboard.safeToSpendToday', 'Hôm nay bạn có thể tiêu')}</span>
            </div>

            {/* Status Badge */}
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                dynamicBudget.isOnTrack
                  ? 'bg-[var(--color-income-soft)] text-[var(--color-income)] border border-[var(--color-income-border)]'
                  : 'bg-[var(--color-expense-soft)] text-[var(--color-expense)] border border-[var(--color-expense-border)]'
              }`}
            >
              {dynamicBudget.isOnTrack ? (
                <>
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span>{t('dashboard.onTrack', 'Đúng Kế Hoạch')}</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-3 w-3 shrink-0" />
                  <span>{t('dashboard.overBudget', 'Vượt Hạn Mức')}</span>
                </>
              )}
            </span>
          </div>

          {/* Hero Safe-to-Spend Amount */}
          <div>
            <p className="text-3xl sm:text-4xl font-extrabold text-[var(--color-text-primary)] amount-display tracking-tight leading-none">
              {formatVnd(dynamicBudget.todayLimit)}
            </p>
          </div>

          {/* Pace / Rollover Banner */}
          <div
            className={`flex items-center gap-2.5 rounded-2xl p-2.5 sm:p-3 text-xs font-semibold border leading-snug whitespace-normal ${
              dynamicBudget.paceBalance > 0
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                : dynamicBudget.paceBalance < 0
                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                  : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
            }`}
          >
            {dynamicBudget.paceBalance > 0 ? (
              <>
                <TrendingUp className="h-4 w-4 shrink-0" />
                <span className="whitespace-normal leading-tight">
                  {t(
                    'dashboard.paceAhead',
                    'Tuyệt vời! Bạn đang tiết kiệm được {{amount}} so với tiến độ',
                    { amount: formatVnd(dynamicBudget.paceBalance) },
                  )}
                </span>
              </>
            ) : dynamicBudget.paceBalance < 0 ? (
              <>
                <TrendingDown className="h-4 w-4 shrink-0" />
                <span className="whitespace-normal leading-tight">
                  {t(
                    'dashboard.paceBehind',
                    'Chú ý! Bạn đang tiêu lố {{amount}}, hãy thắt chặt chi tiêu',
                    { amount: formatVnd(Math.abs(dynamicBudget.paceBalance)) },
                  )}
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="whitespace-normal leading-tight">{t('dashboard.paceOnTrack', 'Tuyệt vời! Bạn đang chi tiêu đúng tiến độ kế hoạch')}</span>
              </>
            )}
          </div>

          {/* 3 Columns: Today's Spent | Remaining Monthly Budget | Remaining Days */}
          <div className="grid grid-cols-3 gap-1 divide-x divide-[var(--color-border)] pt-3 border-t border-[var(--color-border)]">
            {/* Col 1: Today's Spent */}
            <div className="text-center px-1 min-w-0">
              <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-tighter text-[var(--color-text-muted)] leading-tight whitespace-normal text-center">
                {t('dashboard.todaySpent', 'Hôm Nay Đã Tiêu')}
              </span>
              <p className="mt-1 text-xs sm:text-base font-extrabold amount-display text-[var(--color-expense)] leading-tight whitespace-normal break-all sm:break-normal text-center">
                {formatVnd(todayStatus?.spentVnd ?? 0)}
              </p>
            </div>

            {/* Col 2: Remaining Monthly Budget */}
            <div className="text-center px-1 min-w-0">
              <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-tighter text-[var(--color-text-muted)] leading-tight whitespace-normal text-center">
                {t('dashboard.remainingMonthBudget', 'Quỹ Tháng Còn Lại')}
              </span>
              <p
                className={`mt-1 text-xs sm:text-base font-extrabold amount-display leading-tight whitespace-normal break-all sm:break-normal text-center ${
                  dynamicBudget.remainingBudget <= 0
                    ? 'text-[var(--color-expense)]'
                    : 'text-[var(--color-income)]'
                }`}
              >
                {formatVnd(Math.max(0, dynamicBudget.remainingBudget))}
              </p>
            </div>

            {/* Col 3: Remaining Days */}
            <div className="text-center px-1 min-w-0">
              <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-tighter text-[var(--color-text-muted)] leading-tight whitespace-normal text-center">
                {t('dashboard.remainingDays', 'Số Ngày Còn Lại')}
              </span>
              <p className="mt-1 text-xs sm:text-base font-extrabold text-[var(--color-text-primary)] font-mono leading-tight whitespace-normal text-center">
                <span className="text-[var(--color-primary)] font-black">{dynamicBudget.remainingDays}</span> {t('common.days', 'ngày')}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3">
          <Link
            to="/transactions"
            className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 font-bold text-[var(--color-text-primary)] shadow-2xs transition-all hover:bg-[var(--color-bg-subtle)] active:scale-[0.98] touch-target"
          >
            <PlusCircle className="h-4 w-4 text-[var(--color-primary)]" />
            <span className="text-sm">{t('dashboard.addExpense')}</span>
          </Link>
          <Link
            to="/settings"
            className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 font-bold text-[var(--color-text-primary)] shadow-2xs transition-all hover:bg-[var(--color-bg-subtle)] active:scale-[0.98] touch-target"
          >
            <SlidersHorizontal className="h-4 w-4 text-[var(--color-text-secondary)]" />
            <span className="text-sm">{t('dashboard.manageBudget')}</span>
          </Link>
        </div>
      </div>
    </PageContainer>
  )
}
