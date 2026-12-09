/**
 * Event-type editor — `/event-types/:id` (`:id` may be `new`).
 *
 * - On mount with a real id: GET /api/event-types/:id and prefill the form.
 * - "Save changes" persists via POST or PATCH and shows the saved-at
 *   timestamp + the canonical row.
 * - Toggling Active immediately flips `is_active` (PATCH) so the public
 *   /book/:slug page reflects the change.
 * - "Copy link" copies the absolute /book/:slug URL to the clipboard.
 * - "Delete" deletes the event type and routes back to the catalog.
 *
 * NOTE: weekly availability lives on the dedicated /availability page
 * (the rules are scoped to the user, not to a single event type).
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { error as logError } from '@molecule/app-logger'
import { useForm, useHttpClient, useOptimisticValue, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { unwrapSingle } from '../lib/unwrap.js'

const DURATION_PRESETS = [15, 30, 45, 60, 90] as const

const TABS = [
  { key: 'general', label: 'General' },
  { key: 'reminders', label: 'Reminders' },
] as const

const LOCATION_KINDS = [
  { value: 'jitsi', label: 'Jitsi' },
  { value: 'zoom', label: 'Zoom' },
  { value: 'google_meet', label: 'Google Meet' },
  { value: 'in_person', label: 'In person' },
  { value: 'phone', label: 'Phone' },
  { value: 'custom', label: 'Custom' },
] as const

interface ApiEventType {
  id: string
  owner_id: string
  name: string
  slug: string
  description: string | null
  duration_minutes: number
  location_kind: string
  location_value: unknown
  buffer_before_minutes: number
  buffer_after_minutes: number
  min_notice_minutes: number
  max_per_day: number | null
  requires_confirmation: boolean
  color: string | null
  is_active: boolean
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80) || 'event'
  )
}

export function EventTypeEditor() {
  const { id } = useParams<{ id: string }>()
  return <EventTypeEditorForm key={id ?? 'new'} id={id} />
}

/** Each route record owns its drafts and pending saves. */
function EventTypeEditorForm({ id }: { id: string | undefined }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const isNew = !id || id === 'new'

  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]['key']>('general')

  const [name, setName, fillName] = useForm({ defaultValues: { value: 'Discovery call' } }).asState(
    'value',
  )
  const [slug, setSlug, fillSlug] = useForm({ defaultValues: { value: 'discovery' } }).asState(
    'value',
  )
  const [duration, setDuration] = useState<number>(30)
  const [description, setDescription, fillDescription] = useForm({
    defaultValues: { value: '' },
  }).asState('value')
  const [locationKind, setLocationKind, fillLocationKind] = useForm<{ value: string }>({
    defaultValues: { value: 'jitsi' },
  }).asState('value')
  const [bufferBefore, setBufferBefore, fillBufferBefore] = useForm({
    defaultValues: { value: 0 },
  }).asState('value')
  const [bufferAfter, setBufferAfter, fillBufferAfter] = useForm({
    defaultValues: { value: 0 },
  }).asState('value')
  const [minNotice, setMinNotice, fillMinNotice] = useForm({ defaultValues: { value: 0 } }).asState(
    'value',
  )
  const [active, setActive] = useState(true)
  const [loaded, setLoaded] = useState(isNew)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [copyState, setCopyState] = useState<'idle' | 'copied'>('idle')

  const slugTouchedRef = useState(!isNew)[0]
  const [slugTouched, setSlugTouched] = useState<boolean>(slugTouchedRef)

  useEffect(() => {
    if (isNew) {
      setLoaded(true)
      return
    }
    let cancelled = false
    setLoaded(false)
    setLoadError(null)
    http
      .get<ApiEventType>(`/api/event-types/${encodeURIComponent(id ?? '')}`)
      .then((res) => {
        if (cancelled) return
        const et = unwrapSingle<ApiEventType>(res)
        if (!et) {
          setLoadError(t('eventTypeEditor.notFound', {}, { defaultValue: 'Event type not found.' }))
          return
        }
        fillName(et.name)
        fillSlug(et.slug)
        setDuration(et.duration_minutes)
        fillDescription(et.description ?? '')
        fillLocationKind(et.location_kind)
        fillBufferBefore(et.buffer_before_minutes)
        fillBufferAfter(et.buffer_after_minutes)
        fillMinNotice(et.min_notice_minutes)
        setActive(!!et.is_active)
        setSlugTouched(true)
      })
      .catch(() => {
        if (cancelled) return
        setLoadError(
          t('eventTypeEditor.loadError', {}, { defaultValue: 'Could not load this event type.' }),
        )
      })
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [
    fillBufferAfter,
    fillBufferBefore,
    fillDescription,
    fillLocationKind,
    fillMinNotice,
    fillName,
    fillSlug,
    http,
    id,
    isNew,
    t,
  ])

  const liveSlug = useMemo(() => slugify(slug || name || 'event'), [slug, name])

  // Auto-derive slug from name when the user hasn't edited it manually.
  useEffect(() => {
    if (slugTouched) return
    fillSlug(slugify(name))
  }, [fillSlug, name, slugTouched])

  // The Active switch of a saved event type changes at once and saves in order, so a quick
  // pause-resume never leaves it showing a state the server does not hold. `active` stays the
  // server's value (or the draft's, for a new event type).
  const activeSwitch = useOptimisticValue<boolean>({
    value: active,
    commit: async (next) => {
      const res = await http.patch<ApiEventType>(
        `/api/event-types/${encodeURIComponent(id ?? '')}`,
        { is_active: next },
      )
      const et = unwrapSingle<ApiEventType>(res)
      if (!et) return
      setSavedAt(new Date())
      return !!et.is_active
    },
    onError: (error) => {
      logError('eventTypeEditor.toggleActive', error)
      setSaveError(
        t(
          'eventTypeEditor.toggleError',
          {},
          {
            defaultValue: 'Could not change active state.',
          },
        ),
      )
    },
  })

  const buildPayload = useCallback(
    (overrides: Partial<ApiEventType> = {}): Record<string, unknown> => ({
      name: name.trim(),
      slug: liveSlug,
      description: description.trim() || null,
      duration_minutes: duration,
      location_kind: locationKind,
      buffer_before_minutes: bufferBefore,
      buffer_after_minutes: bufferAfter,
      min_notice_minutes: minNotice,
      is_active: activeSwitch.value,
      ...overrides,
    }),
    [
      name,
      liveSlug,
      description,
      duration,
      locationKind,
      bufferBefore,
      bufferAfter,
      minNotice,
      activeSwitch.value,
    ],
  )

  async function handleSave(event?: React.FormEvent) {
    event?.preventDefault()
    if (saving) return
    setSaving(true)
    setSaveError(null)
    try {
      const body = buildPayload()
      let res: unknown
      if (isNew) {
        res = await http.post<ApiEventType>('/api/event-types', body)
      } else {
        res = await http.patch<ApiEventType>(
          `/api/event-types/${encodeURIComponent(id ?? '')}`,
          body,
        )
      }
      const et = unwrapSingle<ApiEventType>(res)
      if (!et) {
        setSaveError(
          t(
            'eventTypeEditor.saveErrorMissing',
            {},
            {
              defaultValue: 'Save returned no row — please try again.',
            },
          ),
        )
        return
      }
      setSavedAt(new Date())
      // Host created or updated a booking-link definition.
      void track({
        name: isNew ? 'event_type.created' : 'event_type.updated',
        properties: { event_type_id: et.id, slug: et.slug, duration_minutes: et.duration_minutes },
      })
      if (isNew) {
        navigate(`/event-types/${et.id}`, { replace: true })
      } else {
        // Reflect any server-side coercions (e.g. slug normalization).
        setName(et.name)
        setSlug(et.slug)
        setDuration(et.duration_minutes)
        setDescription(et.description ?? '')
        setLocationKind(et.location_kind)
        setBufferBefore(et.buffer_before_minutes)
        setBufferAfter(et.buffer_after_minutes)
        setMinNotice(et.min_notice_minutes)
        setActive(!!et.is_active)
      }
    } catch (err) {
      const status = (err as { response?: { status?: number; data?: { error?: string } } })
        ?.response
      setSaveError(
        status?.data?.error ??
          t('common.couldNotSaveChanges', {}, { defaultValue: 'Could not save changes.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  function handleToggleActive() {
    if (isNew) {
      setActive((v) => !v)
      return
    }
    setSaveError(null)
    activeSwitch.update((on) => !on)
  }

  async function handleDelete() {
    if (isNew) return
    setSaveError(null)
    try {
      await http.delete(`/api/event-types/${encodeURIComponent(id ?? '')}`)
      // Host deleted a booking-link definition.
      void track({ name: 'event_type.deleted', properties: { event_type_id: id } })
      navigate('/event-types', { replace: true })
    } catch (error) {
      logError('eventTypeEditor.delete', error)
      setSaveError(
        t(
          'eventTypeEditor.deleteError',
          {},
          {
            defaultValue: 'Could not delete event type.',
          },
        ),
      )
    }
  }

  function handleCopyLink() {
    const url = `${window.location.origin}/book/${liveSlug}`
    void copyTextWithFallback(url).then((copied) => {
      if (!copied) return
      setCopyState('copied')
      setTimeout(() => setCopyState('idle'), 1500)
    })
  }

  if (!loaded) {
    return (
      <div className={cm.cn(cm.sp('p', 8))}>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('eventTypeEditor.loading', {}, { defaultValue: 'Loading event type…' })}
        </p>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.stack(4))}>
        <p
          role="alert"
          data-testid="event-type-editor-load-error"
          className={cm.cn(cm.textSize('base'), cm.textColor('error'), cm.fontWeight('semibold'))}
        >
          {loadError}
        </p>
        <Link
          to="/event-types"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.fontWeight('bold'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('eventTypeEditor.back', {}, { defaultValue: 'Back to event types' })}
        </Link>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSave}
      className={cm.cn(cm.stack(8), cm.sp('p', 8), cm.maxW({ px: 1200 }), cm.sp('mx', 'auto'))}
    >
      <header
        className={cm.cn(cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }))}
      >
        <div className={cm.stack(2)}>
          <Link
            to="/event-types"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              arrow_back
            </span>
            {t('eventTypeEditor.back', {}, { defaultValue: 'Back to event types' })}
          </Link>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {name || t('eventTypeEditor.untitled', {}, { defaultValue: 'New event type' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontFamily('mono'),
              cm.tabularNumbers,
              cm.textColor('on-surface-variant'),
            )}
          >
            /book/{liveSlug}
            {!isNew && id ? ` · ${id}` : ''}
          </p>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <button
            type="button"
            data-testid="toggle-active"
            onClick={handleToggleActive}
            disabled={saving}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.roundedFull,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(50),
              activeSwitch.value
                ? cm.cn(
                    cm.bgColor('success-container'),
                    cm.borderColor('success', undefined, 40),
                    cm.textColor('on-success-container'),
                  )
                : cm.cn(
                    cm.bgColor('surface-container'),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface-variant'),
                  ),
            )}
          >
            {activeSwitch.value
              ? t('status.active', {}, { defaultValue: 'Active' })
              : t('status.paused', {}, { defaultValue: 'Paused' })}
          </button>
          <button
            type="submit"
            data-testid="save-event-type"
            disabled={saving || !name.trim()}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('on-primary'),
              cm.cornerRadius('full'),
              cm.when({ on: 'disabled' }).opacity(50),
              cm.when({ on: 'disabled' }).cursor('not-allowed'),
              cm.when({ on: 'hover' }).shadow('md'),
            )}
          >
            {saving
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
          </button>
          {!isNew ? (
            <ConfirmButton
              label={t('common.delete', {}, { defaultValue: 'Delete' })}
              confirmLabel={t(
                'eventTypeEditor.confirmDelete',
                {},
                { defaultValue: 'Delete this event type? Existing bookings remain.' },
              )}
              pendingLabel={t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })}
              onConfirm={handleDelete}
              disarmSeconds={6}
              data-mol-id="delete-event-type"
            />
          ) : null}
        </div>
      </header>

      {saveError ? (
        <p
          role="alert"
          data-testid="event-type-editor-save-error"
          className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontWeight('semibold'))}
        >
          {saveError}
        </p>
      ) : null}
      {savedAt && !saveError ? (
        <p
          data-testid="event-type-editor-saved-at"
          className={cm.cn(cm.textSize('xs'), cm.textColor('success'), cm.fontWeight('semibold'))}
        >
          {t(
            'common.savedAt',
            { time: savedAt.toLocaleTimeString() },
            {
              defaultValue: 'Saved at {{time}}',
            },
          )}
        </p>
      ) : null}

      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('px', 1),
          cm.gap(1),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.borderWidth(2, 'bottom'),
              cm.transition('colors'),
              activeTab === tab.key
                ? cm.cn(cm.borderColor('primary'), cm.textColor('primary'))
                : cm.cn(
                    cm.borderColor('transparent'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )}
          >
            {t(`eventTypeEditor.tab.${tab.key}`, {}, { defaultValue: tab.label })}
          </button>
        ))}
      </div>

      {activeTab === 'general' ? (
        <section
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
          )}
        >
          <div
            className={cm.cn(
              cm.stack(6),
              cm.sp('p', 8),
              cm.when({ from: 'lg' }).columnSpan(8),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('3xl'),
              cm.shadow('sm'),
            )}
          >
            <div className={cm.stack(2)}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
                htmlFor="ete-name"
              >
                {t('eventTypeEditor.fields.name', {}, { defaultValue: 'Name' })}
              </label>
              <input
                id="ete-name"
                data-testid="event-type-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.textSize('lg'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 40),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.transition('all'),
                )}
              />
            </div>

            <div className={cm.stack(2)}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
                htmlFor="ete-slug"
              >
                {t('eventTypeEditor.fields.slug', {}, { defaultValue: 'Booking link slug' })}
              </label>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.sp('px', 4),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'focus-within' }).ring(2),
                  cm.when({ on: 'focus-within' }).ringColor('primary', 40),
                  cm.when({ on: 'focus-within' }).borderColor('primary'),
                  cm.transition('all'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  /book/
                </span>
                <input
                  id="ete-slug"
                  data-testid="event-type-slug"
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlug(e.target.value)
                    setSlugTouched(true)
                  }}
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    cm.bgColor('transparent'),
                    cm.borderStyle('none'),
                    cm.when({ on: 'focus' }).ring(0),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface'),
                  )}
                />
              </div>
            </div>

            <div className={cm.stack(2)}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.duration', {}, { defaultValue: 'Duration' })}
              </p>
              <div className={cm.cn(cm.flex({ wrap: 'wrap' }), cm.gap(2))}>
                {DURATION_PRESETS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    data-testid={`duration-${d}`}
                    onClick={() => setDuration(d)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.roundedFull,
                      cm.borderWidth(),
                      cm.transition('colors'),
                      duration === d
                        ? cm.cn(
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                            cm.borderColor('primary'),
                            cm.shadow('sm'),
                          )
                        : cm.cn(
                            cm.bgColor('surface'),
                            cm.textColor('on-surface-variant'),
                            cm.borderColor('outline-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          ),
                    )}
                  >
                    {d}m
                  </button>
                ))}
              </div>
            </div>

            <div className={cm.stack(2)}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
                htmlFor="ete-location"
              >
                {t('eventTypeEditor.fields.location', {}, { defaultValue: 'Default location' })}
              </label>
              <select
                id="ete-location"
                data-testid="event-type-location"
                value={locationKind}
                onChange={(e) => setLocationKind(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 40),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.transition('all'),
                )}
              >
                {LOCATION_KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {t(`eventTypeEditor.location.${k.value}`, {}, { defaultValue: k.label })}
                  </option>
                ))}
              </select>
            </div>

            <div className={cm.stack(2)}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
                htmlFor="ete-desc"
              >
                {t('form.description', {}, { defaultValue: 'Description' })}
              </label>
              <textarea
                id="ete-desc"
                data-testid="event-type-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 40),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.transition('all'),
                  cm.lineHeight('relaxed'),
                )}
              />
            </div>
          </div>

          <aside
            className={cm.cn(
              cm.stack(4),
              cm.sp('p', 6),
              cm.when({ from: 'lg' }).columnSpan(4),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('3xl'),
              cm.shadow('sm'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('eventTypeEditor.preview.heading', {}, { defaultValue: 'Booking link preview' })}
            </h3>
            <div
              className={cm.cn(
                cm.sp('p', 5),
                cm.stack(3),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary', 10),
                cm.gradientTo('primary-container', 30),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 20),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {window.location.host}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {name}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                /book/{liveSlug}
              </p>
              <p
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  schedule
                </span>
                {duration} min
              </p>
            </div>
            <button
              type="button"
              data-testid="copy-link"
              onClick={handleCopyLink}
              className={cm.cn(
                cm.sp('py', 3),
                cm.roundedFull,
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {copyState === 'copied'
                ? t('common.copiedBang', {}, { defaultValue: 'Copied!' })
                : t('eventTypeEditor.preview.copy', {}, { defaultValue: 'Copy link' })}
            </button>

            <div
              className={cm.cn(
                cm.stack(3),
                cm.sp('pt', 4),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <h4
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('eventTypeEditor.advanced.heading', {}, { defaultValue: 'Buffers + notice' })}
              </h4>
              <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
                <label
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.gap(1),
                    cm.textSize('xs'),
                    cm.flexFactor(1),
                    cm.minW({ px: 120 }),
                  )}
                >
                  {t(
                    'eventTypeEditor.advanced.bufferBefore',
                    {},
                    { defaultValue: 'Buffer before (min)' },
                  )}
                  <input
                    type="number"
                    min={0}
                    max={720}
                    data-testid="buffer-before"
                    value={bufferBefore}
                    onChange={(e) => setBufferBefore(Math.max(0, Number(e.target.value) || 0))}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.bgColor('surface'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.outline('none'),
                      cm.textSize('sm'),
                      cm.fontFamily('mono'),
                      cm.tabularNumbers,
                    )}
                  />
                </label>
                <label
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.gap(1),
                    cm.textSize('xs'),
                    cm.flexFactor(1),
                    cm.minW({ px: 120 }),
                  )}
                >
                  {t(
                    'eventTypeEditor.advanced.bufferAfter',
                    {},
                    { defaultValue: 'Buffer after (min)' },
                  )}
                  <input
                    type="number"
                    min={0}
                    max={720}
                    data-testid="buffer-after"
                    value={bufferAfter}
                    onChange={(e) => setBufferAfter(Math.max(0, Number(e.target.value) || 0))}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.bgColor('surface'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.outline('none'),
                      cm.textSize('sm'),
                      cm.fontFamily('mono'),
                      cm.tabularNumbers,
                    )}
                  />
                </label>
                <label
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.gap(1),
                    cm.textSize('xs'),
                    cm.flexFactor(1),
                    cm.minW({ px: 120 }),
                  )}
                >
                  {t(
                    'eventTypeEditor.advanced.minNotice',
                    {},
                    { defaultValue: 'Min. notice (min)' },
                  )}
                  <input
                    type="number"
                    min={0}
                    max={43200}
                    data-testid="min-notice"
                    value={minNotice}
                    onChange={(e) => setMinNotice(Math.max(0, Number(e.target.value) || 0))}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.bgColor('surface'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.outline('none'),
                      cm.textSize('sm'),
                      cm.fontFamily('mono'),
                      cm.tabularNumbers,
                    )}
                  />
                </label>
              </div>
            </div>
          </aside>
        </section>
      ) : null}

      {activeTab === 'reminders' ? (
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.stack(4),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('3xl'),
            cm.shadow('sm'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('eventTypeEditor.reminders.heading', {}, { defaultValue: 'Reminders' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'eventTypeEditor.reminders.body',
              {},
              {
                defaultValue:
                  'Email reminders fire automatically — invitee gets a confirmation right away and the host gets a "new booking" notice.',
              },
            )}
          </p>
        </section>
      ) : null}
    </form>
  )
}

export default EventTypeEditor
