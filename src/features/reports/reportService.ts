/**
 * reportService.ts
 * Data orchestration layer for custom payday cycle monthly reports.
 * Implements 3-state time logic (Past, Today, Future) and dynamic Safe-to-Spend.
 */
import { monthlyPlanRepository } from '@/repositories/monthlyPlanRepository'
import { allocationRepository } from '@/repositories/allocationRepository'
import { transactionRepository } from '@/repositories/transactionRepository'
import { categoryRepository } from '@/repositories/categoryRepository'
import { budgetCategoryRepository } from '@/repositories/budgetCategoryRepository'
import { calculateTotalBudget } from '@/domain/budgetCalculator'
import {
  calculateDynamicBudget,
  calculatePassedDays,
  calculateSpentToDate,
} from '@/domain/dynamicBudgetCalculator'
import { parseDateString, getTodayString } from '@/services/dateService'
import { isBefore, isSameDay, isAfter } from 'date-fns'
import {
  getPaydayCycle,
  computeCycleProgress,
  isHistoricalReportingPeriod,
  type PaydayCycle,
  type CycleBudgetProgress,
} from './paydayCycle'
import { syncCycleSnapshots } from './snapshotService'
import {
  resolveHistoricalPeriodConfig,
  computeHistoricalFinancialSummary,
  type HistoricalPeriodConfig,
  type HistoricalFinancialSummary,
} from './historicalBudgetService'
import { categoryRecordRepository } from '@/repositories/categoryRecordRepository'
import type { MonthId, DateString, ExpenseCategory, MonthlyAllocation } from '@/types/models'
import type { EnrichedTransaction } from '@/features/transactions/transactionService'
import { getEffectiveCycleTransactions } from '@/features/categories/categoryRecordService'

export interface DayReportItem {
  date: DateString
  dayNumber: number
  dailyLimitVnd: number
  spentVnd: number
  balanceVnd: number
  isToday: boolean
  isFuture: boolean
  isPast: boolean
}

export interface CategorySpending {
  categoryId: string
  name: string
  icon: string
  totalVnd: number
  percent: number
}

export interface CycleReportData {
  cycle: PaydayCycle
  progress: CycleBudgetProgress
  dailyItems: DayReportItem[]
  dailySpentMap: Record<DateString, number>
  categoryBreakdown: CategorySpending[]
  transactions: EnrichedTransaction[]
  baseDailyLimit: number
  safeToSpend: number
  totalDailySpent: number
  totalExcludedBills: number
  totalExtraIncome: number
  averageDailySpend: number
  activeSpendingDays: number
  averageActiveLimit: number
  dailyLimitSnapshots: Record<DateString, number>
  isHistorical: boolean
  effectivePayDay: number
  historicalConfig: HistoricalPeriodConfig
  historicalSummary?: HistoricalFinancialSummary
}

export async function getCycleReportData(
  monthId: MonthId,
  payDay: number = 19,
  todayStr?: DateString,
): Promise<CycleReportData> {
  const nowStr = todayStr || getTodayString()

  // Resolve configuration & payday for this period cleanly (respecting historical snapshots/overrides)
  let plan = null
  let planAllocations: MonthlyAllocation[] = []
  try {
    plan = (await monthlyPlanRepository.findByMonth(monthId)) ?? null
    if (plan) {
      planAllocations = await allocationRepository.findByPlanId(plan.id)
    }
  } catch {
    plan = null
    planAllocations = []
  }

  const [expenseCategories, budgetCategories, allRecords] = await Promise.all([
    categoryRepository.findAll(),
    budgetCategoryRepository.findAll(),
    categoryRecordRepository.findAll(),
  ])

  const historicalConfig = await resolveHistoricalPeriodConfig({
    monthId,
    currentPayDay: payDay,
    todayStr: nowStr,
    plan,
    planAllocations,
    allBudgetCategories: budgetCategories,
    allRecords,
  })

  const effectivePayDay = historicalConfig.payDay
  const cycle = getPaydayCycle(monthId, effectivePayDay)
  const isHistorical = isHistoricalReportingPeriod(cycle, nowStr)

  const rawTxs = await transactionRepository.findByDateRange(cycle.startDate, cycle.endDate)

  // Merge Expense categories + period-scoped Budget categories for transaction display
  const activeBudgetCategories = isHistorical ? historicalConfig.categories : budgetCategories
  const mergedCategoryMap = new Map<string, ExpenseCategory>()
  for (const c of activeBudgetCategories) {
    mergedCategoryMap.set(c.id, c)
  }
  for (const c of expenseCategories) {
    const budgetCat = mergedCategoryMap.get(c.id)
    mergedCategoryMap.set(c.id, budgetCat ? { ...c, ...budgetCat, name: c.name, icon: c.icon } : c)
  }
  const categories = Array.from(mergedCategoryMap.values())

  const effectiveTxs = await getEffectiveCycleTransactions(
    rawTxs,
    categories,
    cycle.startDate,
    cycle.endDate,
  )

  const categoryMap = mergedCategoryMap
  const transactions: EnrichedTransaction[] = effectiveTxs.map((tx) => {
    const cat = categoryMap.get(tx.categoryId)
    return {
      ...tx,
      categoryName: cat?.name ?? 'Other',
      categoryIcon: cat?.icon ?? '💸',
    }
  })

  // 1. Transaction totals breakdown
  // Total daily expenses spent in cycle (excluding fixed bills and excluding income)
  const totalDailySpent = transactions
    .filter((tx) => tx.type !== 'income' && !tx.isExcludedFromDaily)
    .reduce((sum, tx) => sum + tx.amountVnd, 0)

  // Extra income recorded in cycle
  const totalExtraIncome = transactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amountVnd, 0)

  // Fixed bills recorded in cycle
  const totalExcludedBills = transactions
    .filter((tx) => tx.type !== 'income' && Boolean(tx.isExcludedFromDaily))
    .reduce((sum, tx) => sum + tx.amountVnd, 0)

  // Total expenses across the cycle (including fixed bills, excluding income)
  const totalExpenseVnd = transactions
    .filter((tx) => tx.type !== 'income')
    .reduce((sum, tx) => sum + tx.amountVnd, 0)

  // 2. Compute Daily Expenses budget (cat-expenses) from resolved historical/current configuration
  let budgetVnd = 0
  if (historicalConfig.incomeVnd > 0 && historicalConfig.allocations.length > 0) {
    const expenseAllocations = historicalConfig.allocations.filter((a) => a.categoryId === 'cat-expenses')
    const activeAllocations =
      expenseAllocations.length > 0 ? expenseAllocations : historicalConfig.allocations
    if (activeAllocations.length > 0) {
      budgetVnd = calculateTotalBudget(historicalConfig.incomeVnd, activeAllocations)
    }
  }

  const todayDateObj = parseDateString(nowStr)
  const baseDailyLimit = cycle.totalDays > 0 ? Math.round(budgetVnd / cycle.totalDays) : 0

  // 3. Compute overall cycle progress against Daily Expenses budget
  const effectiveBudget = budgetVnd + totalExtraIncome
  const progress = computeCycleProgress(effectiveBudget, totalDailySpent, cycle, nowStr)

  // 4. Group daily spent (strictly daily expenses, excluding fixed bills)
  const dailySpentMap: Record<DateString, number> = {}
  for (const date of cycle.days) {
    dailySpentMap[date] = 0
  }
  for (const tx of transactions) {
    if (tx.type !== 'income' && !tx.isExcludedFromDaily) {
      dailySpentMap[tx.date] = (dailySpentMap[tx.date] || 0) + tx.amountVnd
    }
  }

  // 5. Dynamic Safe-to-Spend for Today
  const passedDays = calculatePassedDays(cycle, nowStr)
  const spentToDate = calculateSpentToDate(transactions, cycle.startDate, nowStr)
  const dynamicResult = calculateDynamicBudget({
    totalDays: cycle.totalDays,
    passedDays,
    baseBudget: budgetVnd,
    spentToDate,
    totalExtraIncome,
  })
  const safeToSpend = dynamicResult.todayLimit

  // Calculate Average Daily Spend: strictly from start of cycle up to yesterday (excluding today and future)
  // Step 1: Filter past daily expenses (transactionDate < today, type !== 'income', and !isExcludedFromDaily)
  // Normalize today: reset hours, minutes, seconds, milliseconds to 00:00:00 for strict time comparison
  const normalizedToday = parseDateString(nowStr)
  normalizedToday.setHours(0, 0, 0, 0)

  const validDailyExpenses = transactions.filter((tx) => {
    const isExpense = tx.type !== 'income'
    const isNotFixedBill = !tx.isExcludedFromDaily

    // Normalize transaction date: prefer transactionDate ISO string, fallback to tx.date
    let txDate: Date
    if (tx.transactionDate) {
      const parsed = new Date(tx.transactionDate)
      txDate = isNaN(parsed.getTime()) ? parseDateString(tx.date) : parsed
    } else {
      txDate = parseDateString(tx.date)
    }

    // Must be within cycle boundaries and strictly before today (yesterday or earlier)
    const inCycleRange = tx.date >= cycle.startDate && tx.date <= cycle.endDate
    const isBeforeToday = tx.date < nowStr && (txDate < normalizedToday || tx.date < nowStr)

    return isExpense && isNotFixedBill && inCycleRange && isBeforeToday
  })

  // Step 2: Count unique days with actual spending transactions (Active Days) from past records
  const activeDaysSet = new Set<string>()
  let totalValidSpent = 0

  for (const tx of validDailyExpenses) {
    totalValidSpent += Number(tx.amountVnd) || 0
    // Normalize date to YYYY-MM-DD
    const dateKey = tx.date || (tx.transactionDate ? tx.transactionDate.slice(0, 10) : '')
    if (dateKey) {
      activeDaysSet.add(dateKey)
    }
  }

  const activeSpendingDays = activeDaysSet.size

  // Step 3: Compute average daily spend (safely handling activeSpendingDays === 0)
  const averageDailySpend =
    activeSpendingDays > 0 ? Math.round(totalValidSpent / activeSpendingDays) : 0

  // Synchronize and retrieve daily limit snapshots for historical consistency
  const dailyLimitSnapshots = syncCycleSnapshots({
    cycle,
    budgetVnd,
    transactions,
    todayStr: nowStr,
  })

  // Step 4: Calculate Average Active Limit for dynamic benchmark comparison
  // For each past active day, get its exact limit (from snapshot if available, else baseDailyLimit)
  const getLimitForDate = (dateStr: DateString): number => {
    if (dailyLimitSnapshots[dateStr] !== undefined) {
      return dailyLimitSnapshots[dateStr]
    }
    const cellDateObj = parseDateString(dateStr)
    if (isBefore(cellDateObj, todayDateObj)) {
      return baseDailyLimit
    }
    return safeToSpend
  }

  let totalActiveLimit = 0
  for (const dateStr of activeDaysSet) {
    totalActiveLimit += getLimitForDate(dateStr)
  }

  const averageActiveLimit =
    activeSpendingDays > 0 ? Math.round(totalActiveLimit / activeSpendingDays) : baseDailyLimit

  // 6. Standardized 3-State Time Logic with Snapshot Data:
  // - Bước 1: Kiểm tra xem ngày đó đã có Hạn mức Snapshot được lưu chưa.
  // - Bước 2: Nếu ĐÃ CÓ snapshot, sử dụng giá trị snapshot đó làm Hạn mức (Limit) cho ngày đó.
  // - Bước 3: Nếu CHƯA CÓ snapshot (ngày hôm nay chưa kết thúc, hoặc ngày tương lai), tính bằng Flex Budget (safeToSpend).
  const dailyItems: DayReportItem[] = cycle.days.map((date) => {
    const dayNumber = parseInt(date.slice(8), 10)
    const cellDateObj = parseDateString(date)

    const spentVnd = dailySpentMap[date] || 0

    const isPast = isBefore(cellDateObj, todayDateObj)
    const isToday = isSameDay(cellDateObj, todayDateObj)
    const isFuture = isAfter(cellDateObj, todayDateObj)

    const snapshotLimit = dailyLimitSnapshots[date]

    let limitVnd: number
    let balanceVnd: number

    if (snapshotLimit !== undefined) {
      limitVnd = snapshotLimit
      balanceVnd = limitVnd - spentVnd
    } else {
      limitVnd = safeToSpend
      balanceVnd = isFuture ? limitVnd : limitVnd - spentVnd
    }

    return {
      date,
      dayNumber,
      dailyLimitVnd: limitVnd,
      spentVnd,
      balanceVnd,
      isToday,
      isPast,
      isFuture,
    }
  })

  // 7. Category breakdown for this cycle (strictly expenses)
  const catMap = new Map<string, number>()
  for (const tx of transactions) {
    if (tx.type !== 'income') {
      catMap.set(tx.categoryId, (catMap.get(tx.categoryId) || 0) + tx.amountVnd)
    }
  }

  const categoryBreakdown: CategorySpending[] = Array.from(catMap.entries())
    .map(([categoryId, catTotal]) => {
      const cat = categoryMap.get(categoryId)
      return {
        categoryId,
        name: cat?.name ?? 'Other',
        icon: cat?.icon ?? '💸',
        totalVnd: catTotal,
        percent: totalExpenseVnd > 0 ? Math.round((catTotal / totalExpenseVnd) * 100) : 0,
      }
    })
    .sort((a, b) => b.totalVnd - a.totalVnd)

  const historicalSummary = isHistorical
    ? computeHistoricalFinancialSummary({
        config: historicalConfig,
        cycle,
        transactions,
        allRecords,
      })
    : undefined

  return {
    cycle,
    progress,
    dailyItems,
    dailySpentMap,
    categoryBreakdown,
    transactions,
    baseDailyLimit,
    safeToSpend,
    totalDailySpent,
    totalExcludedBills,
    totalExtraIncome,
    averageDailySpend,
    activeSpendingDays,
    averageActiveLimit,
    dailyLimitSnapshots,
    isHistorical,
    effectivePayDay,
    historicalConfig,
    historicalSummary,
  }
}
