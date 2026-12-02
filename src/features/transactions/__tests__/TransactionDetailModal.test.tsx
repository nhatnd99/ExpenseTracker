import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import '@/i18n/config'
import { TransactionDetailModal } from '../components/TransactionDetailModal'
import type { EnrichedTransaction } from '../transactionService'

describe('TransactionDetailModal - Minimalist Transaction Detail View', () => {
  const sampleTx: EnrichedTransaction = {
    id: 'tx-1',
    monthlyPlanId: 'plan-1',
    categoryId: 'cat-food',
    categoryName: 'Food',
    categoryIcon: 'Utensils',
    amountVnd: 85_000,
    date: '2026-12-02',
    transactionDate: '2026-12-02T12:15:00.000Z',
    type: 'expense',
    description: 'Team lunch',
    isExcludedFromDaily: false,
    status: 'cleared',
    createdAt: '2026-12-02T12:15:00.000Z',
    updatedAt: '2026-12-02T12:15:00.000Z',
  }

  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(window, 'confirm').mockImplementation(() => true)
  })

  it('displays full transaction info and triggers Edit and Delete actions', async () => {
    const onClose = vi.fn()
    const onEdit = vi.fn()
    const onDelete = vi.fn().mockResolvedValue(undefined)

    render(
      <TransactionDetailModal
        transaction={sampleTx}
        onClose={onClose}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    )

    expect(screen.getByTestId('transaction-detail-modal')).toBeDefined()
    expect(screen.getAllByText('Food').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/85\.000/)).toBeDefined()
    expect(screen.getByText('Team lunch')).toBeDefined()

    // Edit triggers onClose + onEdit
    fireEvent.click(screen.getByTestId('transaction-detail-edit-btn'))
    expect(onClose).toHaveBeenCalled()
    expect(onEdit).toHaveBeenCalledWith(sampleTx)

    // Delete confirms and triggers onDelete
    fireEvent.click(screen.getByTestId('transaction-detail-delete-btn'))
    expect(onDelete).toHaveBeenCalledWith('tx-1')
  })
})
