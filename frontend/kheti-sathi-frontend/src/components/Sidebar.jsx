import { CloudSun, LayoutDashboard, MessageCircle, Sprout, Store } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useLanguage } from '../context/language.js'
import Logo from './Logo.jsx'

const ITEMS = [
  ['/dashboard', 'nav.dashboard', LayoutDashboard],
  ['/assistant', 'nav.assistant', MessageCircle],
  ['/diagnosis', 'nav.diagnosis', Sprout],
  ['/weather', 'nav.weather', CloudSun],
  ['/market', 'nav.market', Store],
]

/** Side menu on large screens, bottom tab bar on phones and tablets. */
export default function Sidebar() {
  const { t } = useLanguage()
  return (
    <aside className="fixed inset-x-0 bottom-0 z-10 border-t border-leaf-100 bg-white lg:inset-y-0 lg:right-auto lg:w-60 lg:border-t-0 lg:border-r lg:p-4">
      <div className="mb-6 hidden lg:block"><Logo /></div>
      <nav>
        <ul className="grid grid-cols-5 lg:flex lg:flex-col lg:gap-1">
          {ITEMS.map(([to, key, Icon]) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex h-full flex-col items-center gap-1 px-1 py-2 text-center text-[0.7rem] font-semibold lg:flex-row lg:gap-3 lg:rounded-xl lg:px-3 lg:py-3 lg:text-base ${isActive ? 'bg-leaf-100 text-leaf-700' : 'text-leaf-900 hover:bg-leaf-50'}`
                }
              >
                <Icon aria-hidden className="h-5 w-5 shrink-0" />
                <span>{t(key)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}
