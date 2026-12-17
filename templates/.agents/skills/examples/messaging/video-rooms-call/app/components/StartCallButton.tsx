import { type FormEvent, type ReactElement, useState } from 'react'

import { serverErrorMessage } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/**
 * Creates a call (`POST /api/video-calls`) and hands its id to `onCreated`.
 *
 * Navigation stays with the caller, for example
 * `onCreated={(id) => navigate('/calls/' + id)}`, where that route renders
 * `<VideoCall callId={id} />`. The call page's URL is the invitation: share it
 * with the people who should join.
 */
export function StartCallButton({
  onCreated,
}: {
  onCreated: (callId: string) => void
}): ReactElement {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [title, setTitle] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function start(e: FormEvent): Promise<void> {
    e.preventDefault()
    const name = title.trim()
    if (!name || creating) return
    setCreating(true)
    setError(null)
    try {
      const res = await http.post<{ id?: unknown }>('/api/video-calls', { title: name })
      const id = res.data?.id
      if (typeof id !== 'string') throw new Error('no call id')
      setTitle('')
      onCreated(id)
    } catch (err: unknown) {
      setError(
        serverErrorMessage(err) ??
          t('videoCall.createFailed', undefined, { defaultValue: 'Could not start a call.' }),
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <form onSubmit={start} className={cm.flex({ direction: 'col', gap: 'sm' })}>
      <div className={cm.flex({ direction: 'row', gap: 'sm' })}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          aria-label={t('videoCall.titleLabel', undefined, { defaultValue: 'Call name' })}
          placeholder={t('videoCall.titlePlaceholder', undefined, {
            defaultValue: 'Weekly sync',
          })}
          className={cm.cn(cm.flex1, cm.input())}
        />
        <button type="submit" disabled={creating} className={cm.button()}>
          {creating
            ? t('videoCall.creating', undefined, { defaultValue: 'Starting…' })
            : t('videoCall.start', undefined, { defaultValue: 'Start a call' })}
        </button>
      </div>
      {error ? (
        <p role="alert" className={cm.textError}>
          {error}
        </p>
      ) : null}
    </form>
  )
}
