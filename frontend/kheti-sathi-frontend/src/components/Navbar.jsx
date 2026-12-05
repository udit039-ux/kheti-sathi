import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../context/language.js'
import LanguageSelector from './LanguageSelector.jsx'
import Logo from './Logo.jsx'

const LINKS = [
  ['/', 'nav.home'],
  ['/about', 'nav.about'],
  ['/#features', 'nav.features'],
  ['/#contact', 'nav.contact'],
]

export default function Navbar() {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  return (
    <header className="border-b border-leaf-100 bg-white">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
        <Logo />
        <div className="flex items-center gap-2 lg:order-3">
          <LanguageSelector />
          <button
            type="button"
            className="btn-light !px-3 lg:hidden"
            aria-label={t('nav.menu')}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
        <ul className={`${open ? 'flex' : 'hidden'} w-full flex-col gap-1 lg:flex lg:w-auto lg:flex-row lg:items-center lg:gap-5`}>
          {LINKS.map(([to, key]) => (
            <li key={to}>
              <Link to={to} onClick={() => setOpen(false)} className="block py-2 font-medium hover:text-leaf-600">
                {t(key)}
              </Link>
            </li>
          ))}
          <li>
            <Link to="/dashboard" className="btn !min-h-10">{t('common.getStarted')}</Link>
          </li>
        </ul>
      </nav>
    </header>
  )
}
