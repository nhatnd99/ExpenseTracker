/**
 * dashboardService.ts
 * Business logic for the Dashboard feature.
 * Orchestrates repositories and domain calculators to produce view data.
 */
import { monthlyPlanRepository } from '@/repositories/monthlyPlanRepository'
import { allocationRepository } from '@/repositories/allocationRepository'
import { transactionRepository } from '@/repositories/transactionRepository'
import { categoryRepository } from '@/repositories/categoryRepository'
import { budgetCategoryRepository } from '@/repositories/budgetCategoryRepository'
import { buildMonthlyBudgetSummary, parseMonthId, calculateDailyBudget } from '@/domain/budgetCalculator'
import {
  computeDailyStatuses,
  calculateSpentToday,
  calculateTotalMonthlySpent,
  calculateTotalExcludedBills,
} from '@/domain/dashboardCalculator'
import { getPaydayCycle, type PaydayCycle } from '@/features/reports/paydayCycle'
import {
  resolveHistoricalPeriodConfig,
  computeHistoricalFinancialSummary,
  type HistoricalFinancialSummary,
} from '@/features/reports/historicalBudgetService'
import { categoryRecordRepository } from '@/repositories/categoryRecordRepository'
import type { MonthId, MonthlyBudgetSummary, DailyBudgetStatus, DateString, Transaction, ExpenseCategory, MonthlyPlan, MonthlyAllocation } from '@/types/models'
import type { EnrichedTransaction } from '@/features/transactions/transactionService'
import { getTodayString, compareTransactionsDesc } from '@/services/dateService'
import { getEffectiveCycleTransactions } from '@/features/categories/categoryRecordService'

export interface DashboardData {
  summary: MonthlyBudgetSummary
  overview: HistoricalFinancialSummary
  dailyStatuses: DailyBudgetStatus[]
  todayStatus: DailyBudgetStatus | null
  recentTransactions: EnrichedTransaction[]
  periodTransactionCount: number
  cycle: PaydayCycle
  totalExcludedBills: number
  transactions: Transaction[]
}

/**
 * Loads all data required to render the dashboard for a given month and custom payday cycle.
 * Returns null if no monthly plan or period configuration exists for the specified month.
 */
export async function getDashboardData(
  month: MonthId,
  payDay: number = 1,
  todayStr?: DateString,
): Promise<DashboardData | null> {
  const activeToday = todayStr ?? getTodayString()

  let plan: MonthlyPlan | undefined
  let planAllocations: MonthlyAllocation[] = []
  try {
    plan = await monthlyPlanRepository.findByMonth(month)
    if (plan) {
      planAllocations = await allocationRepository.findByPlanId(plan.id)
    }
  } catch {
    plan = undefined
    planAllocations = []
  }

  const [expenseCategories, budgetCategories, allRecords] = await Promise.all([
    categoryRepository.findAll(),
    budgetCategoryRepository.findAll(),
    categoryRecordRepository.findAll(),
  ])

  const periodConfig = await resolveHistoricalPeriodConfig({
    monthId: month,
    currentPayDay: payDay,
    todayStr: activeToday,
    plan: plan ?? null,
    planAllocations,
    allBudgetCategories: budgetCategories,
    allRecords,
  })

  if (!plan && periodConfig.incomeVnd <= 0 && periodConfig.allocations.length === 0) {
    return null
  }

  const cycle = getPaydayCycle(month, periodConfig.payDay)
  const rawTransactions = await transactionRepository.findByDateRange(cycle.startDate, cycle.endDate)

  const mergedCategoryMap = new Map<string, ExpenseCategory>()
  for (const c of periodConfig.categories) {
    mergedCategoryMap.set(c.id, c)
  }
  for (const c of expenseCategories) {
    const budgetCat = mergedCategoryMap.get(c.id)
    mergedCategoryMap.set(c.id, budgetCat ? { ...c, ...budgetCat, name: c.name, icon: c.icon } : c)
  }
  const categories = Array.from(mergedCategoryMap.values())

  const effectivePlanId = plan?.id ?? `period-${month}`
  const transactions = await getEffectiveCycleTransactions(
    rawTransactions,
    categories,
    cycle.startDate,
    cycle.endDate,
    effectivePlanId,
  )

  const categoryMap = mergedCategoryMap
  const totalSpentVnd = calculateTotalMonthlySpent(transactions)
  const totalExcludedBills = calculateTotalExcludedBills(transactions)

  const enrichedTransactions: EnrichedTransaction[] = transactions.map((tx) => {
    const cat = categoryMap.get(tx.categoryId)
    return {
      ...tx,
      categoryName: cat?.name ?? 'Expense',
      categoryIcon: cat?.icon ?? '💸',
    }
  })

  const overview = computeHistoricalFinancialSummary({
    config: periodConfig,
    cycle,
    transactions: enrichedTransactions,
    allRecords,
    cutoffDate: activeToday,
  })

  // Preserve Daily Expenses budget specifically for Safe-to-Spend Today & daily status calculations
  const activePlan: MonthlyPlan = plan ?? {
    id: effectivePlanId,
    month,
    incomeVnd: periodConfig.incomeVnd,
    createdAt: periodConfig.updatedAt,
    updatedAt: periodConfig.updatedAt,
  }
  const activeAllocations: MonthlyAllocation[] = periodConfig.allocations.map((a, idx) => ({
    id: `alloc-${idx}-${a.categoryId}`,
    monthlyPlanId: activePlan.id,
    categoryId: a.categoryId,
    allocationPercent: a.allocationPercent,
    createdAt: activePlan.createdAt,
    updatedAt: activePlan.updatedAt,
  }))
  const expenseAllocations = activeAllocations.filter((a) => a.categoryId === 'cat-expenses')
  const dailyOnlyAllocations = expenseAllocations.length > 0 ? expenseAllocations : activeAllocations

  const baseSummary = buildMonthlyBudgetSummary(activePlan, dailyOnlyAllocations, totalSpentVnd)
  const dailyBudgetVnd = calculateDailyBudget(baseSummary.totalExpenseBudgetVnd, cycle.totalDays)
  const summary: MonthlyBudgetSummary = {
    ...baseSummary,
    daysInMonth: cycle.totalDays,
    dailyBudgetVnd,
  }

  const { year, month: monthNum } = parseMonthId(month)
  const dailyStatuses = computeDailyStatuses(
    summary.totalExpenseBudgetVnd,
    cycle.totalDays,
    year,
    monthNum,
    transactions,
  )

  const todaySpent = calculateSpentToday(transactions, activeToday)
  const todayRemaining = dailyBudgetVnd - todaySpent
  const todayStatus: DailyBudgetStatus = {
    date: activeToday,
    dailyBudgetVnd,
    spentVnd: todaySpent,
    remainingVnd: todayRemaining,
    isOverBudget: todaySpent > dailyBudgetVnd,
  }

  // Sort descending by date, then by creation/transactionDate (only transactions up to activeToday)
  const txsUpToToday = enrichedTransactions.filter((tx) => tx.date <= activeToday)
  const sortedTxs = [...txsUpToToday].sort(compareTransactionsDesc)
  const recentTransactions: EnrichedTransaction[] = sortedTxs.slice(0, 5)

  return {
    summary,
    overview,
    dailyStatuses,
    todayStatus,
    recentTransactions,
    periodTransactionCount: txsUpToToday.length,
    cycle,
    totalExcludedBills,
    transactions,
  }
}
