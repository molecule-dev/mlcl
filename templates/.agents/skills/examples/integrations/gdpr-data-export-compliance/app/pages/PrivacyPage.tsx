import { useEffect, useState } from 'react'

import { serverErrorMessage } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/** `GET /api/privacy/summary` (see api/handlers/privacy.ts). */
type Summary = { email: string | null; erased: string[]; retained: string[] }

/** `POST /api/privacy/erase` — the provider's DeletionResult, trimmed. */
type EraseResult = {
  status: 'completed' | 'partial' | 'failed' | 'pending' | 'in_progress'
  deletedCategories: string[]
  retainedCategories: string[]
}

const isEraseResult = (value: unknown): value is EraseResult =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as EraseResult).status === 'string' &&
  Array.isArray((value as EraseResult).deletedCategories) &&
  Array.isArray((value as EraseResult).retainedCategories)

const isSummary = (value: unknown): value is Summary =>
  typeof value === 'object' &&
  value !== null &&
  Array.isArray((value as Summary).erased) &&
  Array.isArray((value as Summary).retained)

/**
 * "Privacy & your data": download everything the app holds about you (JSON), and
 * erase it. The erase button only enables once the typed email matches, and the
 * result names what was kept for legal reasons instead of claiming a total wipe.
 */
export function PrivacyPage() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [summary, setSummary] = useState<Summary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState('')
  const [erasing, setErasing] = useState(false)
  const [result, setResult] = useState<EraseResult | null>(null)

  const categoryLabel = (category: string): string =>
    t(`privacy.category.${category}`, undefined, { defaultValue: category })

  useEffect(() => {
    let cancelled = false
    const failed = t('privacy.loadFailed', undefined, {
      defaultValue: 'Could not load your privacy settings.',
    })
    async function load(): Promise<void> {
      try {
        const res = await http.get('/api/privacy/summary')
        if (cancelled) return
        if (isSummary(res.data)) setSummary(res.data)
        else setError(failed)
      } catch (err) {
        if (!cancelled) setError(serverErrorMessage(err) ?? failed)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function downloadExport(): Promise<void> {
    setDownloading(true)
    setError(null)
    try {
      const res = await http.get('/api/privacy/export', { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `my-data-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(
        serverErrorMessage(err) ??
          t('privacy.exportFailed', undefined, { defaultValue: 'The export failed — try again.' }),
      )
    } finally {
      setDownloading(false)
    }
  }

  async function erase(): Promise<void> {
    setErasing(true)
    setError(null)
    try {
      const res = await http.post('/api/privacy/erase', { confirm_email: confirmEmail })
      if (!isEraseResult(res.data)) {
        // A 2xx without the result shape says nothing about what was erased —
        // never show "erased" on a guess.
        setError(
          t('privacy.eraseUnknown', undefined, {
            defaultValue: 'The erasure response was unreadable — reload to check your account.',
          }),
        )
        return
      }
      setResult(res.data)
    } catch (err) {
      setError(
        serverErrorMessage(err) ??
          t('privacy.eraseFailed', undefined, {
            defaultValue: 'Your data could not be erased — try again or contact support.',
          }),
      )
    } finally {
      setErasing(false)
    }
  }

  const emailMatches =
    summary?.email != null &&
    confirmEmail.trim().toLowerCase() === summary.email.trim().toLowerCase()

  if (result) {
    return (
      <section
        className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }), cm.sp('p', 6), cm.maxW('sm'))}
      >
        <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
          {result.status === 'completed'
            ? t('privacy.erasedTitle', undefined, { defaultValue: 'Your data has been erased' })
            : t('privacy.partialTitle', undefined, {
                defaultValue: 'Your data has been partly erased',
              })}
        </h1>
        {result.deletedCategories.length > 0 ? (
          <p>
            {t(
              'privacy.erasedList',
              { list: result.deletedCategories.map(categoryLabel).join(', ') },
              { defaultValue: 'Erased: {{list}}.' },
            )}
          </p>
        ) : null}
        {result.retainedCategories.length > 0 ? (
          <div className={cm.alert({ variant: 'warning' })}>
            {t(
              'privacy.retainedList',
              { list: result.retainedCategories.map(categoryLabel).join(', ') },
              {
                defaultValue:
                  'Kept because the law requires it: {{list}}. It is no longer linked to your name or email.',
              },
            )}
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => window.location.assign('/')}
          className={cm.button({ variant: 'solid' })}
        >
          {t('privacy.continue', undefined, { defaultValue: 'Continue' })}
        </button>
      </section>
    )
  }

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }), cm.sp('p', 6), cm.maxW('sm'))}>
      <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
        {t('privacy.title', undefined, { defaultValue: 'Privacy & your data' })}
      </h1>
      {error ? (
        <p role="alert" className={cm.textError}>
          {error}
        </p>
      ) : null}

      <section className={cm.cn(cm.card({ variant: 'outline' }), cm.sp('p', 6))}>
        <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
            {t('privacy.exportTitle', undefined, { defaultValue: 'Download your data' })}
          </h2>
          <p className={cm.textMuted}>
            {t('privacy.exportHelp', undefined, {
              defaultValue: 'A JSON file with everything this app stores about you.',
            })}
          </p>
          <button
            type="button"
            disabled={downloading}
            onClick={() => void downloadExport()}
            className={cm.button({ variant: 'outline' })}
          >
            {downloading
              ? t('privacy.preparing', undefined, { defaultValue: 'Preparing…' })
              : t('privacy.download', undefined, { defaultValue: 'Download my data' })}
          </button>
        </div>
      </section>

      <section className={cm.cn(cm.card({ variant: 'outline' }), cm.sp('p', 6))}>
        <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
            {t('privacy.eraseTitle', undefined, { defaultValue: 'Erase your data' })}
          </h2>
          {summary ? (
            <>
              <p className={cm.textMuted}>
                {t(
                  'privacy.eraseHelp',
                  { list: summary.erased.map(categoryLabel).join(', ') },
                  {
                    defaultValue:
                      'Permanently erases {{list}} and signs you out everywhere. This cannot be undone.',
                  },
                )}
              </p>
              {summary.retained.length > 0 ? (
                <p className={cm.textMuted}>
                  {t(
                    'privacy.retainHelp',
                    { list: summary.retained.map(categoryLabel).join(', ') },
                    { defaultValue: 'Kept for legal reasons: {{list}}.' },
                  )}
                </p>
              ) : null}
              <label htmlFor="privacy-confirm" className={cm.label({ required: true })}>
                {t('privacy.confirmLabel', undefined, {
                  defaultValue: 'Type your account email to confirm',
                })}
              </label>
              <input
                id="privacy-confirm"
                type="email"
                autoComplete="off"
                value={confirmEmail}
                onChange={(event) => setConfirmEmail(event.target.value)}
                className={cm.input({})}
              />
              <button
                type="button"
                disabled={!emailMatches || erasing}
                onClick={() => void erase()}
                className={cm.button({ variant: 'solid', color: 'error' })}
              >
                {erasing
                  ? t('privacy.erasing', undefined, { defaultValue: 'Erasing…' })
                  : t('privacy.erase', undefined, { defaultValue: 'Erase my data' })}
              </button>
            </>
          ) : null}
        </div>
      </section>
    </div>
  )
}
