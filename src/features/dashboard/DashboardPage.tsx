import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  WalletCards,
  PlusCircle,
  SlidersHorizontal,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Sparkles,
} from 'lucide-react'
import { PageContainer } from '@/components/layout/PageContainer'
import { useSettings } from '@/context/useSettings'
import { getDashboardData, type DashboardData } from './dashboardService'
import { formatVnd, getTodayString } from '@/services/dateService'
import { getCycleMonthForDate } from '@/features/reports/paydayCycle'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useDynamicBudget } from './hooks/useDynamicBudget'
import { MonthlyBudgetOverviewSection } from './components/MonthlyBudgetOverviewSection'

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

  const { overview, todayStatus, recentTransactions, periodTransactionCount } = data
  const todaySpent = todayStatus?.spentVnd ?? 0
  const startOfDayAllowance = Math.max(
    0,
    Math.round((dynamicBudget.remainingBudget + todaySpent) / Math.max(1, dynamicBudget.remainingDays)),
  )
  const dailyProgressPercent =
    startOfDayAllowance > 0
      ? Math.min(100, Math.round((todaySpent / startOfDayAllowance) * 100))
      : todaySpent > 0
        ? 100
        : 0
  const isDailyWarning =
    dynamicBudget.isOnTrack && startOfDayAllowance > 0 && todaySpent >= startOfDayAllowance * 0.8 && todaySpent <= startOfDayAllowance

  return (
    <PageContainer title={t('app.dashboard')}>
      <div className="space-y-4">
        {/* SECTION 1: Hôm nay bạn có thể tiêu (Safe-to-Spend Today - Primary Daily Indicator) */}
        <section
          data-testid="dashboard-safe-to-spend-section"
          className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 sm:p-5 shadow-2xs transition-colors space-y-3.5"
        >
          {/* Card Top: Title & Status Indicator */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[var(--color-text-muted)] text-[11px] min-w-0">
              <Sparkles className="h-4 w-4 text-[var(--color-primary)] shrink-0" />
              <span className="leading-tight">{t('dashboard.safeToSpendToday', 'Hôm nay bạn có thể tiêu')}</span>
            </div>

            {/* Status Badge: On Track / Warning / Over Budget */}
            <span
              data-testid="dashboard-daily-status-badge"
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                !dynamicBudget.isOnTrack || (startOfDayAllowance > 0 && todaySpent > startOfDayAllowance)
                  ? 'bg-[var(--color-expense-soft)] text-[var(--color-expense)] border border-[var(--color-expense-border)]'
                  : isDailyWarning
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                    : 'bg-[var(--color-income-soft)] text-[var(--color-income)] border border-[var(--color-income-border)]'
              }`}
            >
              {!dynamicBudget.isOnTrack || (startOfDayAllowance > 0 && todaySpent > startOfDayAllowance) ? (
                <>
                  <AlertCircle className="h-3 w-3 shrink-0" />
                  <span>{t('dashboard.overBudget', 'Vượt Hạn Mức')}</span>
                </>
              ) : isDailyWarning ? (
                <>
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>{t('dashboard.approachingLimit', 'Sắp Chạm Hạn Mức')}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span>{t('dashboard.onTrack', 'Đúng Kế Hoạch')}</span>
                </>
              )}
            </span>
          </div>

          {/* Hero Safe-to-Spend Amount + Daily Spending Allowance */}
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <p
              data-testid="dashboard-safe-to-spend-amount"
              className="text-3xl sm:text-4xl font-extrabold text-[var(--color-text-primary)] amount-display tracking-tight leading-none"
            >
              {formatVnd(dynamicBudget.todayLimit)}
            </p>
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
              {t('dashboard.dailyAllowanceLabel', 'Hạn mức ngày')}:{' '}
              <strong className="text-[var(--color-text-primary)] amount-display">
                {formatVnd(startOfDayAllowance)}
              </strong>
            </span>
          </div>

          {/* Daily Progress relative to Daily Allowance */}
          <div className="space-y-1">
            <div className="h-2 w-full rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  !dynamicBudget.isOnTrack || todaySpent > startOfDayAllowance
                    ? 'bg-[var(--color-expense)]'
                    : isDailyWarning
                      ? 'bg-amber-500'
                      : 'bg-[var(--color-income)]'
                }`}
                style={{ width: `${dailyProgressPercent}%` }}
              />
            </div>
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

          {/* 3 Columns: Today's Spent | Remaining Daily Monthly Budget | Remaining Days */}
          <div className="grid grid-cols-3 gap-1 divide-x divide-[var(--color-border)] pt-3 border-t border-[var(--color-border)]">
            {/* Col 1: Today's Spent */}
            <div className="text-center px-1 min-w-0">
              <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-tighter text-[var(--color-text-muted)] leading-tight whitespace-normal text-center">
                {t('dashboard.todaySpent', 'Hôm Nay Đã Tiêu')}
              </span>
              <p className="mt-1 text-xs sm:text-base font-extrabold amount-display text-[var(--color-expense)] leading-tight whitespace-normal break-all sm:break-normal text-center">
                {formatVnd(todaySpent)}
              </p>
            </div>

            {/* Col 2: Remaining Monthly Daily Budget */}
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
        </section>

        {/* SECTION 2: Ngân Sách Tháng (Monthly Budget Comprehensive Overview) */}
        <MonthlyBudgetOverviewSection
          overview={overview}
          cycle={data.cycle}
          recentTransactions={recentTransactions}
          periodTransactionCount={periodTransactionCount}
        />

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
