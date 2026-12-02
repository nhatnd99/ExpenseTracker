import React, { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'

export interface DetailModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  subtitle?: string
  heroAmount?: React.ReactNode
  headerIcon?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  testId?: string
  maxWidthClass?: string
}

export const DetailModal: React.FC<DetailModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  heroAmount,
  headerIcon,
  footer,
  children,
  testId,
  maxWidthClass = 'sm:max-w-lg',
}) => {
  const { t } = useTranslation()

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      data-testid={testId}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 overflow-hidden"
    >
      <div
        className={`w-full ${maxWidthClass} max-w-full rounded-t-3xl sm:rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-surface)] shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden box-border mx-auto`}
      >
        {/* Sticky Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {headerIcon && (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-bg-subtle)] text-[var(--color-primary)] shrink-0">
                {headerIcon}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="text-sm sm:text-base font-bold text-[var(--color-text-primary)] truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-[var(--color-text-muted)] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
              {heroAmount && <div className="mt-1">{heroAmount}</div>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.cancel', 'Đóng')}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-5 py-4 space-y-4 overscroll-y-contain">
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div className="shrink-0 border-t border-[var(--color-border)] px-5 py-3 flex items-center justify-end gap-2 bg-[var(--color-bg-surface)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
