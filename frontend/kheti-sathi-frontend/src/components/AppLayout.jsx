import { Outlet } from 'react-router-dom'
import { useLanguage } from '../context/language.js'
import LanguageSelector from './LanguageSelector.jsx'
import Logo from './Logo.jsx'
import ServerStatus from './ServerStatus.jsx'
import Sidebar from './Sidebar.jsx'

export default function AppLayout() {
  const { t } = useLanguage()
  return (
    <div className="min-h-screen pb-24 lg:pb-0 lg:pl-60">
      <a href="#content" className="sr-only focus:not-sr-only focus:p-2">{t('nav.skip')}</a>
      <Sidebar />
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-leaf-100 bg-white px-4 py-3">
        <div className="lg:hidden"><Logo /></div>
        <div className="order-last w-full lg:order-first lg:w-auto"><ServerStatus /></div>
        <LanguageSelector />
      </header>
      <main id="content" className="mx-auto max-w-5xl px-4 py-6"><Outlet /></main>
    </div>
  )
}
