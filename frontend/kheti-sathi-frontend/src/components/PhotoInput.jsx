import { Camera, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLanguage } from '../context/language.js'

const TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024

export default function PhotoInput({ file, onChange }) {
  const { t } = useLanguage()
  const [invalid, setInvalid] = useState(false)
  const [preview, setPreview] = useState(null)

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  function select(next) {
    onChange(next)
    setPreview(next ? URL.createObjectURL(next) : null)
  }

  function onPick(event) {
    const picked = event.target.files?.[0]
    event.target.value = '' // lets the same file be chosen again
    if (!picked) return
    const ok = TYPES.includes(picked.type) && picked.size <= MAX_BYTES
    setInvalid(!ok)
    if (ok) select(picked)
  }

  return (
    <div className="space-y-2">
      <p className="font-semibold">{t('diagnosis.photo')}</p>
      <label className="btn-light w-full cursor-pointer focus-within:outline-3 focus-within:outline-amber-500">
        <Camera aria-hidden className="h-5 w-5" />{t('diagnosis.choosePhoto')}
        <input type="file" accept={TYPES.join(',')} className="sr-only" onChange={onPick} />
      </label>
      {invalid && <p role="alert" className="text-sm font-semibold text-red-700">{t('diagnosis.photoError')}</p>}
      {file && preview && (
        <div className="space-y-2">
          <img src={preview} alt={file.name} className="max-h-56 rounded-xl" />
          <button type="button" className="btn-light" onClick={() => select(null)}>
            <Trash2 aria-hidden className="h-4 w-4" />{t('diagnosis.removePhoto')}
          </button>
        </div>
      )}
    </div>
  )
}
