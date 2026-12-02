import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import '@/i18n/config'
import i18n from '@/i18n/config'
import { SettingsProvider } from '@/context/SettingsContext'
import { PAYDAY_STORAGE_KEY } from '@/context/settings-context'
import { ReportsPage } from '../ReportsPage'
import { recordDefaultBudgetConfigVersion } from '../historicalBudgetService'
import { DEFAULT_BUDGET_PLAN_CATEGORIES } from '@/repositories/budgetCategoryRepository'
import { monthlyPlanRepository } from '@/repositories/monthlyPlanRepository'
import { allocationRepository } from '@/repositories/allocationRepository'
import { transactionRepository } from '@/repositories/transactionRepository'
import { categoryRepository } from '@/repositories/categoryRepository'
import { categoryRecordRepository } from '@/repositories/categoryRecordRepository'
import * as dateService from '@/services/dateService'
import type { Transaction } from '@/types/models'

describe('ReportsPage Historical Monthly Financial Report & Calendar Integration', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    localStorage.clear()
    await i18n.changeLanguage('en')

    // Fix "today" to Dec 1, 2026 with Payday = 19:
    // - Current ongoing reporting period: 2026-11 cycle (Nov 19, 2026 – Dec 18, 2026) -> NOT historical
    // - Previous completed period: 2026-10 cycle (Oct 19, 2026 – Nov 18, 2026, titled "November 2026") -> HISTORICAL
    vi.spyOn(dateService, 'getTodayString').mockReturnValue('2026-12-01')
    localStorage.setItem(PAYDAY_STORAGE_KEY, JSON.stringify(19))

    vi.spyOn(monthlyPlanRepository, 'findByMonth').mockResolvedValue(undefined)
    vi.spyOn(allocationRepository, 'findByPlanId').mockResolvedValue([])
    vi.spyOn(categoryRepository, 'findAll').mockResolvedValue([])
    vi.spyOn(categoryRecordRepository, 'findAll').mockResolvedValue([])
    vi.spyOn(categoryRecordRepository, 'findByCategoryId').mockResolvedValue([])

    await recordDefaultBudgetConfigVersion({
      effectiveFromMonth: '2026-01',
      payDay: 19,
      incomeVnd: 11_500_000,
      allocations: [
        { categoryId: 'cat-expenses', allocationPercent: 45 },
        { categoryId: 'cat-fixed', allocationPercent: 35 },
        { categoryId: 'cat-savings', allocationPercent: 20 },
      ],
      fixedBills: [
        {
          id: 'fb-rent',
          name: 'Apartment Rent',
          amountVnd: 3_500_000,
          paymentHistory: { '2026-10': { status: 'PAID', paidAt: '2026-10-20T00:00:00Z' } },
        },
        {
          id: 'fb-water',
          name: 'Water Bill',
          amountVnd: 525_000,
          paymentHistory: { '2026-10': { status: 'UNPAID', paidAt: null } },
        },
      ],
      categories: DEFAULT_BUDGET_PLAN_CATEGORIES,
    })

    const octTxs: Transaction[] = [
      {
        id: 'tx-oct-1',
        monthlyPlanId: 'p1',
        categoryId: 'cat-expenses',
        amountVnd: 4_500_000,
        date: '2026-10-25',
        type: 'expense',
        status: 'cleared',
        description: 'October groceries',
        isExcludedFromDaily: false,
        createdAt: '2026-10-25T09:00:00Z',
        updatedAt: '2026-10-25T09:00:00Z',
      },
    ]

    vi.spyOn(transactionRepository, 'findByDateRange').mockImplementation(async (startDate) => {
      if (startDate === '2026-10-19') return octTxs
      return []
    })
  })

  it('keeps existing Report layout for current ongoing period (even across calendar month change) and renders Historical layout only for completed periods', async () => {
    render(
      <SettingsProvider>
        <ReportsPage />
      </SettingsProvider>,
    )

    // Wait for current ongoing cycle (Nov 19 – Dec 18, 2026) to finish loading
    await waitFor(() => {
      expect(screen.getByTestId('current-cycle-summary')).toBeDefined()
    })

    // Must NOT classify ongoing Nov 19 – Dec 18 cycle as historical on Dec 1
    expect(screen.queryByTestId('historical-financial-summary')).toBeNull()
    expect(screen.queryByTestId('historical-period-badge')).toBeNull()

    // Navigate back one cycle -> Oct 19, 2026 – Nov 18, 2026 (completed historical period)
    fireEvent.click(screen.getByRole('button', { name: /Prev/i }))

    await waitFor(() => {
      expect(screen.getByTestId('historical-financial-summary')).toBeDefined()
    })

    // Header shows period title & complete date range + Historical badge
    expect(screen.getByTestId('report-period-title').textContent).toBe('November 2026')
    expect(screen.getByTestId('report-period-range').textContent).toContain('October 19, 2026')
    expect(screen.getByTestId('report-period-range').textContent).toContain('November 18, 2026')
    expect(screen.getByTestId('historical-period-badge')).toBeDefined()

    // Monthly Financial Summary displays Income (11.5M), Total Allocated (11.5M), Actual Spending (8M), Remaining Balance (+675k)
    expect(screen.getByTestId('historical-summary-income').textContent).toContain('11.500.000')
    expect(screen.getByTestId('historical-summary-allocated').textContent).toContain('11.500.000')
    expect(screen.getByTestId('historical-total-actual-spending').textContent).toContain('8.000.000')
    expect(screen.getByTestId('historical-summary-remaining').textContent).toContain('675.000')

    // Clicking Summary opens BudgetSummaryDetailModal
    fireEvent.click(screen.getByTestId('historical-summary-income'))
    expect(screen.getByTestId('budget-summary-detail-modal')).toBeDefined()
    fireEvent.click(screen.getAllByRole('button', { name: /Cancel|Close/i })[0])

    // Compact Historical Budget Plan opens BudgetCategoryDetailModal on category click (showing Paid & Unpaid Fixed Bills)
    expect(screen.getByTestId('historical-budget-plan')).toBeDefined()
    fireEvent.click(screen.getByTestId('historical-cat-row-cat-fixed'))
    expect(screen.getByTestId('budget-category-detail-modal')).toBeDefined()
    expect(screen.getByText('Apartment Rent')).toBeDefined()
    expect(screen.getByText('Water Bill')).toBeDefined()
    fireEvent.click(screen.getAllByRole('button', { name: /Cancel|Close/i })[0])

    // Existing Calendar remains rendered below and interactive (clicking Day 25 opens DayDetailModal)
    const day25Button = screen.getAllByRole('button').find((btn) => btn.textContent?.startsWith('25'))
    expect(day25Button).toBeDefined()
    fireEvent.click(day25Button!)
    await waitFor(() => {
      expect(screen.getByText('October groceries')).toBeDefined()
    })
  })

  it('allows overriding a completed period budget without altering current Settings or other periods', async () => {
    render(
      <SettingsProvider>
        <ReportsPage />
      </SettingsProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('current-cycle-summary')).toBeDefined()
    })

    // Navigate to completed historical period
    fireEvent.click(screen.getByRole('button', { name: /Prev/i }))
    await waitFor(() => {
      expect(screen.getByTestId('edit-historical-budget-btn')).toBeDefined()
    })

    fireEvent.click(screen.getByTestId('edit-historical-budget-btn'))
    expect(screen.getByTestId('edit-historical-budget-modal')).toBeDefined()

    fireEvent.change(screen.getByTestId('historical-override-income-input'), {
      target: { value: '12000000' },
    })
    fireEvent.click(screen.getByTestId('save-historical-budget-override-btn'))

    await waitFor(() => {
      expect(screen.getByTestId('historical-override-badge')).toBeDefined()
      expect(screen.getByTestId('historical-summary-income').textContent).toContain('12.000.000')
    })

    // Switch forward back to current cycle -> current ongoing cycle stays non-historical and untouched
    fireEvent.click(screen.getByRole('button', { name: /Next/i }))
    await waitFor(() => {
      expect(screen.getByTestId('current-cycle-summary')).toBeDefined()
    })
    expect(screen.queryByTestId('historical-financial-summary')).toBeNull()
  })
})
