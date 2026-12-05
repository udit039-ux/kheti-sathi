import { Link } from 'react-router-dom'
import { useLanguage } from '../context/language.js'

export default function Logo() {
  const { language } = useLanguage()
  return (
    <Link to="/" className="flex items-center gap-2 text-lg font-bold text-leaf-700">
      <img src="/favicon.svg" alt="" className="h-9 w-9" />
      <span className="whitespace-nowrap">{language === 'ne' ? 'खेती साथी' : 'Kheti Sathi'}</span>
    </Link>
  )
}
