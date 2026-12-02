import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  WalletCards,
  PlusCircle,
  SlidersHorizontal,
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Sparkles,
  ChevronRight,
} from 'lucide-react'
import { PageContainer } from '@/components/layout/PageContainer'
import { useSettings } from '@/context/useSettings'
import { getDashboardData, type DashboardData } from './dashboardService'
import { formatVnd, getTodayString } from '@/services/dateService'
import { getCycleMonthForDate } from '@/features/reports/paydayCycle'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useDynamicBudget } from './hooks/useDynamicBudget'
import { MonthlyBudgetOverviewSection } from './components/MonthlyBudgetOverviewSection'
import { SafeToSpendDetailModal } from './components/SafeToSpendDetailModal'

export function DashboardPage() {
  const { t } = useTranslation()
  const { payDay } = useSettings()
  const todayStr = useMemo(() => getTodayString(), [])
  const currentCycleMonth = useMemo(() => getCycleMonthForDate(todayStr, payDay), [todayStr, payDay])
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [isSafeToSpendOpen, setIsSafeToSpendOpen] = useState<boolean>(false)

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

  const { overview, todayStatus } = data
  const todaySpent = todayStatus?.spentVnd ?? 0
  const startOfDayAllowance = Math.max(
    0,
    Math.round((dynamicBudget.remainingBudget + todaySpent) / Math.max(1, dynamicBudget.remainingDays)),
  )
  const isDailyWarning =
    dynamicBudget.isOnTrack && startOfDayAllowance > 0 && todaySpent >= startOfDayAllowance * 0.8 && todaySpent <= startOfDayAllowance
  const isDailyOver = !dynamicBudget.isOnTrack || (startOfDayAllowance > 0 && todaySpent > startOfDayAllowance)

  return (
    <PageContainer title={t('app.dashboard')}>
      <div className="space-y-4">
        {/* SECTION 1: Minimalist Safe-to-Spend Today (Click for calculation & history modal) */}
        <section
          role="button"
          tabIndex={0}
          data-testid="dashboard-safe-to-spend-section"
          onClick={() => setIsSafeToSpendOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setIsSafeToSpendOpen(true)
            }
          }}
          className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 sm:p-5 shadow-2xs transition-all hover:border-[var(--color-primary)] active:scale-[0.99] cursor-pointer space-y-3.5"
        >
          {/* Card Top: Label + Status Badge */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--color-text-secondary)] min-w-0">
              <Sparkles className="h-4 w-4 text-[var(--color-primary)] shrink-0" />
              <span className="truncate">{t('dashboard.safeToSpendToday', 'Hôm nay bạn có thể tiêu')}</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                data-testid="dashboard-daily-status-badge"
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  isDailyOver
                    ? 'bg-[var(--color-expense-soft)] text-[var(--color-expense)] border border-[var(--color-expense-border)]'
                    : isDailyWarning
                      ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border border-amber-500/30'
                      : 'bg-[var(--color-income-soft)] text-[var(--color-income)] border border-[var(--color-income-border)]'
                }`}
              >
                {isDailyOver ? (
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
              <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" />
            </div>
          </div>

          {/* Hero Safe-to-Spend Amount */}
          <p
            data-testid="dashboard-safe-to-spend-amount"
            className="text-3xl sm:text-4xl font-bold text-[var(--color-text-primary)] amount-display tracking-tight leading-none"
          >
            {formatVnd(dynamicBudget.todayLimit)}
          </p>

          {/* 3 Minimalist Columns: Today's Spent | Remaining Daily Budget | Remaining Days */}
          <div className="grid grid-cols-3 gap-2 divide-x divide-[var(--color-border)] pt-3 border-t border-[var(--color-border)]">
            <div className="text-center px-1 min-w-0">
              <span className="block text-[11px] font-medium text-[var(--color-text-muted)] truncate">
                {t('dashboard.todaySpent', 'Hôm Nay Đã Tiêu')}
              </span>
              <p className="mt-0.5 text-xs sm:text-sm font-bold amount-display text-[var(--color-expense)] truncate">
                {formatVnd(todaySpent)}
              </p>
            </div>

            <div className="text-center px-1 min-w-0">
              <span className="block text-[11px] font-medium text-[var(--color-text-muted)] truncate">
                {t('dashboard.remainingMonthBudget', 'Quỹ Còn Lại')}
              </span>
              <p
                className={`mt-0.5 text-xs sm:text-sm font-bold amount-display truncate ${
                  dynamicBudget.remainingBudget <= 0
                    ? 'text-[var(--color-expense)]'
                    : 'text-[var(--color-income)]'
                }`}
              >
                {formatVnd(Math.max(0, dynamicBudget.remainingBudget))}
              </p>
            </div>

            <div className="text-center px-1 min-w-0">
              <span className="block text-[11px] font-medium text-[var(--color-text-muted)] truncate">
                {t('dashboard.remainingDays', 'Ngày Còn Lại')}
              </span>
              <p className="mt-0.5 text-xs sm:text-sm font-bold text-[var(--color-text-primary)] font-mono truncate">
                {dynamicBudget.remainingDays} {t('common.days', 'ngày')}
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 2: Minimalist Monthly Budget Overview */}
        <MonthlyBudgetOverviewSection
          overview={overview}
          cycle={data.cycle}
          transactions={data.transactions as never}
        />

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3">
          <Link
            to="/transactions"
            className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3.5 font-semibold text-[var(--color-text-primary)] shadow-2xs transition-all hover:bg-[var(--color-bg-subtle)] active:scale-[0.98] touch-target"
          >
            <PlusCircle className="h-4 w-4 text-[var(--color-primary)]" />
            <span className="text-sm">{t('dashboard.addExpense')}</span>
          </Link>
          <Link
            to="/settings"
            className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3.5 font-semibold text-[var(--color-text-primary)] shadow-2xs transition-all hover:bg-[var(--color-bg-subtle)] active:scale-[0.98] touch-target"
          >
            <SlidersHorizontal className="h-4 w-4 text-[var(--color-text-secondary)]" />
            <span className="text-sm">{t('dashboard.manageBudget')}</span>
          </Link>
        </div>
      </div>

      {/* Safe-to-Spend Detail Modal */}
      <SafeToSpendDetailModal
        isOpen={isSafeToSpendOpen}
        onClose={() => setIsSafeToSpendOpen(false)}
        dynamicBudget={dynamicBudget}
        todaySpent={todaySpent}
        startOfDayAllowance={startOfDayAllowance}
        todayStr={todayStr}
        transactions={data.transactions}
      />
    </PageContainer>
  )
}
