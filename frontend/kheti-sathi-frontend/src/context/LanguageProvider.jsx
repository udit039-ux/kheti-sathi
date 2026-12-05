import { useCallback, useEffect, useMemo, useState } from 'react'
import { LanguageContext } from './language.js'
import { translations } from '../i18n/translations.js'
import { readStored, writeStored } from '../lib/storage.js'

export default function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => readStored('language', 'en', (v) => v === 'en' || v === 'ne'))

  useEffect(() => {
    document.documentElement.lang = language
    writeStored('language', language)
  }, [language])

  const t = useCallback((key) => translations[language][key] ?? translations.en[key] ?? key, [language])
  const value = useMemo(() => ({ language, setLanguage, t }), [language, t])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
