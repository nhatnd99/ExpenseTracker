import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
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
import { categoryRecordRepository } from '@/repositories/categoryRecordRepository'
import * as dateService from '@/services/dateService'
import type { MonthlyAllocation, MonthlyPlan, Transaction } from '@/types/models'

describe('DashboardPage - Total Monthly Budget Overview & Preserved Safe-to-Spend', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    localStorage.clear()
    await i18n.changeLanguage('en')

    vi.spyOn(dateService, 'getTodayString').mockReturnValue('2026-12-01')
    localStorage.setItem(PAYDAY_STORAGE_KEY, JSON.stringify(19))

    const plan: MonthlyPlan = {
      id: 'plan-nov',
      month: '2026-11',
      incomeVnd: 11_500_000,
      createdAt: '2026-11-19T00:00:00Z',
      updatedAt: '2026-11-19T00:00:00Z',
    }
    const allocations: MonthlyAllocation[] = [
      { id: 'a1', monthlyPlanId: 'plan-nov', categoryId: 'cat-expenses', allocationPercent: 45, createdAt: '', updatedAt: '' },
      { id: 'a2', monthlyPlanId: 'plan-nov', categoryId: 'cat-fixed', allocationPercent: 35, createdAt: '', updatedAt: '' },
      { id: 'a3', monthlyPlanId: 'plan-nov', categoryId: 'cat-savings', allocationPercent: 20, createdAt: '', updatedAt: '' },
    ]
    localStorage.setItem(
      'budget_fixed_bills_2026-11',
      JSON.stringify([
        {
          id: 'fb-rent',
          name: 'Rent',
          amountVnd: 3_500_000,
          paymentHistory: { '2026-11': { status: 'PAID', paidAt: '2026-11-20T00:00:00Z' } },
        },
        {
          id: 'fb-net',
          name: 'Internet',
          amountVnd: 525_000,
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
    vi.spyOn(categoryRecordRepository, 'findAll').mockResolvedValue([])
    vi.spyOn(categoryRecordRepository, 'findByCategoryId').mockResolvedValue([])
  })

  it('displays Total Income, Total Allocated, Available Balance breakdown, Actual Spending, Fixed Bills Paid/Unpaid, and unchanged Safe-to-Spend Today', async () => {
    render(
      <MemoryRouter>
        <SettingsProvider>
          <DashboardPage />
        </SettingsProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-monthly-budget-card')).toBeDefined()
    })

    // Reporting period matches Payday = 19 (19/11 – 18/12)
    expect(screen.getByTestId('dashboard-reporting-period').textContent).toBe('19/11 – 18/12')

    // Primary financial summary: Total Income (11.5M) and Total Allocated (11.5M)
    expect(screen.getByTestId('dashboard-total-income').textContent).toContain('11.500.000')
    expect(screen.getByTestId('dashboard-total-allocated').textContent).toContain('11.500.000')
    expect(screen.getByTestId('dashboard-allocation-percent').textContent).toBe('100%')

    // Remaining Balance Breakdown: Unallocated = 0, Unused Daily = 4,500,000, Total Available = 4,500,000
    expect(screen.getByTestId('dashboard-unallocated-amount').textContent).toContain('0')
    expect(screen.getByTestId('dashboard-unused-daily-budget').textContent).toContain('4.500.000')
    expect(screen.getByTestId('dashboard-total-available-balance').textContent).toContain('4.500.000')

    // Actual spending = 675k daily + 3.5M paid bill = 4,175,000 (525k unpaid bill & 2.3M savings excluded)
    expect(screen.getByTestId('dashboard-actual-spending').textContent).toContain('4.175.000')
    expect(screen.getByTestId('dashboard-fixed-bills-paid').textContent).toContain('3.500.000')
    expect(screen.getByTestId('dashboard-fixed-bills-unpaid').textContent).toContain('525.000')

    // Safe-to-Spend Today & Quick Actions are preserved
    expect(screen.getByText('Safe-to-Spend Today')).toBeDefined()
    expect(screen.getByText('Add Expense')).toBeDefined()
    expect(screen.getByText('Manage Budget')).toBeDefined()

    // Safe-to-Spend Today uses ONLY Daily Expenses budget (5,175,000 - 675,000 = 4,500,000 remaining / 18 remaining days = 250,000)
    expect(screen.getByText(/250\.000/)).toBeDefined()
  })
})
