import { describe, it, expect, beforeEach, vi } from 'vitest'
import { getDashboardData } from '../dashboardService'
import { monthlyPlanRepository } from '@/repositories/monthlyPlanRepository'
import { allocationRepository } from '@/repositories/allocationRepository'
import { transactionRepository } from '@/repositories/transactionRepository'
import { categoryRepository } from '@/repositories/categoryRepository'
import {
  budgetCategoryRepository,
  DEFAULT_BUDGET_PLAN_CATEGORIES,
} from '@/repositories/budgetCategoryRepository'
import { categoryRecordRepository } from '@/repositories/categoryRecordRepository'
import { saveHistoricalPeriodOverride } from '@/features/reports/historicalBudgetService'
import type { BudgetCategory, CategoryRecord, MonthlyAllocation, MonthlyPlan, Transaction } from '@/types/models'

describe('dashboardService - Total Monthly Budget Overview (All 12 Scenarios)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    vi.spyOn(categoryRepository, 'findAll').mockResolvedValue([])
    vi.spyOn(categoryRecordRepository, 'findAll').mockResolvedValue([])
    vi.spyOn(categoryRecordRepository, 'findByCategoryId').mockResolvedValue([])
    vi.spyOn(monthlyPlanRepository, 'findByMonth').mockResolvedValue(undefined)
    vi.spyOn(allocationRepository, 'findByPlanId').mockResolvedValue([])
    vi.spyOn(transactionRepository, 'findByDateRange').mockResolvedValue([])
  })

  const mockPlan = (
    month: string,
    incomeVnd: number,
    allocs: Array<{ categoryId: string; allocationPercent: number }>,
  ) => {
    const plan: MonthlyPlan = {
      id: `plan-${month}`,
      month,
      incomeVnd,
      createdAt: '2026-11-19T00:00:00Z',
      updatedAt: '2026-11-19T00:00:00Z',
    }
    const allocations: MonthlyAllocation[] = allocs.map((a, idx) => ({
      id: `a-${idx}`,
      monthlyPlanId: plan.id,
      categoryId: a.categoryId,
      allocationPercent: a.allocationPercent,
      createdAt: '',
      updatedAt: '',
    }))
    vi.spyOn(monthlyPlanRepository, 'findByMonth').mockResolvedValue(plan)
    vi.spyOn(allocationRepository, 'findByPlanId').mockResolvedValue(allocations)
  }

  it('1 & 4 & 6 & 7 & 11 & 12: handles 100% allocation, remaining daily budget, paid/unpaid bills, savings non-expense, payday period, and unchanged Safe-to-Spend base', async () => {
    mockPlan('2026-11', 11_500_000, [
      { categoryId: 'cat-expenses', allocationPercent: 45 }, // 5,175,000
      { categoryId: 'cat-fixed', allocationPercent: 35 },    // 4,025,000
      { categoryId: 'cat-savings', allocationPercent: 20 },  // 2,300,000
    ])
    localStorage.setItem(
      'budget_fixed_bills_2026-11',
      JSON.stringify([
        {
          id: 'fb-1',
          name: 'Rent',
          amountVnd: 3_500_000,
          paymentHistory: { '2026-11': { status: 'PAID', paidAt: '2026-11-20T00:00:00Z' } },
        },
        {
          id: 'fb-2',
          name: 'Internet',
          amountVnd: 525_000,
          paymentHistory: { '2026-11': { status: 'UNPAID', paidAt: null } },
        },
      ]),
    )
    vi.spyOn(transactionRepository, 'findByDateRange').mockResolvedValue([
      {
        id: 'tx-1',
        monthlyPlanId: 'plan-2026-11',
        categoryId: 'cat-expenses',
        amountVnd: 1_500_000,
        date: '2026-11-25',
        type: 'expense',
        status: 'cleared',
        isExcludedFromDaily: false,
        createdAt: '',
        updatedAt: '',
      },
    ])

    const res = (await getDashboardData('2026-11', 19, '2026-12-01'))!
    expect(res).not.toBeNull()
    expect(res.cycle.startDate).toBe('2026-11-19')
    expect(res.cycle.endDate).toBe('2026-12-18')

    // Overview metrics across ALL categories
    expect(res.overview.monthlyIncomeVnd).toBe(11_500_000)
    expect(res.overview.totalAllocatedVnd).toBe(11_500_000)
    expect(res.overview.allocationPercentOfIncome).toBe(100)
    expect(res.overview.unallocatedAmountVnd).toBe(0)
    expect(res.overview.remainingDailyBudgetVnd).toBe(5_175_000 - 1_500_000)
    expect(res.overview.remainingBalanceVnd).toBe(3_675_000)

    // Fixed bills paid vs unpaid & actual spending (excludes unpaid bills & savings)
    expect(res.overview.paidFixedBillsVnd).toBe(3_500_000)
    expect(res.overview.unpaidFixedBillsVnd).toBe(525_000)
    expect(res.overview.savingsAllocatedVnd).toBe(2_300_000)
    expect(res.overview.totalActualSpendingVnd).toBe(1_500_000 + 3_500_000)

    // Safe-to-Spend base stays strictly Daily Expenses allocation (45% = 5,175,000), NOT 11.5M!
    expect(res.summary.totalExpenseBudgetVnd).toBe(5_175_000)
  })

  it('2, 3 & 5: handles income > allocations, allocations > income, and overspent daily expenses', async () => {
    // 2. Income > allocations
    mockPlan('2026-11', 12_000_000, [
      { categoryId: 'cat-expenses', allocationPercent: 40 }, // 4,800,000
      { categoryId: 'cat-fixed', allocationPercent: 30 },    // 3,600,000
      { categoryId: 'cat-savings', allocationPercent: 20 },  // 2,400,000
    ])
    localStorage.setItem('budget_fixed_bills_2026-11', '[]')
    const surplus = (await getDashboardData('2026-11', 1, '2026-11-15'))!
    expect(surplus.overview.totalAllocatedVnd).toBe(10_800_000)
    expect(surplus.overview.allocationPercentOfIncome).toBe(90)
    expect(surplus.overview.unallocatedAmountVnd).toBe(1_200_000)
    expect(surplus.overview.remainingBalanceVnd).toBe(1_200_000 + 4_800_000)

    // 3 & 5. Allocations > income + daily budget overspent
    mockPlan('2026-11', 10_000_000, [
      { categoryId: 'cat-expenses', allocationPercent: 50 }, // 5,000,000
      { categoryId: 'cat-fixed', allocationPercent: 40 },    // 4,000,000
      { categoryId: 'cat-savings', allocationPercent: 20 },  // 2,000,000 (110%)
    ])
    vi.spyOn(transactionRepository, 'findByDateRange').mockResolvedValue([
      {
        id: 'tx-over',
        monthlyPlanId: 'plan-2026-11',
        categoryId: 'cat-expenses',
        amountVnd: 5_600_000,
        date: '2026-11-10',
        type: 'expense',
        status: 'cleared',
        createdAt: '',
        updatedAt: '',
      } as Transaction,
    ])
    const deficit = (await getDashboardData('2026-11', 1, '2026-11-15'))!
    expect(deficit.overview.allocationPercentOfIncome).toBe(110)
    expect(deficit.overview.unallocatedAmountVnd).toBe(-1_000_000)
    expect(deficit.overview.remainingDailyBudgetVnd).toBe(-600_000)
    expect(deficit.overview.remainingBalanceVnd).toBe(-1_600_000)
  })

  it('8 & 9: dynamically supports custom categories, itemized buckets, and excludes excluded-from-tracking categories', async () => {
    const customTracked: BudgetCategory = {
      id: 'cat-custom-edu',
      name: 'Education',
      icon: '🎓',
      sortOrder: 4,
      isFixedBill: true,
      enableItemizedRecords: true,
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
    vi.spyOn(budgetCategoryRepository, 'findAll').mockResolvedValue([
      ...DEFAULT_BUDGET_PLAN_CATEGORIES,
      customTracked,
      customExcluded,
    ])
    const recs: CategoryRecord[] = [
      { id: 'r1', categoryId: 'cat-custom-edu', name: 'Course', amount: 300_000, date: '2026-11-22', createdAt: '', updatedAt: '' },
      { id: 'r2', categoryId: 'cat-custom-trip', name: 'Hotel', amount: 2_000_000, date: '2026-11-23', createdAt: '', updatedAt: '' },
    ]
    vi.spyOn(categoryRecordRepository, 'findAll').mockResolvedValue(recs)
    vi.spyOn(categoryRecordRepository, 'findByCategoryId').mockImplementation(async (catId) =>
      recs.filter((r) => r.categoryId === catId),
    )

    mockPlan('2026-11', 10_000_000, [
      { categoryId: 'cat-expenses', allocationPercent: 50 },
      { categoryId: 'cat-fixed', allocationPercent: 20 },
      { categoryId: 'cat-savings', allocationPercent: 20 },
      { categoryId: 'cat-custom-edu', allocationPercent: 10 },
    ])
    localStorage.setItem('budget_fixed_bills_2026-11', '[]')

    const res = (await getDashboardData('2026-11', 19, '2026-12-01'))!
    expect(res.overview.totalAllocatedVnd).toBe(10_000_000)
    // Excluded category (cat-custom-trip = 2M) must NOT enter totalActualSpendingVnd or Safe-to-Spend daily budget!
    expect(res.overview.totalActualSpendingVnd).toBe(300_000)
    expect(res.summary.totalExpenseBudgetVnd).toBe(5_000_000)
  })

  it('10: respects month-specific budget overrides over defaults', async () => {
    await saveHistoricalPeriodOverride({
      monthId: '2026-11',
      payDay: 19,
      incomeVnd: 15_000_000,
      allocations: [
        { categoryId: 'cat-expenses', allocationPercent: 40 }, // 6,000,000
        { categoryId: 'cat-fixed', allocationPercent: 30 },    // 4,500,000
        { categoryId: 'cat-savings', allocationPercent: 30 },  // 4,500,000
      ],
      fixedBills: [
        {
          id: 'fb-ov',
          name: 'Rent Override',
          amountVnd: 4_000_000,
          paymentHistory: { '2026-11': { status: 'PAID', paidAt: '2026-11-20T00:00:00Z' } },
        },
      ],
      categories: DEFAULT_BUDGET_PLAN_CATEGORIES,
    })

    const res = (await getDashboardData('2026-11', 19, '2026-12-01'))!
    expect(res.overview.isOverride).toBe(true)
    expect(res.overview.monthlyIncomeVnd).toBe(15_000_000)
    expect(res.overview.totalAllocatedVnd).toBe(15_000_000)
    expect(res.overview.paidFixedBillsVnd).toBe(4_000_000)
    expect(res.summary.totalExpenseBudgetVnd).toBe(6_000_000)
  })

  it('excludes future-dated transactions beyond todayStr and handles zero transactions / zero configured buckets', async () => {
    mockPlan('2026-11', 10_000_000, [
      { categoryId: 'cat-expenses', allocationPercent: 50 },
      { categoryId: 'cat-fixed', allocationPercent: 30 },
      { categoryId: 'cat-savings', allocationPercent: 20 },
    ])
    localStorage.setItem('budget_fixed_bills_2026-11', '[]')

    // Only a future-dated transaction inside the cycle after todayStr ('2026-12-01')
    vi.spyOn(transactionRepository, 'findByDateRange').mockResolvedValue([
      {
        id: 'tx-future',
        monthlyPlanId: 'plan-2026-11',
        categoryId: 'cat-expenses',
        amountVnd: 900_000,
        date: '2026-12-10',
        type: 'expense',
        status: 'cleared',
        createdAt: '',
        updatedAt: '',
      } as Transaction,
    ])

    const res = (await getDashboardData('2026-11', 19, '2026-12-01'))!
    expect(res.overview.actualDailyExpensesSpentVnd).toBe(0)
    expect(res.overview.totalActualSpendingVnd).toBe(0)
    expect(res.overview.remainingDailyBudgetVnd).toBe(5_000_000)
    expect(res.periodTransactionCount).toBe(0)
    expect(res.recentTransactions).toHaveLength(0)

    const fixedCat = res.overview.categories.find((c) => c.isFixedBills)!
    expect(fixedCat.billBuckets).toEqual([])
    expect(fixedCat.paidBillsVnd).toBe(0)
    expect(fixedCat.unpaidBillsVnd).toBe(0)
  })

  it('computes 2-decimal spending progress and handles fully paid vs unpaid Fixed Bills buckets', async () => {
    mockPlan('2026-11', 11_500_000, [
      { categoryId: 'cat-expenses', allocationPercent: 45 }, // 5,175,000
      { categoryId: 'cat-fixed', allocationPercent: 35 },    // 4,025,000
      { categoryId: 'cat-savings', allocationPercent: 20 },  // 2,300,000
    ])
    localStorage.setItem(
      'budget_fixed_bills_2026-11',
      JSON.stringify([
        {
          id: 'fb-rent',
          name: 'Rent',
          amountVnd: 2_000_000,
          paymentHistory: { '2026-11': { status: 'PAID', paidAt: '2026-11-20T00:00:00Z' } },
        },
        {
          id: 'fb-power',
          name: 'Electricity',
          amountVnd: 800_000,
          paymentHistory: { '2026-11': { status: 'UNPAID', paidAt: null } },
        },
      ]),
    )
    vi.spyOn(transactionRepository, 'findByDateRange').mockResolvedValue([
      {
        id: 'tx-daily',
        monthlyPlanId: 'plan-2026-11',
        categoryId: 'cat-expenses',
        amountVnd: 2_100_000,
        date: '2026-11-25',
        type: 'expense',
        status: 'cleared',
        createdAt: '',
        updatedAt: '',
      } as Transaction,
    ])

    const res = (await getDashboardData('2026-11', 19, '2026-12-01'))!
    const dailyCat = res.overview.categories.find((c) => c.categoryId === 'cat-expenses')!
    expect(dailyCat.allocatedVnd).toBe(5_175_000)
    expect(dailyCat.actualSpentVnd).toBe(2_100_000)
    expect(dailyCat.remainingVnd).toBe(3_075_000)
    expect(dailyCat.spendingProgressPercent).toBe(40.58)

    const fixedCat = res.overview.categories.find((c) => c.isFixedBills)!
    expect(fixedCat.billBuckets).toHaveLength(2)
    expect(fixedCat.billBuckets![0]).toMatchObject({ allocatedVnd: 2_000_000, paidVnd: 2_000_000, unpaidVnd: 0 })
    expect(fixedCat.billBuckets![1]).toMatchObject({ allocatedVnd: 800_000, paidVnd: 0, unpaidVnd: 800_000 })
  })
})
