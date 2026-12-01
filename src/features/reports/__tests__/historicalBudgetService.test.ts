import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  computeHistoricalFinancialSummary,
  ensureBaselineDefaultVersionRecorded,
  recordDefaultBudgetConfigVersion,
  resolveHistoricalPeriodConfig,
  saveHistoricalPeriodOverride,
  type HistoricalPeriodConfig,
} from '../historicalBudgetService'
import { getPaydayCycle } from '../paydayCycle'
import { DEFAULT_BUDGET_PLAN_CATEGORIES, budgetCategoryRepository } from '@/repositories/budgetCategoryRepository'
import { monthlyPlanRepository } from '@/repositories/monthlyPlanRepository'
import { allocationRepository } from '@/repositories/allocationRepository'
import type { EnrichedTransaction } from '@/features/transactions/transactionService'
import type { BudgetCategory, CategoryRecord } from '@/types/models'

describe('historicalBudgetService - Calculations & Configuration History', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    vi.spyOn(monthlyPlanRepository, 'findByMonth').mockResolvedValue(undefined)
    vi.spyOn(allocationRepository, 'findByPlanId').mockResolvedValue([])
  })

  const makeConfig = (overrides: Partial<HistoricalPeriodConfig> = {}): HistoricalPeriodConfig => ({
    month: '2026-10',
    payDay: 19,
    startDate: '2026-10-19',
    endDate: '2026-11-18',
    incomeVnd: 11_500_000,
    allocations: [
      { categoryId: 'cat-expenses', allocationPercent: 45 },
      { categoryId: 'cat-fixed', allocationPercent: 35 },
      { categoryId: 'cat-savings', allocationPercent: 20 },
    ],
    categories: DEFAULT_BUDGET_PLAN_CATEGORIES,
    fixedBills: [
      {
        id: 'fb-rent',
        name: 'Rent',
        amountVnd: 3_500_000,
        paymentHistory: { '2026-10': { status: 'PAID', paidAt: '2026-10-20T00:00:00Z' } },
      },
      {
        id: 'fb-net',
        name: 'Internet',
        amountVnd: 525_000,
        paymentHistory: { '2026-10': { status: 'UNPAID', paidAt: null } },
      },
    ],
    source: 'snapshot',
    isOverride: false,
    updatedAt: '2026-11-19T00:00:00Z',
    ...overrides,
  })

  const makeTx = (partial: Partial<EnrichedTransaction>): EnrichedTransaction => ({
    id: 'tx-1',
    monthlyPlanId: 'p1',
    categoryId: 'cat-expenses',
    amountVnd: 100_000,
    date: '2026-10-25',
    type: 'expense',
    status: 'cleared',
    isExcludedFromDaily: false,
    categoryName: 'Daily Expenses',
    categoryIcon: '🛒',
    createdAt: '',
    updatedAt: '',
    ...partial,
  })

  it('computes Monthly Financial Summary matching prompt formula (income == allocations, with remaining daily budget)', () => {
    const config = makeConfig()
    const cycle = getPaydayCycle('2026-10', 19)
    const summary = computeHistoricalFinancialSummary({
      config,
      cycle,
      transactions: [makeTx({ amountVnd: 4_500_000 })],
      allRecords: [],
    })

    // Daily = 5,175,000; Fixed = 4,025,000; Savings = 2,300,000 -> Total Allocated = 11,500,000
    expect(summary.monthlyIncomeVnd).toBe(11_500_000)
    expect(summary.totalAllocatedVnd).toBe(11_500_000)
    expect(summary.dailyExpensesAllocatedVnd).toBe(5_175_000)
    expect(summary.actualDailyExpensesSpentVnd).toBe(4_500_000)
    expect(summary.remainingDailyBudgetVnd).toBe(675_000)
    // Remaining Balance = 11,500,000 - 11,500,000 + 675,000 = 675,000
    expect(summary.remainingBalanceVnd).toBe(675_000)

    // Paid vs Unpaid Fixed Bills (unpaid MUST NOT be counted as expense)
    expect(summary.paidFixedBillsVnd).toBe(3_500_000)
    expect(summary.unpaidFixedBillsVnd).toBe(525_000)
    // Savings is NOT counted as actual spending
    expect(summary.totalActualSpendingVnd).toBe(4_500_000 + 3_500_000)
    const savingsRow = summary.categories.find((c) => c.categoryId === 'cat-savings')!
    expect(savingsRow.allocatedVnd).toBe(2_300_000)
    expect(savingsRow.actualSpentVnd).toBe(0)
  })

  it('handles income > allocations, allocations > income, and overspent negative daily budget', () => {
    const cycle = getPaydayCycle('2026-10', 19)

    // 1. Income exceeds allocations (12M income, 90% = 10.8M allocated, 4.8M daily, spent 4M -> +800k daily -> +2M final)
    const surplus = computeHistoricalFinancialSummary({
      config: makeConfig({
        incomeVnd: 12_000_000,
        allocations: [
          { categoryId: 'cat-expenses', allocationPercent: 40 },
          { categoryId: 'cat-fixed', allocationPercent: 30 },
          { categoryId: 'cat-savings', allocationPercent: 20 },
        ],
      }),
      cycle,
      transactions: [makeTx({ amountVnd: 4_000_000 })],
      allRecords: [],
    })
    expect(surplus.totalAllocatedVnd).toBe(10_800_000)
    expect(surplus.remainingBalanceVnd).toBe(12_000_000 - 10_800_000 + 800_000)

    // 2. Allocations exceed income (10M income, 110% = 11M allocated, spent 5M/5M -> -1M)
    const overAllocated = computeHistoricalFinancialSummary({
      config: makeConfig({
        incomeVnd: 10_000_000,
        allocations: [
          { categoryId: 'cat-expenses', allocationPercent: 50 },
          { categoryId: 'cat-fixed', allocationPercent: 40 },
          { categoryId: 'cat-savings', allocationPercent: 20 },
        ],
      }),
      cycle,
      transactions: [makeTx({ amountVnd: 5_000_000 })],
      allRecords: [],
    })
    expect(overAllocated.remainingBalanceVnd).toBe(-1_000_000)

    // 3. Daily Expenses overspent (5.175M allocated, spent 6M -> -825k)
    const overspentDaily = computeHistoricalFinancialSummary({
      config: makeConfig(),
      cycle,
      transactions: [makeTx({ amountVnd: 6_000_000 })],
      allRecords: [],
    })
    expect(overspentDaily.remainingDailyBudgetVnd).toBe(-825_000)
    expect(overspentDaily.remainingBalanceVnd).toBe(-825_000)
  })

  it('supports multiple custom categories & itemized record buckets without double-counting', () => {
    const cycle = getPaydayCycle('2026-10', 19)
    const customTracked: BudgetCategory = {
      id: 'cat-custom-edu',
      name: 'Education',
      icon: '🎓',
      sortOrder: 4,
      enableItemizedRecords: true,
      isFixedBill: true,
      createdAt: '',
      updatedAt: '',
    }
    const customExcluded: BudgetCategory = {
      id: 'cat-custom-trip',
      name: 'Trips',
      icon: '✈️',
      sortOrder: 5,
      excludeFromExpenseTracking: true,
      enableItemizedRecords: true,
      createdAt: '',
      updatedAt: '',
    }
    const records: CategoryRecord[] = [
      { id: 'r1', categoryId: 'cat-custom-edu', name: 'Course', amount: 400_000, date: '2026-10-25', createdAt: '', updatedAt: '' },
      { id: 'r2', categoryId: 'cat-custom-trip', name: 'Flight', amount: 1_200_000, date: '2026-11-01', createdAt: '', updatedAt: '' },
      // Outside cycle range — must be excluded
      { id: 'r3', categoryId: 'cat-custom-edu', name: 'Old Course', amount: 900_000, date: '2026-09-01', createdAt: '', updatedAt: '' },
    ]

    const summary = computeHistoricalFinancialSummary({
      config: makeConfig({
        incomeVnd: 10_000_000,
        allocations: [
          { categoryId: 'cat-expenses', allocationPercent: 50 },
          { categoryId: 'cat-fixed', allocationPercent: 20 },
          { categoryId: 'cat-savings', allocationPercent: 20 },
          { categoryId: 'cat-custom-edu', allocationPercent: 10 },
        ],
        categories: [...DEFAULT_BUDGET_PLAN_CATEGORIES, customTracked, customExcluded],
        fixedBills: [],
      }),
      cycle,
      transactions: [makeTx({ amountVnd: 2_000_000 })],
      allRecords: records,
    })

    const eduRow = summary.categories.find((c) => c.categoryId === 'cat-custom-edu')!
    expect(eduRow.allocatedVnd).toBe(1_000_000)
    expect(eduRow.actualSpentVnd).toBe(400_000)
    expect(eduRow.remainingVnd).toBe(600_000)
    expect(eduRow.recordBuckets).toHaveLength(1)

    const tripRow = summary.categories.find((c) => c.categoryId === 'cat-custom-trip')!
    expect(tripRow.actualSpentVnd).toBe(1_200_000)
    // Total actual spending = 2,000,000 daily + 400,000 tracked fixed custom (excluded trip & old r3 NOT included)
    expect(summary.totalActualSpendingVnd).toBe(2_400_000)
  })

  it('isolates default config versions, month overrides, Payday changes, and new buckets from historical reports', async () => {
    // Seed initial default config active for earlier months (payDay=19, income=11.5M)
    await recordDefaultBudgetConfigVersion({
      effectiveFromMonth: '2026-08',
      payDay: 19,
      incomeVnd: 11_500_000,
      allocations: [
        { categoryId: 'cat-expenses', allocationPercent: 45 },
        { categoryId: 'cat-fixed', allocationPercent: 35 },
        { categoryId: 'cat-savings', allocationPercent: 20 },
      ],
      fixedBills: [{ id: 'fb-1', name: 'Rent', amountVnd: 4_025_000 }],
      categories: DEFAULT_BUDGET_PLAN_CATEGORIES,
    })

    // Default applies to both 2026-09 and 2026-10
    const septConfig = await resolveHistoricalPeriodConfig({
      monthId: '2026-09',
      currentPayDay: 19,
      todayStr: '2026-12-01',
    })
    expect(septConfig.incomeVnd).toBe(11_500_000)
    expect(septConfig.payDay).toBe(19)

    // User later changes Settings in 2026-12: payDay=1, income=15M, plus a brand-new custom bucket
    await ensureBaselineDefaultVersionRecorded('2026-12')
    await budgetCategoryRepository.create({
      id: 'cat-dec-only',
      name: 'December New Bucket',
      sortOrder: 4,
      createdAt: '',
      updatedAt: '',
    })
    const latestCats = await budgetCategoryRepository.findAll()
    await recordDefaultBudgetConfigVersion({
      effectiveFromMonth: '2026-12',
      payDay: 1,
      incomeVnd: 15_000_000,
      allocations: [
        { categoryId: 'cat-expenses', allocationPercent: 40 },
        { categoryId: 'cat-fixed', allocationPercent: 30 },
        { categoryId: 'cat-savings', allocationPercent: 20 },
        { categoryId: 'cat-dec-only', allocationPercent: 10 },
      ],
      fixedBills: [{ id: 'fb-new', name: 'Gym', amountVnd: 1_000_000 }],
      categories: latestCats,
    })

    // 2026-10 MUST retain payDay=19, 11.5M income, Rent only, and NO 'cat-dec-only' bucket
    const octConfig = await resolveHistoricalPeriodConfig({
      monthId: '2026-10',
      currentPayDay: 1, // Even though current Settings payday changed to 1!
      todayStr: '2026-12-01',
    })
    expect(octConfig.payDay).toBe(19)
    expect(octConfig.startDate).toBe('2026-10-19')
    expect(octConfig.endDate).toBe('2026-11-18')
    expect(octConfig.incomeVnd).toBe(11_500_000)
    expect(octConfig.categories.some((c) => c.id === 'cat-dec-only')).toBe(false)
    expect(octConfig.fixedBills.map((b) => b.name)).toEqual(['Rent'])

    // Month-specific override on 2026-10 affects ONLY 2026-10, not 2026-09 or 2026-12
    await saveHistoricalPeriodOverride({
      monthId: '2026-10',
      payDay: 19,
      incomeVnd: 12_000_000,
      allocations: [
        { categoryId: 'cat-expenses', allocationPercent: 40 },
        { categoryId: 'cat-fixed', allocationPercent: 40 },
        { categoryId: 'cat-savings', allocationPercent: 20 },
      ],
      fixedBills: [{ id: 'fb-1', name: 'Rent', amountVnd: 4_800_000 }],
      categories: DEFAULT_BUDGET_PLAN_CATEGORIES,
    })

    const octAfterOverride = await resolveHistoricalPeriodConfig({
      monthId: '2026-10',
      currentPayDay: 1,
      todayStr: '2026-12-01',
    })
    expect(octAfterOverride.isOverride).toBe(true)
    expect(octAfterOverride.incomeVnd).toBe(12_000_000)

    const septAfterOverride = await resolveHistoricalPeriodConfig({
      monthId: '2026-09',
      currentPayDay: 1,
      todayStr: '2026-12-01',
    })
    expect(septAfterOverride.incomeVnd).toBe(11_500_000)

    const decConfig = await resolveHistoricalPeriodConfig({
      monthId: '2026-12',
      currentPayDay: 1,
      todayStr: '2026-12-01',
    })
    expect(decConfig.incomeVnd).toBe(15_000_000)
    expect(decConfig.payDay).toBe(1)
    expect(decConfig.categories.some((c) => c.id === 'cat-dec-only')).toBe(true)
  })
})
