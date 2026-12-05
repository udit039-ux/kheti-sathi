import { useEffect, useRef, useState } from 'react'
import DiagnosisResult from '../components/DiagnosisResult.jsx'
import PhotoInput from '../components/PhotoInput.jsx'
import { ErrorMessage, Loading, Notice } from '../components/StateViews.jsx'
import { useLanguage } from '../context/language.js'
import { useAsync } from '../hooks/useAsync.js'
import { addActivity } from '../lib/activity.js'
import { CROPS, cropLabel } from '../lib/locations.js'
import { requestDiagnosis } from '../services/diagnosisService.js'
import { getHealth } from '../services/healthService.js'

const IDLE = { status: 'idle' }

export default function Diagnosis() {
  const { t, language } = useLanguage()
  const [crop, setCrop] = useState('')
  const [symptoms, setSymptoms] = useState('')
  const [photo, setPhoto] = useState(null)
  const [missing, setMissing] = useState(false)
  const [outcome, setOutcome] = useState(IDLE)
  const controllerRef = useRef(null)
  // Photos are only uploaded when the backend says it can analyse them.
  const health = useAsync((signal) => getHealth({ signal }), 'health')
  const canSendPhoto = health.data?.imageDiagnosis === true

  useEffect(() => () => controllerRef.current?.abort(), [])

  // Any edit makes an earlier result out of date.
  const edit = (setter) => (value) => {
    controllerRef.current?.abort()
    setOutcome(IDLE)
    setMissing(false)
    setter(value)
  }

  async function submit(event) {
    event?.preventDefault()
    if (!crop || !symptoms.trim()) {
      setMissing(true)
      return
    }
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const image = canSendPhoto ? photo : null
    setOutcome({ status: 'loading' })
    try {
      const result = await requestDiagnosis(
        { crop, symptoms: symptoms.trim(), language, image },
        { signal: controller.signal },
      )
      if (controller.signal.aborted) return
      addActivity('diagnosis', `${cropLabel(crop, language)}: ${symptoms.trim()}`)
      setOutcome({ status: 'done', result, sentImage: Boolean(image) })
    } catch (error) {
      if (!controller.signal.aborted) setOutcome({ status: 'error', error })
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="page-title">{t('diagnosis.title')}</h1>
      <form onSubmit={submit} noValidate className="card space-y-4">
        <label className="block space-y-1">
          <span className="font-semibold">{t('diagnosis.crop')}</span>
          <select className="field" aria-label={t('diagnosis.crop')} value={crop} onChange={(e) => edit(setCrop)(e.target.value)}>
            <option value="">{t('diagnosis.chooseCrop')}</option>
            {CROPS.map((item) => <option key={item.id} value={item.id}>{item[language]}</option>)}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">{t('diagnosis.symptoms')}</span>
          <textarea
            className="field"
            rows={4}
            aria-label={t('diagnosis.symptoms')}
            maxLength={1000}
            value={symptoms}
            placeholder={t('diagnosis.symptomsHint')}
            onChange={(e) => edit(setSymptoms)(e.target.value)}
          />
        </label>
        <PhotoInput file={photo} onChange={edit(setPhoto)} />
        <Notice>{t(canSendPhoto ? 'diagnosis.photoUsed' : 'diagnosis.photoNotUsed')}</Notice>
        {missing && <p role="alert" className="font-semibold text-red-700">{t('diagnosis.required')}</p>}
        <button type="submit" className="btn w-full sm:w-auto" disabled={outcome.status === 'loading'}>
          {t('diagnosis.submit')}
        </button>
      </form>
      {outcome.status === 'loading' && <Loading />}
      {outcome.status === 'error' && <ErrorMessage error={outcome.error} onRetry={() => submit()} />}
      {outcome.status === 'done' && <DiagnosisResult result={outcome.result} sentImage={outcome.sentImage} />}
    </div>
  )
}
