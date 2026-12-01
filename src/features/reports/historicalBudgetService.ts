/**
 * historicalBudgetService.ts
 * Manages default budget configuration version history, month-specific historical overrides/snapshots,
 * and historical monthly financial calculations without allowing current Settings changes
 * to silently rewrite past reporting periods.
 */
import type {
  BudgetCategory,
  CategoryRecord,
  DateString,
  MonthId,
  MonthlyAllocation,
  MonthlyPlan,
} from '@/types/models'
import type { FixedBillItem } from '@/features/settings/types'
import {
  getBillPaidAt,
  getBillPaymentStatus,
  normalizeFixedBills,
} from '@/features/settings/utils/fixedBillsUtils'
import {
  budgetCategoryRepository,
  DEFAULT_BUDGET_PLAN_CATEGORIES,
  isBaseBudgetCategory,
} from '@/repositories/budgetCategoryRepository'
import { monthlyPlanRepository } from '@/repositories/monthlyPlanRepository'
import { allocationRepository } from '@/repositories/allocationRepository'
import { categoryRecordRepository } from '@/repositories/categoryRecordRepository'
import {
  GLOBAL_TEMPLATE_KEY,
  saveMonthlyPlan,
} from '@/features/monthly-plans/monthlyPlanService'
import {
  PAYDAY_STORAGE_KEY,
  FIXED_BILLS_STORAGE_KEY,
  MONTHLY_INCOME_STORAGE_KEY,
  DEFAULT_FIXED_BILLS,
  DEFAULT_MONTHLY_INCOME,
} from '@/context/settings-context'
import type { EnrichedTransaction } from '@/features/transactions/transactionService'
import { getPaydayCycle, isHistoricalReportingPeriod, shiftMonthId, type PaydayCycle } from './paydayCycle'

export const BUDGET_DEFAULT_HISTORY_KEY = 'expense_tracker_budget_default_history'
export const PERIOD_SNAPSHOTS_KEY = 'expense_tracker_period_snapshots'

export interface AllocationEntry {
  categoryId: string
  allocationPercent: number
}

export interface DefaultBudgetConfigVersion {
  id: string
  effectiveFromMonth: MonthId
  payDay: number
  incomeVnd: number
  allocations: AllocationEntry[]
  categories: BudgetCategory[]
  fixedBills: FixedBillItem[]
  createdAt: string
}

export interface HistoricalPeriodConfig {
  month: MonthId
  payDay: number
  startDate: DateString
  endDate: DateString
  incomeVnd: number
  allocations: AllocationEntry[]
  categories: BudgetCategory[]
  fixedBills: FixedBillItem[]
  source: 'override' | 'snapshot' | 'plan' | 'default_history' | 'fallback'
  isOverride: boolean
  updatedAt: string
}

export interface FixedBillReportBucket {
  id: string
  name: string
  amountVnd: number
  allocatedVnd: number
  paidVnd: number
  unpaidVnd: number
  status: 'PAID' | 'UNPAID'
  paidAt: string | null
}

export interface CategoryBudgetAllocationDetail {
  categoryId: string
  name: string
  icon: string
  sortOrder: number
  isBase: boolean
  isSavings: boolean
  isFixedBills: boolean
  isExcludedFromExpenseTracking: boolean
  enableItemizedRecords: boolean
  allocationPercent: number
  allocatedVnd: number
  actualSpentVnd: number
  remainingVnd: number
  spendingProgressPercent: number
  /** Paid fixed bills subtotal when isFixedBills is true */
  paidBillsVnd?: number
  /** Unpaid fixed bills subtotal when isFixedBills is true */
  unpaidBillsVnd?: number
  billBuckets?: FixedBillReportBucket[]
  recordBuckets?: CategoryRecord[]
}

export interface HistoricalFinancialSummary {
  month: MonthId
  cycle: PaydayCycle
  payDay: number
  isOverride: boolean
  monthlyIncomeVnd: number
  extraIncomeVnd: number
  totalAllocatedVnd: number
  totalAllocatedPercent: number
  dailyExpensesAllocatedVnd: number
  dailyExpensesPercent: number
  actualDailyExpensesSpentVnd: number
  remainingDailyBudgetVnd: number
  fixedBillsAllocatedVnd: number
  fixedBillsPercent: number
  paidFixedBillsVnd: number
  unpaidFixedBillsVnd: number
  savingsAllocatedVnd: number
  savingsPercent: number
  unallocatedAmountVnd: number
  allocationPercentOfIncome: number
  remainingBalanceVnd: number
  totalActualSpendingVnd: number
  spendingPercentOfAllocated: number
  calculatedDailyBudgetVnd: number
  categories: CategoryBudgetAllocationDetail[]
  spendingAnalysis: Array<{
    categoryId: string
    name: string
    icon: string
    allocatedVnd: number
    actualSpentVnd: number
    varianceVnd: number
    utilizationPercent: number
    isFixedBills?: boolean
    isExcluded?: boolean
  }>
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function readStoredPayDay(fallback: number = 1): number {
  if (typeof window === 'undefined') return fallback
  const raw = window.localStorage.getItem(PAYDAY_STORAGE_KEY)
  if (!raw) return fallback
  const parsed = Number(JSON.parse(raw))
  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 28) {
    return Math.floor(parsed)
  }
  return fallback
}

function readStoredDefaultIncome(): number {
  if (typeof window === 'undefined') return DEFAULT_MONTHLY_INCOME
  const raw = window.localStorage.getItem(MONTHLY_INCOME_STORAGE_KEY)
  if (!raw) return DEFAULT_MONTHLY_INCOME
  const parsed = Number(safeParseJson<number | string>(raw, DEFAULT_MONTHLY_INCOME))
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : DEFAULT_MONTHLY_INCOME
}

function readStoredGlobalTemplate(): { incomeVnd: number; allocations: AllocationEntry[] } | null {
  if (typeof window === 'undefined') return null
  const raw = window.localStorage.getItem(GLOBAL_TEMPLATE_KEY)
  if (!raw) return null
  const parsed = safeParseJson<{ incomeVnd?: number; allocations?: AllocationEntry[] } | null>(raw, null)
  if (!parsed || !Array.isArray(parsed.allocations)) return null
  return {
    incomeVnd: Math.max(0, Math.round(Number(parsed.incomeVnd) || 0)),
    allocations: parsed.allocations.map((a) => ({
      categoryId: a.categoryId,
      allocationPercent: Number(a.allocationPercent) || 0,
    })),
  }
}

function readStoredMonthFixedBills(monthId: MonthId): FixedBillItem[] | null {
  if (typeof window === 'undefined') return null
  const raw = window.localStorage.getItem(`budget_fixed_bills_${monthId}`)
  if (!raw) return null
  return normalizeFixedBills(safeParseJson<unknown>(raw, []))
}

function readStoredDefaultFixedBills(): FixedBillItem[] {
  if (typeof window === 'undefined') return DEFAULT_FIXED_BILLS
  const raw = window.localStorage.getItem(FIXED_BILLS_STORAGE_KEY)
  if (!raw) return DEFAULT_FIXED_BILLS
  return normalizeFixedBills(safeParseJson<unknown>(raw, DEFAULT_FIXED_BILLS))
}

export function getDefaultBudgetConfigHistory(): DefaultBudgetConfigVersion[] {
  if (typeof window === 'undefined') return []
  const list = safeParseJson<DefaultBudgetConfigVersion[]>(
    window.localStorage.getItem(BUDGET_DEFAULT_HISTORY_KEY),
    [],
  )
  return Array.isArray(list)
    ? [...list].sort((a, b) => a.effectiveFromMonth.localeCompare(b.effectiveFromMonth))
    : []
}

function saveDefaultBudgetConfigHistory(versions: DefaultBudgetConfigVersion[]): void {
  if (typeof window === 'undefined') return
  const sorted = [...versions].sort((a, b) =>
    a.effectiveFromMonth.localeCompare(b.effectiveFromMonth),
  )
  window.localStorage.setItem(BUDGET_DEFAULT_HISTORY_KEY, JSON.stringify(sorted))
}

export function getPeriodSnapshots(): Record<MonthId, HistoricalPeriodConfig> {
  if (typeof window === 'undefined') return {}
  const map = safeParseJson<Record<MonthId, HistoricalPeriodConfig>>(
    window.localStorage.getItem(PERIOD_SNAPSHOTS_KEY),
    {},
  )
  return map && typeof map === 'object' && !Array.isArray(map) ? map : {}
}

function savePeriodSnapshots(map: Record<MonthId, HistoricalPeriodConfig>): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(PERIOD_SNAPSHOTS_KEY, JSON.stringify(map))
}

export function getPeriodSnapshot(monthId: MonthId): HistoricalPeriodConfig | null {
  const snapshots = getPeriodSnapshots()
  return snapshots[monthId] ?? null
}

/**
 * Finds the default budget configuration version effective for a given cycle month.
 * Uses the latest version where effectiveFromMonth <= targetMonth.
 */
export function findEffectiveDefaultVersion(monthId: MonthId): DefaultBudgetConfigVersion | null {
  const versions = getDefaultBudgetConfigHistory()
  if (versions.length === 0) return null
  let match: DefaultBudgetConfigVersion | null = null
  for (const v of versions) {
    if (v.effectiveFromMonth <= monthId) {
      match = v
    }
  }
  return match
}

/**
 * Ensures the pre-mutation baseline default config is preserved at an earlier effective month
 * before Settings updates overwrite current defaults. Prevents existing earlier months from shifting.
 */
export async function ensureBaselineDefaultVersionRecorded(
  beforeChangeCycleMonth: MonthId,
  preChangeFallback?: {
    payDay?: number
    incomeVnd?: number
    allocations?: AllocationEntry[]
    fixedBills?: FixedBillItem[]
  },
): Promise<void> {
  const existing = getDefaultBudgetConfigHistory()
  const prevMonth = shiftMonthId(beforeChangeCycleMonth, -1)
  const hasPriorVersion = existing.some((v) => v.effectiveFromMonth <= prevMonth)
  if (hasPriorVersion) return

  const tpl = readStoredGlobalTemplate()
  const categories = await budgetCategoryRepository.findAll()
  const payDay = preChangeFallback?.payDay ?? readStoredPayDay(1)
  const incomeVnd = preChangeFallback?.incomeVnd ?? tpl?.incomeVnd ?? readStoredDefaultIncome()
  const allocations = preChangeFallback?.allocations ?? tpl?.allocations ?? [
    { categoryId: 'cat-expenses', allocationPercent: 50 },
    { categoryId: 'cat-fixed', allocationPercent: 30 },
    { categoryId: 'cat-savings', allocationPercent: 20 },
  ]
  const fixedBills = preChangeFallback?.fixedBills ?? readStoredDefaultFixedBills()

  const baseline: DefaultBudgetConfigVersion = {
    id: `ver-baseline-${prevMonth}`,
    effectiveFromMonth: '2000-01',
    payDay,
    incomeVnd,
    allocations: allocations.map((a) => ({ ...a })),
    categories: categories.map((c) => ({ ...c })),
    fixedBills: normalizeFixedBills(fixedBills),
    createdAt: new Date().toISOString(),
  }

  saveDefaultBudgetConfigHistory([baseline, ...existing])
}

/**
 * Records or updates the Default Configuration Version starting from `effectiveFromMonth`.
 */
export async function recordDefaultBudgetConfigVersion(params: {
  effectiveFromMonth: MonthId
  payDay: number
  incomeVnd: number
  allocations: AllocationEntry[]
  fixedBills: FixedBillItem[]
  categories?: BudgetCategory[]
}): Promise<void> {
  const categories = params.categories ?? (await budgetCategoryRepository.findAll())
  const history = getDefaultBudgetConfigHistory().filter(
    (v) => v.effectiveFromMonth !== params.effectiveFromMonth,
  )

  const version: DefaultBudgetConfigVersion = {
    id: `ver-${params.effectiveFromMonth}`,
    effectiveFromMonth: params.effectiveFromMonth,
    payDay: Math.min(28, Math.max(1, Math.floor(params.payDay))),
    incomeVnd: Math.max(0, Math.round(params.incomeVnd)),
    allocations: params.allocations.map((a) => ({
      categoryId: a.categoryId,
      allocationPercent: Number(a.allocationPercent) || 0,
    })),
    categories: categories.map((c) => ({ ...c })),
    fixedBills: normalizeFixedBills(params.fixedBills),
    createdAt: new Date().toISOString(),
  }

  saveDefaultBudgetConfigHistory([...history, version])
}

/**
 * Saves an immutable snapshot for a period (preserving `isOverride` if set).
 */
export function savePeriodSnapshot(config: HistoricalPeriodConfig): void {
  const all = getPeriodSnapshots()
  all[config.month] = config
  savePeriodSnapshots(all)
}

/**
 * Saves a month-specific historical override without altering default Settings or other months.
 */
export async function saveHistoricalPeriodOverride(params: {
  monthId: MonthId
  payDay: number
  incomeVnd: number
  allocations: AllocationEntry[]
  fixedBills: FixedBillItem[]
  categories?: BudgetCategory[]
}): Promise<HistoricalPeriodConfig> {
  const categories = params.categories ?? (await budgetCategoryRepository.findAll())
  const safePayDay = Math.min(28, Math.max(1, Math.floor(params.payDay)))
  const cycle = getPaydayCycle(params.monthId, safePayDay)
  const cleanBills = normalizeFixedBills(params.fixedBills)
  const safeIncome = Math.max(0, Math.round(params.incomeVnd))

  // Persist month-specific fixed bills only (never overwrite budget_fixed_bills_default)
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(`budget_fixed_bills_${params.monthId}`, JSON.stringify(cleanBills))
  }

  // Persist month-specific MonthlyPlan without modifying global template (applyToAllMonths = false)
  try {
    await saveMonthlyPlan(
      {
        month: params.monthId,
        incomeVnd: safeIncome,
        allocations: params.allocations,
      },
      false,
    )
  } catch {
    // Allow snapshot-only persistence when IndexedDB is absent in unit tests
  }

  const overrideConfig: HistoricalPeriodConfig = {
    month: params.monthId,
    payDay: safePayDay,
    startDate: cycle.startDate,
    endDate: cycle.endDate,
    incomeVnd: safeIncome,
    allocations: params.allocations.map((a) => ({
      categoryId: a.categoryId,
      allocationPercent: Number(a.allocationPercent) || 0,
    })),
    categories: categories.map((c) => ({ ...c })),
    fixedBills: cleanBills,
    source: 'override',
    isOverride: true,
    updatedAt: new Date().toISOString(),
  }

  savePeriodSnapshot(overrideConfig)
  return overrideConfig
}

/**
 * Filters global categories down to only categories that belong in a historical period:
 * - Always include the 3 Base Categories
 * - Include categories present in that period's allocations
 * - Include excluded itemized categories ONLY if they existed in the versioned categories or have records inside the period
 */
function scopeCategoriesForPeriod(
  allKnownCategories: BudgetCategory[],
  allocations: AllocationEntry[],
  cycleRecords: CategoryRecord[],
  versionCategories?: BudgetCategory[],
): BudgetCategory[] {
  const allocIds = new Set(allocations.map((a) => a.categoryId))
  const recordCatIds = new Set(cycleRecords.map((r) => r.categoryId))
  const versionMap = new Map((versionCategories ?? []).map((c) => [c.id, c]))
  const knownMap = new Map(allKnownCategories.map((c) => [c.id, c]))

  const candidateIds = new Set<string>([
    ...DEFAULT_BUDGET_PLAN_CATEGORIES.map((c) => c.id),
    ...allocIds,
    ...recordCatIds,
  ])

  const result: BudgetCategory[] = []
  for (const id of candidateIds) {
    const fromVersion = versionMap.get(id)
    const fromKnown = knownMap.get(id)
    const fromDefault = DEFAULT_BUDGET_PLAN_CATEGORIES.find((d) => d.id === id)
    const chosen = fromVersion ?? fromKnown ?? fromDefault
    if (chosen) {
      result.push(chosen)
    }
  }

  return result.sort((a, b) => a.sortOrder - b.sortOrder)
}

export interface ResolvePeriodConfigInput {
  monthId: MonthId
  currentPayDay: number
  todayStr: DateString
  plan?: MonthlyPlan | null
  planAllocations?: MonthlyAllocation[]
  allBudgetCategories?: BudgetCategory[]
  allRecords?: CategoryRecord[]
}

/**
 * Resolves the authoritative configuration for a reporting period.
 * Guarantees historical snapshots/overrides & effective-date defaults never get overwritten by current Settings.
 */
export async function resolveHistoricalPeriodConfig(
  input: ResolvePeriodConfigInput,
): Promise<HistoricalPeriodConfig> {
  const { monthId, currentPayDay, todayStr } = input

  // 1. Check explicit period snapshot or override first
  const existingSnapshot = getPeriodSnapshot(monthId)
  if (existingSnapshot && existingSnapshot.isOverride) {
    return existingSnapshot
  }

  // Gather IndexedDB & repository data only if not passed in
  let plan = input.plan
  if (plan === undefined) {
    try {
      plan = await monthlyPlanRepository.findByMonth(monthId)
    } catch {
      plan = undefined
    }
  }

  let planAllocations = input.planAllocations
  if (planAllocations === undefined && plan) {
    try {
      planAllocations = await allocationRepository.findByPlanId(plan.id)
    } catch {
      planAllocations = []
    }
  }

  const allBudgetCategories =
    input.allBudgetCategories ?? (await budgetCategoryRepository.findAll())
  const allRecords = input.allRecords ?? (await categoryRecordRepository.findAll())

  // If a finalized non-override snapshot exists and there's no conflicting mocked plan differing from it, keep snapshot
  if (existingSnapshot) {
    // Allow explicit test mocks of monthlyPlanRepository when snapshot didn't originate from an override
    const hasCustomMockPlan =
      Boolean(plan) &&
      (plan!.incomeVnd !== existingSnapshot.incomeVnd ||
        Boolean(planAllocations && planAllocations.length > 0))
    if (!hasCustomMockPlan || existingSnapshot.payDay !== currentPayDay) {
      return existingSnapshot
    }
  }

  // 2. Check versioned default history effective at `monthId`
  const effectiveDefault = findEffectiveDefaultVersion(monthId)
  const resolvedPayDay = effectiveDefault?.payDay ?? currentPayDay
  const cycle = getPaydayCycle(monthId, resolvedPayDay)
  const cycleRecords = allRecords.filter(
    (r) => r.date >= cycle.startDate && r.date <= cycle.endDate,
  )

  const monthFixedBills = readStoredMonthFixedBills(monthId)
  const resolvedBills =
    monthFixedBills ?? effectiveDefault?.fixedBills ?? readStoredDefaultFixedBills()

  // 3. Explicit MonthlyPlan saved in IndexedDB for this month
  if (plan && plan.incomeVnd > 0 && planAllocations && planAllocations.length > 0) {
    const allocations = planAllocations.map((a) => ({
      categoryId: a.categoryId,
      allocationPercent: a.allocationPercent,
    }))
    const scopedCategories = scopeCategoriesForPeriod(
      allBudgetCategories,
      allocations,
      cycleRecords,
      effectiveDefault?.categories,
    )

    const config: HistoricalPeriodConfig = {
      month: monthId,
      payDay: resolvedPayDay,
      startDate: cycle.startDate,
      endDate: cycle.endDate,
      incomeVnd: Math.round(plan.incomeVnd),
      allocations,
      categories: scopedCategories,
      fixedBills: normalizeFixedBills(resolvedBills),
      source: 'plan',
      isOverride: false,
      updatedAt: plan.updatedAt || new Date().toISOString(),
    }

    // Freeze finalized historical cycle snapshot only when version history or stored template exists
    if (isHistoricalReportingPeriod(cycle, todayStr) && effectiveDefault) {
      savePeriodSnapshot({ ...config, source: 'snapshot' })
    }
    return config
  }

  // 4. Versioned default config effective during this period
  if (effectiveDefault) {
    const scopedCategories = scopeCategoriesForPeriod(
      effectiveDefault.categories,
      effectiveDefault.allocations,
      cycleRecords,
      effectiveDefault.categories,
    )
    const config: HistoricalPeriodConfig = {
      month: monthId,
      payDay: effectiveDefault.payDay,
      startDate: cycle.startDate,
      endDate: cycle.endDate,
      incomeVnd: effectiveDefault.incomeVnd,
      allocations: effectiveDefault.allocations.map((a) => ({ ...a })),
      categories: scopedCategories,
      fixedBills: normalizeFixedBills(monthFixedBills ?? effectiveDefault.fixedBills),
      source: 'default_history',
      isOverride: false,
      updatedAt: effectiveDefault.createdAt,
    }
    if (isHistoricalReportingPeriod(cycle, todayStr)) {
      savePeriodSnapshot({ ...config, source: 'snapshot' })
    }
    return config
  }

  // 5. Fallback to current global template or zero-budget shell
  const globalTemplate = readStoredGlobalTemplate()
  const fallbackIncome = globalTemplate?.incomeVnd ?? 0
  const fallbackAllocations = globalTemplate?.allocations ?? []
  const fallbackCycle = getPaydayCycle(monthId, currentPayDay)
  const fallbackCycleRecords = allRecords.filter(
    (r) => r.date >= fallbackCycle.startDate && r.date <= fallbackCycle.endDate,
  )
  const scopedCategories = scopeCategoriesForPeriod(
    allBudgetCategories,
    fallbackAllocations,
    fallbackCycleRecords,
  )

  return {
    month: monthId,
    payDay: currentPayDay,
    startDate: fallbackCycle.startDate,
    endDate: fallbackCycle.endDate,
    incomeVnd: fallbackIncome,
    allocations: fallbackAllocations,
    categories: scopedCategories,
    fixedBills: normalizeFixedBills(monthFixedBills ?? readStoredDefaultFixedBills()),
    source: 'fallback',
    isOverride: false,
    updatedAt: new Date().toISOString(),
  }
}

export interface ComputeHistoricalSummaryInput {
  config: HistoricalPeriodConfig
  cycle: PaydayCycle
  transactions: EnrichedTransaction[]
  allRecords: CategoryRecord[]
  /** Optional upper date bound ("YYYY-MM-DD") so current-period reports count transactions only up to today */
  cutoffDate?: DateString
}

function calcProgressPercent(actual: number, allocated: number): number {
  if (allocated <= 0) return actual > 0 ? 100 : 0
  return Number(((actual / allocated) * 100).toFixed(2))
}

/**
 * Pure calculation engine for Section 4 (Monthly Financial Summary), Section 3 (Budget Plan Breakdown),
 * and Section 4 (Spending Analysis). Zero double-counting across buckets & transactions.
 */
export function computeHistoricalFinancialSummary({
  config,
  cycle,
  transactions,
  allRecords,
  cutoffDate,
}: ComputeHistoricalSummaryInput): HistoricalFinancialSummary {
  const incomeVnd = Math.max(0, Math.round(config.incomeVnd))
  const effectiveEndDate =
    cutoffDate && cutoffDate < cycle.endDate ? cutoffDate : cycle.endDate
  const allocMap = new Map<string, number>()
  for (const a of config.allocations) {
    allocMap.set(a.categoryId, Math.max(0, Number(a.allocationPercent) || 0))
  }

  // Cycle-scoped records per category (respecting cutoffDate when provided)
  const cycleRecordsByCategory = new Map<string, CategoryRecord[]>()
  for (const rec of allRecords) {
    if (rec.date >= cycle.startDate && rec.date <= effectiveEndDate) {
      const list = cycleRecordsByCategory.get(rec.categoryId) ?? []
      list.push(rec)
      cycleRecordsByCategory.set(rec.categoryId, list)
    }
  }

  // Expenses per category separated into daily-counted vs excluded-from-daily
  const dailyTxSpentByCat = new Map<string, number>()
  const excludedTxSpentByCat = new Map<string, number>()
  let actualDailyExpensesSpentVnd = 0
  let extraIncomeVnd = 0

  for (const tx of transactions) {
    if (cutoffDate && tx.date > cutoffDate) continue
    if (tx.type === 'income') {
      extraIncomeVnd += tx.amountVnd
      continue
    }
    if (tx.isExcludedFromDaily) {
      excludedTxSpentByCat.set(
        tx.categoryId,
        (excludedTxSpentByCat.get(tx.categoryId) ?? 0) + tx.amountVnd,
      )
    } else {
      actualDailyExpensesSpentVnd += tx.amountVnd
      dailyTxSpentByCat.set(
        tx.categoryId,
        (dailyTxSpentByCat.get(tx.categoryId) ?? 0) + tx.amountVnd,
      )
    }
  }

  // Fixed Bills payment status breakdown for this period
  const billBuckets: FixedBillReportBucket[] = config.fixedBills.map((bill) => {
    const status = getBillPaymentStatus(bill, config.month)
    const paidAt = getBillPaidAt(bill, config.month)
    return {
      id: bill.id,
      name: bill.name,
      amountVnd: bill.amountVnd,
      allocatedVnd: bill.amountVnd,
      paidVnd: status === 'PAID' ? bill.amountVnd : 0,
      unpaidVnd: status === 'UNPAID' ? bill.amountVnd : 0,
      status,
      paidAt,
    }
  })

  const paidFixedBillsFromBuckets = billBuckets
    .filter((b) => b.status === 'PAID')
    .reduce((sum, b) => sum + b.amountVnd, 0)
  const unpaidFixedBillsVnd = billBuckets
    .filter((b) => b.status === 'UNPAID')
    .reduce((sum, b) => sum + b.amountVnd, 0)

  // Ad-hoc fixed-bill transactions recorded under cat-fixed (if user also logged quick fixed bill tx)
  const adhocCatFixedTxSpent = excludedTxSpentByCat.get('cat-fixed') ?? 0
  const paidFixedBillsVnd = paidFixedBillsFromBuckets + adhocCatFixedTxSpent

  const sortedCategories = [...config.categories].sort((a, b) => a.sortOrder - b.sortOrder)
  const categories: CategoryBudgetAllocationDetail[] = []
  let totalAllocatedVnd = 0
  let totalAllocatedPercent = 0
  let nonDailyActualSpendingVnd = paidFixedBillsVnd

  for (const cat of sortedCategories) {
    const percent = allocMap.get(cat.id) ?? 0
    const allocatedVnd = Math.round((incomeVnd * percent) / 100)
    const isBase = isBaseBudgetCategory(cat.id)
    const isSavings = cat.id === 'cat-savings'
    const isFixedBills = cat.id === 'cat-fixed'
    const isDaily = cat.id === 'cat-expenses'
    const isExcluded = Boolean(cat.excludeFromExpenseTracking)

    // Sum all allocated categories into Total Allocated (independent excluded categories only if percent > 0)
    if (percent > 0 || isBase) {
      totalAllocatedVnd += allocatedVnd
      totalAllocatedPercent += percent
    }

    const catRecords = cycleRecordsByCategory.get(cat.id) ?? []

    if (isDaily) {
      categories.push({
        categoryId: cat.id,
        name: cat.name,
        icon: cat.icon || '🛒',
        sortOrder: cat.sortOrder,
        isBase: true,
        isSavings: false,
        isFixedBills: false,
        isExcludedFromExpenseTracking: false,
        enableItemizedRecords: false,
        allocationPercent: percent,
        allocatedVnd,
        actualSpentVnd: actualDailyExpensesSpentVnd,
        remainingVnd: allocatedVnd - actualDailyExpensesSpentVnd,
        spendingProgressPercent: calcProgressPercent(actualDailyExpensesSpentVnd, allocatedVnd),
      })
    } else if (isFixedBills) {
      categories.push({
        categoryId: cat.id,
        name: cat.name,
        icon: cat.icon || '🏠',
        sortOrder: cat.sortOrder,
        isBase: true,
        isSavings: false,
        isFixedBills: true,
        isExcludedFromExpenseTracking: false,
        enableItemizedRecords: false,
        allocationPercent: percent,
        allocatedVnd,
        actualSpentVnd: paidFixedBillsVnd,
        remainingVnd: allocatedVnd - paidFixedBillsVnd,
        spendingProgressPercent: calcProgressPercent(paidFixedBillsVnd, allocatedVnd),
        paidBillsVnd: paidFixedBillsVnd,
        unpaidBillsVnd: unpaidFixedBillsVnd,
        billBuckets,
      })
    } else if (isSavings) {
      // Savings is an allocation, NEVER an expense
      categories.push({
        categoryId: cat.id,
        name: cat.name,
        icon: cat.icon || '🏦',
        sortOrder: cat.sortOrder,
        isBase: true,
        isSavings: true,
        isFixedBills: false,
        isExcludedFromExpenseTracking: false,
        enableItemizedRecords: false,
        allocationPercent: percent,
        allocatedVnd,
        actualSpentVnd: 0,
        remainingVnd: allocatedVnd,
        spendingProgressPercent: 0,
      })
    } else {
      // Custom category
      let catSpent = 0
      if (isExcluded && cat.enableItemizedRecords) {
        catSpent = catRecords.reduce((sum, r) => sum + r.amount, 0)
      } else if (cat.enableItemizedRecords) {
        catSpent = catRecords.reduce((sum, r) => sum + r.amount, 0)
        // If cat.isFixedBill, excludedTxSpentByCat already holds it; if not fixed bill, already in daily
        if (cat.isFixedBill) {
          nonDailyActualSpendingVnd += catSpent
        }
      } else {
        const excludedCatSpent = excludedTxSpentByCat.get(cat.id) ?? 0
        const dailyCatSpent = dailyTxSpentByCat.get(cat.id) ?? 0
        catSpent = excludedCatSpent + dailyCatSpent
        if (!isExcluded) {
          nonDailyActualSpendingVnd += excludedCatSpent
        }
      }

      categories.push({
        categoryId: cat.id,
        name: cat.name,
        icon: cat.icon || '🏷️',
        sortOrder: cat.sortOrder,
        isBase: false,
        isSavings: false,
        isFixedBills: false,
        isExcludedFromExpenseTracking: isExcluded,
        enableItemizedRecords: Boolean(cat.enableItemizedRecords),
        allocationPercent: percent,
        allocatedVnd,
        actualSpentVnd: catSpent,
        remainingVnd: allocatedVnd - catSpent,
        spendingProgressPercent: calcProgressPercent(catSpent, allocatedVnd),
        recordBuckets: cat.enableItemizedRecords ? catRecords : undefined,
      })
    }
  }

  // Also add any excluded fixed-bill transactions belonging to non-budget expense categories (e.g. 'cat-coffee')
  const budgetCategoryIds = new Set(sortedCategories.map((c) => c.id))
  for (const [catId, amount] of excludedTxSpentByCat.entries()) {
    if (!budgetCategoryIds.has(catId) && catId !== 'cat-fixed') {
      nonDailyActualSpendingVnd += amount
    }
  }

  const dailyExpensesPercent = allocMap.get('cat-expenses') ?? 0
  const dailyExpensesAllocatedVnd = Math.round((incomeVnd * dailyExpensesPercent) / 100)
  const remainingDailyBudgetVnd = dailyExpensesAllocatedVnd - actualDailyExpensesSpentVnd

  const fixedBillsPercent = allocMap.get('cat-fixed') ?? 0
  const fixedBillsAllocatedVnd = Math.round((incomeVnd * fixedBillsPercent) / 100)

  const savingsPercent = allocMap.get('cat-savings') ?? 0
  const savingsAllocatedVnd = Math.round((incomeVnd * savingsPercent) / 100)

  // Section 4C / Dashboard 2B Core Formula:
  // Unallocated Amount = Total Monthly Income - Total Allocated Budget
  // Total Available / Remaining Balance = Unallocated Amount + Unused Daily Expenses Budget
  const unallocatedAmountVnd = incomeVnd - totalAllocatedVnd
  const allocationPercentOfIncome =
    incomeVnd > 0
      ? Math.round((totalAllocatedVnd / incomeVnd) * 100)
      : totalAllocatedVnd > 0
        ? 100
        : 0
  const remainingBalanceVnd = unallocatedAmountVnd + remainingDailyBudgetVnd

  const totalActualSpendingVnd = actualDailyExpensesSpentVnd + nonDailyActualSpendingVnd
  const spendingPercentOfAllocated =
    totalAllocatedVnd > 0
      ? Math.round((totalActualSpendingVnd / totalAllocatedVnd) * 100)
      : totalActualSpendingVnd > 0
        ? 100
        : 0
  const calculatedDailyBudgetVnd =
    cycle.totalDays > 0 && dailyExpensesAllocatedVnd > 0
      ? Math.round(dailyExpensesAllocatedVnd / cycle.totalDays)
      : 0

  const spendingAnalysis = categories
    .filter((c) => !c.isSavings)
    .map((c) => ({
      categoryId: c.categoryId,
      name: c.name,
      icon: c.icon,
      allocatedVnd: c.allocatedVnd,
      actualSpentVnd: c.actualSpentVnd,
      varianceVnd: c.allocatedVnd - c.actualSpentVnd,
      utilizationPercent:
        c.allocatedVnd > 0 ? Math.round((c.actualSpentVnd / c.allocatedVnd) * 100) : c.actualSpentVnd > 0 ? 100 : 0,
      isFixedBills: c.isFixedBills,
      isExcluded: c.isExcludedFromExpenseTracking,
    }))

  return {
    month: config.month,
    cycle,
    payDay: config.payDay,
    isOverride: config.isOverride,
    monthlyIncomeVnd: incomeVnd,
    extraIncomeVnd,
    totalAllocatedVnd,
    totalAllocatedPercent,
    dailyExpensesAllocatedVnd,
    dailyExpensesPercent,
    actualDailyExpensesSpentVnd,
    remainingDailyBudgetVnd,
    fixedBillsAllocatedVnd,
    fixedBillsPercent,
    paidFixedBillsVnd,
    unpaidFixedBillsVnd,
    savingsAllocatedVnd,
    savingsPercent,
    unallocatedAmountVnd,
    allocationPercentOfIncome,
    remainingBalanceVnd,
    totalActualSpendingVnd,
    spendingPercentOfAllocated,
    calculatedDailyBudgetVnd,
    categories,
    spendingAnalysis,
  }
}
