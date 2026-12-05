import { Component } from 'react'
import { LanguageContext } from '../context/language.js'

export default class ErrorBoundary extends Component {
  static contextType = LanguageContext
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    const { t } = this.context
    return (
      <div role="alert" className="mx-auto max-w-md p-8 text-center">
        <p className="mb-4 text-lg font-semibold">{t('crash.title')}</p>
        <button className="btn" onClick={() => window.location.assign('/')}>{t('crash.reload')}</button>
      </div>
    )
  }
}
