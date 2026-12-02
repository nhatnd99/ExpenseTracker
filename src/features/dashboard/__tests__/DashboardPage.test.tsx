import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '@/i18n/config'
import i18n from '@/i18n/config'
import { SettingsProvider } from '@/context/SettingsContext'
import { PAYDAY_STORAGE_KEY } from '@/context/settings-context'
import { DashboardPage } from '../DashboardPage'
import { monthlyPlanRepository } from '@/repositories/monthlyPlanRepository'
import { allocationRepository } from '@/repositories/allocationRepository'
import { transactionRepository } from '@/repositories/transactionRepository'
import { categoryRepository } from '@/repositories/categoryRepository'
import {
  budgetCategoryRepository,
  DEFAULT_BUDGET_PLAN_CATEGORIES,
} from '@/repositories/budgetCategoryRepository'
import { categoryRecordRepository } from '@/repositories/categoryRecordRepository'
import * as dateService from '@/services/dateService'
import type { BudgetCategory, CategoryRecord, MonthlyAllocation, MonthlyPlan, Transaction } from '@/types/models'

describe('DashboardPage - Detailed Current Month Financial Overview', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    localStorage.clear()
    await i18n.changeLanguage('en')

    vi.spyOn(dateService, 'getTodayString').mockReturnValue('2026-12-01')
    localStorage.setItem(PAYDAY_STORAGE_KEY, JSON.stringify(19))

    const customCat: BudgetCategory = {
      id: 'cat-custom-edu',
      name: 'Education',
      icon: '🎓',
      sortOrder: 4,
      isFixedBill: true,
      enableItemizedRecords: true,
      createdAt: '',
      updatedAt: '',
    }
    vi.spyOn(budgetCategoryRepository, 'findAll').mockResolvedValue([
      ...DEFAULT_BUDGET_PLAN_CATEGORIES,
      customCat,
    ])

    const records: CategoryRecord[] = [
      {
        id: 'rec-edu-1',
        categoryId: 'cat-custom-edu',
        name: 'TypeScript Book',
        amount: 250_000,
        date: '2026-11-28',
        createdAt: '',
        updatedAt: '',
      },
    ]
    vi.spyOn(categoryRecordRepository, 'findAll').mockResolvedValue(records)
    vi.spyOn(categoryRecordRepository, 'findByCategoryId').mockImplementation(async (catId) =>
      records.filter((r) => r.categoryId === catId),
    )

    const plan: MonthlyPlan = {
      id: 'plan-nov',
      month: '2026-11',
      incomeVnd: 11_500_000,
      createdAt: '2026-11-19T00:00:00Z',
      updatedAt: '2026-11-19T00:00:00Z',
    }
    const allocations: MonthlyAllocation[] = [
      { id: 'a1', monthlyPlanId: 'plan-nov', categoryId: 'cat-expenses', allocationPercent: 45, createdAt: '', updatedAt: '' },
      { id: 'a2', monthlyPlanId: 'plan-nov', categoryId: 'cat-fixed', allocationPercent: 30, createdAt: '', updatedAt: '' },
      { id: 'a3', monthlyPlanId: 'plan-nov', categoryId: 'cat-savings', allocationPercent: 20, createdAt: '', updatedAt: '' },
      { id: 'a4', monthlyPlanId: 'plan-nov', categoryId: 'cat-custom-edu', allocationPercent: 5, createdAt: '', updatedAt: '' },
    ]
    localStorage.setItem(
      'budget_fixed_bills_2026-11',
      JSON.stringify([
        {
          id: 'fb-rent',
          name: 'Rent',
          amountVnd: 3_000_000,
          paymentHistory: { '2026-11': { status: 'PAID', paidAt: '2026-11-20T00:00:00Z' } },
        },
        {
          id: 'fb-net',
          name: 'Internet',
          amountVnd: 450_000,
          paymentHistory: { '2026-11': { status: 'UNPAID', paidAt: null } },
        },
      ]),
    )

    const txs: Transaction[] = [
      {
        id: 'tx-daily-1',
        monthlyPlanId: 'plan-nov',
        categoryId: 'cat-expenses',
        amountVnd: 675_000,
        date: '2026-11-25',
        type: 'expense',
        description: 'Weekly groceries',
        status: 'cleared',
        isExcludedFromDaily: false,
        createdAt: '',
        updatedAt: '',
      },
    ]

    vi.spyOn(monthlyPlanRepository, 'findByMonth').mockResolvedValue(plan)
    vi.spyOn(allocationRepository, 'findByPlanId').mockResolvedValue(allocations)
    vi.spyOn(transactionRepository, 'findByDateRange').mockResolvedValue(txs)
    vi.spyOn(categoryRepository, 'findAll').mockResolvedValue([])
  })

  it('shows minimalist Safe-to-Spend & Monthly Budget by default and reveals full details via interactive modals', async () => {
    render(
      <MemoryRouter>
        <SettingsProvider>
          <DashboardPage />
        </SettingsProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-safe-to-spend-section')).toBeDefined()
      expect(screen.getByTestId('dashboard-monthly-budget-card')).toBeDefined()
    })

    // Section order: Safe-to-Spend Today appears BEFORE Monthly Budget section
    const safeSection = screen.getByTestId('dashboard-safe-to-spend-section')
    const monthlySection = screen.getByTestId('dashboard-monthly-budget-card')
    expect(Boolean(safeSection.compareDocumentPosition(monthlySection) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)

    // Safe-to-Spend Today keeps Daily Expenses base (5,175,000 - 675,000 = 4,500,000 / 18 days = 250,000)
    expect(screen.getByTestId('dashboard-safe-to-spend-amount').textContent).toContain('250.000')
    expect(screen.getByTestId('dashboard-daily-status-badge')).toBeDefined()

    // Click Safe-to-Spend section -> opens SafeToSpendDetailModal with calculation & daily allowance
    fireEvent.click(safeSection)
    expect(screen.getByTestId('safe-to-spend-detail-modal')).toBeDefined()
    expect(screen.getByText('Daily Allowance')).toBeDefined()
    fireEvent.click(within(screen.getByTestId('safe-to-spend-detail-modal')).getByRole('button', { name: /Cancel|Close/i }))
    expect(screen.queryByTestId('safe-to-spend-detail-modal')).toBeNull()

    // Reporting period matches Payday = 19 (19/11 – 18/12)
    expect(screen.getByTestId('dashboard-reporting-period').textContent).toBe('19/11 – 18/12')

    // Minimalist 2x2 Summary Grid (Label + Amount)
    expect(screen.getByTestId('dashboard-total-income').textContent).toContain('11.500.000')
    expect(screen.getByTestId('dashboard-total-allocated').textContent).toContain('11.500.000')
    expect(screen.getByTestId('dashboard-actual-spending').textContent).toContain('3.925.000')
    expect(screen.getByTestId('dashboard-total-available-balance').textContent).toContain('4.500.000')

    // Detailed formula breakdown is hidden by default until user clicks Summary -> opens BudgetSummaryDetailModal
    expect(screen.queryByTestId('budget-summary-detail-modal')).toBeNull()
    fireEvent.click(screen.getByTestId('dashboard-total-available-balance'))
    const summaryModal = screen.getByTestId('budget-summary-detail-modal')
    expect(summaryModal).toBeDefined()
    expect(within(summaryModal).getByText('Unallocated Amount')).toBeDefined()
    expect(within(summaryModal).getByText('Unused Daily Budget')).toBeDefined()
    fireEvent.click(within(summaryModal).getByRole('button', { name: /Cancel|Close/i }))

    // Dynamic Compact Category Rows (no buckets expanded on default view)
    expect(screen.getByTestId('dashboard-category-breakdown')).toBeDefined()
    expect(screen.queryByTestId('detail-modal-fixed-bills-list')).toBeNull()

    // Click Fixed Bills category row -> opens BudgetCategoryDetailModal with Rent (Paid) & Internet (Unpaid)
    fireEvent.click(screen.getByTestId('dashboard-cat-row-cat-fixed'))
    const fixedModal = screen.getByTestId('budget-category-detail-modal')
    expect(within(fixedModal).getByText('Rent')).toBeDefined()
    expect(within(fixedModal).getByText('Internet')).toBeDefined()
    fireEvent.click(within(fixedModal).getByRole('button', { name: /Cancel|Close/i }))

    // Click Custom Category Education row -> opens BudgetCategoryDetailModal with TypeScript Book bucket
    fireEvent.click(screen.getByTestId('dashboard-cat-row-cat-custom-edu'))
    const eduModal = screen.getByTestId('budget-category-detail-modal')
    expect(within(eduModal).getByTestId('detail-modal-record-buckets')).toBeDefined()
    expect(within(eduModal).getByText('TypeScript Book')).toBeDefined()
    fireEvent.click(within(eduModal).getByRole('button', { name: /Cancel|Close/i }))

    // Quick Actions remain preserved
    expect(screen.getByText('Add Expense')).toBeDefined()
    expect(screen.getByText('Manage Budget')).toBeDefined()
  })

  it('supports Vietnamese localization cleanly', async () => {
    await i18n.changeLanguage('vi')

    render(
      <MemoryRouter>
        <SettingsProvider>
          <DashboardPage />
        </SettingsProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-safe-to-spend-section')).toBeDefined()
    })

    expect(screen.getByText('Hôm nay bạn có thể tiêu')).toBeDefined()
    expect(screen.getByText('Ngân Sách Tháng')).toBeDefined()
  })
})
