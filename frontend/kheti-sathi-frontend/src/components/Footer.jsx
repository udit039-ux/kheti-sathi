import { useLanguage } from '../context/language.js'

export default function Footer() {
  const { t } = useLanguage()
  return (
    <footer className="mt-12 bg-leaf-900 px-4 py-8 text-center text-sm text-leaf-100">
      <p>{t('footer.note')}</p>
      <p className="mt-2">© {new Date().getFullYear()} Kheti Sathi</p>
    </footer>
  )
}
