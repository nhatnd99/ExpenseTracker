import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { WalletCards } from 'lucide-react'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'

export function AppHeader() {
  const { pathname } = useLocation()
  const { t } = useTranslation()

  const getTitle = () => {
    switch (pathname) {
      case '/':
      case '/transactions':
        return t('app.transactions')
      case '/dashboard':
        return t('app.dashboard')
      case '/reports':
        return t('app.reports')
      case '/settings':
      case '/plan':
        return t('app.settings')
      default:
        return t('app.title')
    }
  }

  return (
    <header
      className="shrink-0 z-20 w-full border-b border-[var(--color-border)] bg-[var(--color-bg-surface)]/90 backdrop-blur-md transition-colors duration-200 pt-[env(safe-area-inset-top,0px)]"
    >
      <div className="mx-auto flex h-14 max-w-lg md:max-w-2xl items-center justify-between px-4">
        {/* Main Logo & Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white shadow-sm shrink-0">
            <WalletCards className="h-5 w-5" />
          </div>
          <h1 className="text-base font-bold text-[var(--color-text-primary)] leading-tight truncate tracking-tight">
            {getTitle()}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
