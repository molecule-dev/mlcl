import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

interface TierDraft {
  id: string
  serverId?: string
  name: string
  description: string
  price: string
  total: string
}

const STEPS = [
  { key: 'basics', defaultLabel: 'Basics' },
  { key: 'when', defaultLabel: 'Date & venue' },
  { key: 'tiers', defaultLabel: 'Tickets' },
  { key: 'review', defaultLabel: 'Review' },
] as const

const CATEGORY_OPTIONS = ['Music', 'Tech', 'Sports', 'Arts', 'Food', 'Business', 'General'] as const

function blankTier(): TierDraft {
  return {
    id: `local-${Math.random().toString(36).slice(2, 9)}`,
    name: '',
    description: '',
    price: '',
    total: '',
  }
}

interface EventApiRow {
  id: string
  title: string
  description?: string | null
  category: string
  venue?: string | null
  venue_address?: string | null
  city?: string | null
  start_date: string
  start_time?: string | null
  end_time?: string | null
  status?: string | null
  min_price?: number | null
  tags?: string[] | null
}

interface TierApiRow {
  id: string
  name: string
  description?: string | null
  price_cents: number
  quantity_total: number
}

export function CreateEvent({
  mode = 'create' as 'create' | 'edit',
}: {
  mode?: 'create' | 'edit'
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id: routeId } = useParams<{ id: string }>()

  const [step, setStep] = useState<(typeof STEPS)[number]['key']>('basics')
  const [eventId, setEventId] = useState<string | null>(routeId ?? null)
  const [title, setTitle, fillTitle] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [description, setDescription, fillDescription] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [category, setCategory, fillCategory] = useForm<{ value: string }>({
    defaultValues: { value: 'Music' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [venue, setVenue, fillVenue] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [venueAddress, setVenueAddress, fillVenueAddress] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [city, setCity, fillCity] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [startDate, setStartDate, fillStartDate] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [startTime, setStartTime, fillStartTime] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [endTime, setEndTime, fillEndTime] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [status, setStatus] = useState<'draft' | 'published'>('draft')
  const [tagsInput, setTagsInput, fillTagsInput] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId]),
  }).asState('value')
  const [tiers, setTiers] = useState<TierDraft[]>([blankTier()])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [loadingExisting, setLoadingExisting] = useState(mode === 'edit')

  useEffect(() => {
    if (mode !== 'edit' || !routeId) return
    let cancelled = false
    async function load() {
      setLoadingExisting(true)
      try {
        const [eventRes, tierRes] = await Promise.all([
          http.get(`/api/events/${routeId}`),
          http.get(`/api/ticket-tiers?event_id=${encodeURIComponent(String(routeId))}`),
        ])
        if (cancelled) return
        const e = eventRes.data as EventApiRow
        setEventId(e.id)
        fillTitle(e.title ?? '')
        fillDescription(e.description ?? '')
        fillCategory(e.category ?? 'Music')
        fillVenue(e.venue ?? '')
        fillVenueAddress(e.venue_address ?? '')
        fillCity(e.city ?? '')
        fillStartDate(e.start_date ? new Date(e.start_date).toISOString().slice(0, 10) : '')
        fillStartTime(e.start_time ?? '')
        fillEndTime(e.end_time ?? '')
        setStatus((e.status as 'draft' | 'published') ?? 'draft')
        fillTagsInput(Array.isArray(e.tags) ? e.tags.join(', ') : '')
        const apiTiers = (tierRes.data as TierApiRow[]) ?? []
        setTiers(
          apiTiers.length > 0
            ? apiTiers.map((tier) => ({
                id: tier.id,
                serverId: tier.id,
                name: tier.name,
                description: tier.description ?? '',
                price: ((tier.price_cents ?? 0) / 100).toString(),
                total: String(tier.quantity_total ?? 0),
              }))
            : [blankTier()],
        )
      } catch (err) {
        if (!cancelled) setError((err as Error).message ?? 'Failed to load event')
      } finally {
        if (!cancelled) setLoadingExisting(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [
    fillCategory,
    fillCity,
    fillDescription,
    fillEndTime,
    fillStartDate,
    fillStartTime,
    fillTagsInput,
    fillTitle,
    fillVenue,
    fillVenueAddress,
    http,
    mode,
    routeId,
  ])

  function addTier() {
    setTiers((prev) => [...prev, blankTier()])
  }

  function removeTier(id: string) {
    setTiers((prev) => (prev.length === 1 ? prev : prev.filter((t) => t.id !== id)))
  }

  function patchTier(id: string, patch: Partial<TierDraft>) {
    setTiers((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  }

  /**
   * Validate the form for the requested target status.
   * Drafts only require a title — everything else can be filled in later.
   * Publishing requires a fully-specified event with at least one tier so
   * attendees actually have something to buy.
   */
  function validate(targetStatus: 'draft' | 'published' = 'published'): string | null {
    if (!title.trim())
      return t('createEvent.validate.title', {}, { defaultValue: 'Event title is required.' })
    if (targetStatus === 'draft') return null
    if (!startDate)
      return t('createEvent.validate.startDate', {}, { defaultValue: 'Start date is required.' })
    if (!venue.trim())
      return t('createEvent.validate.venue', {}, { defaultValue: 'Venue is required.' })
    const cleanedTiers = tiers.filter((tier) => tier.name.trim())
    if (cleanedTiers.length === 0)
      return t('createEvent.validate.tiers', {}, { defaultValue: 'Add at least one ticket tier.' })
    for (const tier of cleanedTiers) {
      const priceNum = Number(tier.price)
      if (Number.isNaN(priceNum) || priceNum < 0)
        return t(
          'createEvent.validate.price',
          { name: tier.name },
          { defaultValue: 'Price for "{{name}}" must be a non-negative number.' },
        )
      const totalNum = Number(tier.total)
      if (!Number.isInteger(totalNum) || totalNum <= 0)
        return t(
          'createEvent.validate.quantity',
          { name: tier.name },
          { defaultValue: 'Quantity for "{{name}}" must be a positive integer.' },
        )
    }
    return null
  }

  async function persistEventBasics(targetStatus: 'draft' | 'published'): Promise<string> {
    const startIso = startDate
      ? new Date(`${startDate}T${startTime || '00:00'}:00`).toISOString()
      : undefined
    const cleanedTiers = tiers.filter((tier) => tier.name.trim())
    const minPrice = cleanedTiers.reduce((min, tier) => {
      const p = Number(tier.price)
      if (Number.isNaN(p)) return min
      return p < min ? p : min
    }, Number.POSITIVE_INFINITY)
    const ticketsTotal = cleanedTiers.reduce((sum, tier) => sum + Number(tier.total || 0), 0)
    const tagsList = tagsInput
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0)
    const body: Record<string, unknown> = {
      title: title.trim(),
      description: description.trim() || undefined,
      category,
      venue: venue.trim(),
      venue_address: venueAddress.trim() || undefined,
      city: city.trim() || undefined,
      start_date: startIso,
      start_time: startTime || undefined,
      end_time: endTime || undefined,
      status: targetStatus,
      tickets_total: ticketsTotal,
      min_price: Number.isFinite(minPrice) ? minPrice : 0,
      tags: tagsList,
    }
    if (eventId) {
      const res = await http.put(`/api/events/${eventId}`, body)
      const updated = res.data as { id: string }
      void track({
        name: 'event.updated',
        properties: { event_id: updated.id, status: targetStatus },
      })
      return updated.id
    }
    const res = await http.post('/api/events', body)
    const created = res.data as { id: string }
    setEventId(created.id)
    void track({
      name: 'event.created',
      properties: { event_id: created.id, status: targetStatus },
    })
    return created.id
  }

  async function persistTiers(targetEventId: string): Promise<void> {
    const cleaned = tiers.filter((tier) => tier.name.trim())
    for (const tier of cleaned) {
      const body = {
        event_id: targetEventId,
        name: tier.name.trim(),
        description: tier.description.trim() || undefined,
        price_cents: Math.round(Number(tier.price) * 100),
        quantity_total: Number(tier.total),
      }
      if (tier.serverId) {
        await http.put(`/api/ticket-tiers/${tier.serverId}`, body)
      } else {
        const res = await http.post('/api/ticket-tiers', body)
        const created = res.data as { id: string }
        patchTier(tier.id, { serverId: created.id })
      }
    }
  }

  async function handleSubmit(e: React.FormEvent, targetStatus: 'draft' | 'published') {
    e.preventDefault()
    const issue = validate(targetStatus)
    if (issue) {
      setError(issue)
      setSuccess(null)
      return
    }
    setBusy(true)
    setError(null)
    setSuccess(null)
    try {
      const targetId = await persistEventBasics(targetStatus)
      await persistTiers(targetId)
      if (targetStatus === 'published') {
        await http.put(`/api/events/${targetId}/publish`, {})
        void track({ name: 'event.published', properties: { event_id: targetId } })
      }
      setStatus(targetStatus)
      setSuccess(
        targetStatus === 'published'
          ? t('createEvent.successPublished', {}, { defaultValue: 'Event published.' })
          : t('createEvent.successDraft', {}, { defaultValue: 'Saved as draft.' }),
      )
      navigate(`/events/${targetId}`)
    } catch (err) {
      setError((err as Error).message ?? 'Could not save event')
    } finally {
      setBusy(false)
    }
  }

  async function cancelEvent() {
    if (!eventId) return
    setBusy(true)
    setError(null)
    try {
      await http.put(`/api/events/${eventId}/cancel`, {})
      void track({ name: 'event.cancelled', properties: { event_id: eventId } })
      setStatus('draft')
      setSuccess(t('createEvent.successCancelled', {}, { defaultValue: 'Event cancelled.' }))
      navigate('/dashboard')
    } catch (err) {
      setError((err as Error).message ?? 'Could not cancel event')
    } finally {
      setBusy(false)
    }
  }

  async function deleteEvent() {
    if (!eventId) return
    setBusy(true)
    setError(null)
    try {
      await http.delete(`/api/events/${eventId}`)
      void track({ name: 'event.deleted', properties: { event_id: eventId } })
      navigate('/dashboard')
    } catch (err) {
      setError((err as Error).message ?? 'Could not delete event')
    } finally {
      setBusy(false)
    }
  }

  if (loadingExisting) {
    return (
      <div
        className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textMuted)}
        data-mol-id="page-edit-event"
      >
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.stack(8),
        cm.maxW('6xl'),
        cm.w('full'),
        cm.sp('mx', 'auto'),
      )}
      data-mol-id={`page-${mode === 'edit' ? 'edit' : 'create'}-event`}
    >
      <header className={cm.stack(2)}>
        <Link
          to="/dashboard"
          className={cm.cn(
            cm.textSize('xs'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
        </Link>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {mode === 'edit'
            ? t('createEvent.editHeading', {}, { defaultValue: 'Edit event' })
            : t('createEvent.heading', {}, { defaultValue: 'Host a new event' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('xl'))}>
          {mode === 'edit'
            ? t(
                'createEvent.editSubtitle',
                {},
                {
                  defaultValue:
                    'Update event details and ticket tiers. Save changes to push to your live page.',
                },
              )
            : t(
                'createEvent.subtitle',
                {},
                {
                  defaultValue:
                    'Tell us where, when, and what to charge. We’ll handle the rest — payments, QR delivery, and check-in.',
                },
              )}
        </p>
        {status === 'published' ? (
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.w('fit'),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ background: 'var(--color-success-light)', color: 'var(--color-success)' }}
            data-mol-id="event-status-published"
          >
            {t('createEvent.statusLive', {}, { defaultValue: 'Live · on sale' })}
          </span>
        ) : null}
      </header>

      {/* Step indicator */}
      <ol
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(3),
          cm.flexWrap('wrap'),
        )}
      >
        {STEPS.map((s, i) => {
          const active = step === s.key
          const done = STEPS.findIndex((x) => x.key === step) > i
          return (
            <li key={s.key} className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
              <button
                type="button"
                onClick={() => setStep(s.key)}
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 3),
                  cm.sp('py', 1.5),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.transition('colors'),
                  active
                    ? cm.cn(cm.textColor('white'), cm.shadow('md'), cm.shadowColor('primary', 30))
                    : done
                      ? cm.cn(cm.bgColor('success', 10), cm.textColor('success'))
                      : cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.textColor('on-surface-variant'),
                        ),
                )}
                style={
                  active
                    ? {
                        background:
                          'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                      }
                    : undefined
                }
              >
                <span
                  className={cm.cn(
                    cm.w(5),
                    cm.h(5),
                    cm.cornerRadius('full'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('extrabold'),
                    active
                      ? cm.bgColor('surface', 20)
                      : cm.cn(cm.bgColor('surface'), cm.textColor('primary')),
                  )}
                >
                  {i + 1}
                </span>
                {t(`createEvent.step.${s.key}`, {}, { defaultValue: s.defaultLabel })}
              </button>
              {i < STEPS.length - 1 ? (
                <span
                  className={cm.cn(cm.w(6), cm.h('px'), cm.bgColor('outline-variant'))}
                  aria-hidden="true"
                />
              ) : null}
            </li>
          )
        })}
      </ol>

      {error ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
          )}
          data-mol-id="event-form-error"
        >
          {error}
        </div>
      ) : null}
      {success ? (
        <div
          role="status"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor('success', 10),
            cm.textColor('success'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
          )}
        >
          {success}
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridTemplate([{ fr: 1 }, { px: 360 }]),
          cm.alignItems('start'),
        )}
      >
        {/* Left form */}
        <form className={cm.cn(cm.stack(6))} onSubmit={(e) => handleSubmit(e, 'draft')}>
          {step === 'basics' ? (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('sm'),
                'stack-y',
                cm.spaceBetween(5, 'vertical'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('createEvent.basics.heading', {}, { defaultValue: 'The basics' })}
              </h2>
              <label className={cm.stack(2)}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('createEvent.basics.title', {}, { defaultValue: 'Event title' })}
                </span>
                <input
                  data-mol-id="field-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                  )}
                />
              </label>
              <label className={cm.stack(2)}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.description', {}, { defaultValue: 'Description' })}
                </span>
                <textarea
                  data-mol-id="field-description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.textSize('sm'),
                  )}
                />
              </label>
              <div className={cm.cn(cm.grid({ gap: 'md' }), cm.gridColumns(1))}>
                <label className={cm.stack(2)}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('form.category', {}, { defaultValue: 'Category' })}
                  </span>
                  <select
                    data-mol-id="field-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {t(`createEvent.category.${c.toLowerCase()}`, {}, { defaultValue: c })}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={cm.stack(2)}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('createEvent.basics.tags', {}, { defaultValue: 'Tags (comma separated)' })}
                  </span>
                  <input
                    data-mol-id="field-tags"
                    placeholder={t(
                      'createEvent.basics.tagsPlaceholder',
                      {},
                      { defaultValue: 'Outdoor, All ages, Wheelchair accessible' },
                    )}
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                    )}
                  />
                </label>
              </div>
            </section>
          ) : null}

          {step === 'when' ? (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('sm'),
                'stack-y',
                cm.spaceBetween(5, 'vertical'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('createEvent.when.heading', {}, { defaultValue: 'When & where' })}
              </h2>
              <div
                className={cm.cn(
                  cm.grid({ gap: 'md' }),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                )}
              >
                <label className={cm.stack(2)}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('form.startDate', {}, { defaultValue: 'Start date' })}
                  </span>
                  <input
                    data-mol-id="field-start-date"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                    )}
                  />
                </label>
                <label className={cm.stack(2)}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('createEvent.when.startTime', {}, { defaultValue: 'Start time' })}
                  </span>
                  <input
                    data-mol-id="field-start-time"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                    )}
                  />
                </label>
                <label className={cm.stack(2)}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('createEvent.when.endTime', {}, { defaultValue: 'End time' })}
                  </span>
                  <input
                    data-mol-id="field-end-time"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                    )}
                  />
                </label>
                <label className={cm.cn(cm.stack(2), cm.when({ from: 'md' }).columnSpan(2))}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('createEvent.when.venue', {}, { defaultValue: 'Venue' })}
                  </span>
                  <input
                    data-mol-id="field-venue"
                    required
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  />
                </label>
                <label className={cm.cn(cm.stack(2), cm.when({ from: 'md' }).columnSpan(2))}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('form.address', {}, { defaultValue: 'Address' })}
                  </span>
                  <input
                    data-mol-id="field-venue-address"
                    value={venueAddress}
                    onChange={(e) => setVenueAddress(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  />
                </label>
                <label className={cm.cn(cm.stack(2), cm.when({ from: 'md' }).columnSpan(2))}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('createEvent.when.city', {}, { defaultValue: 'City' })}
                  </span>
                  <input
                    data-mol-id="field-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  />
                </label>
              </div>
            </section>
          ) : null}

          {step === 'tiers' ? (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('sm'),
                'stack-y',
                cm.spaceBetween(5, 'vertical'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('createEvent.tiers.heading', {}, { defaultValue: 'Ticket tiers' })}
              </h2>
              <ul className={cm.cn(cm.stack(3))} data-mol-id="tier-list">
                {tiers.map((tier, i) => (
                  <li
                    key={tier.id}
                    className={cm.cn(cm.sp('p', 4), cm.cornerRadius('xl'), cm.borderWidth())}
                    style={{
                      borderStyle: 'dashed',
                      borderColor: 'var(--color-border-secondary)',
                      background: 'var(--color-background)',
                    }}
                    data-mol-id="tier-row"
                  >
                    <div
                      className={cm.cn(
                        cm.grid({ gap: 'sm' }),
                        // Two columns at every width: the create form lives in a
                        // ~400px column next to the 360px summary rail, so a
                        // 5-across row would leave the price input single digits
                        // wide. Name/description span both columns; price and
                        // quantity sit side by side; delete spans below, right.
                        cm.gridColumns(2),
                      )}
                    >
                      <input
                        data-mol-id={`tier-${i}-name`}
                        placeholder={t(
                          'createEvent.tiers.namePlaceholder',
                          {},
                          { defaultValue: 'Tier name' },
                        )}
                        className={cm.cn(
                          // min-w-0 + w-full: an <input>'s intrinsic min-content
                          // width would otherwise floor its track and squeeze the
                          // price/qty cells. Grid tracks are minmax(auto, 1fr) —
                          // they need shrinkable items.
                          cm.minW(0),
                          cm.w('full'),
                          cm.columnSpan(2),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.cornerRadius('lg'),
                          cm.bgColor('surface'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                        )}
                        value={tier.name}
                        onChange={(e) => patchTier(tier.id, { name: e.target.value })}
                        aria-label={t(
                          'createEvent.tiers.nameAria',
                          { n: i + 1 },
                          { defaultValue: 'Tier {{n}} name' },
                        )}
                      />
                      <input
                        data-mol-id={`tier-${i}-description`}
                        placeholder={t(
                          'createEvent.tiers.descriptionPlaceholder',
                          {},
                          { defaultValue: 'Optional description' },
                        )}
                        className={cm.cn(
                          cm.minW(0),
                          cm.w('full'),
                          cm.columnSpan(2),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.cornerRadius('lg'),
                          cm.bgColor('surface'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.textSize('sm'),
                        )}
                        value={tier.description}
                        onChange={(e) => patchTier(tier.id, { description: e.target.value })}
                        aria-label={t(
                          'createEvent.tiers.descriptionAria',
                          { n: i + 1 },
                          { defaultValue: 'Tier {{n}} description' },
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'xs' }),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.cornerRadius('lg'),
                          cm.bgColor('surface'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          $
                        </span>
                        <input
                          data-mol-id={`tier-${i}-price`}
                          inputMode="decimal"
                          className={cm.cn(
                            cm.w(0),
                            cm.minW(0),
                            cm.flexFactor(1),
                            cm.bgColor('transparent'),
                            cm.textSize('sm'),
                            cm.fontFamily('mono'),
                            cm.tabularNumbers,
                            cm.when({ on: 'focus' }).outline('none'),
                          )}
                          value={tier.price}
                          onChange={(e) => patchTier(tier.id, { price: e.target.value })}
                          aria-label={t(
                            'createEvent.tiers.priceAria',
                            { n: i + 1 },
                            { defaultValue: 'Tier {{n}} price' },
                          )}
                        />
                      </div>
                      <input
                        data-mol-id={`tier-${i}-total`}
                        inputMode="numeric"
                        placeholder={t(
                          'createEvent.tiers.qtyPlaceholder',
                          {},
                          { defaultValue: 'Qty' },
                        )}
                        className={cm.cn(
                          cm.minW(0),
                          cm.w('full'),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.cornerRadius('lg'),
                          cm.bgColor('surface'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.textSize('sm'),
                          cm.fontFamily('mono'),
                          cm.tabularNumbers,
                        )}
                        value={tier.total}
                        onChange={(e) => patchTier(tier.id, { total: e.target.value })}
                        aria-label={t(
                          'createEvent.tiers.quantityAria',
                          { n: i + 1 },
                          { defaultValue: 'Tier {{n}} quantity' },
                        )}
                      />
                      <button
                        type="button"
                        aria-label={t(
                          'createEvent.tiers.removeAria',
                          { n: i + 1 },
                          { defaultValue: 'Remove tier {{n}}' },
                        )}
                        onClick={() => removeTier(tier.id)}
                        className={cm.cn(
                          cm.columnSpan(2),
                          cm.justifySelf('end'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('error'),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}
                          aria-hidden="true"
                        >
                          delete
                        </span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={addTier}
                data-mol-id="tier-add"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderStyle('dashed'),
                  cm.borderColor('primary'),
                  cm.textColor('primary'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.alignSelf('start'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  add
                </span>
                {t('createEvent.tiers.add', {}, { defaultValue: 'Add another tier' })}
              </button>
            </section>
          ) : null}

          {step === 'review' ? (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('sm'),
                'stack-y',
                cm.spaceBetween(5, 'vertical'),
              )}
              data-mol-id="event-review"
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('createEvent.review.heading', {}, { defaultValue: 'Almost there — review' })}
              </h2>
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(2),
                  cm.gap(4),
                  cm.textSize('sm'),
                )}
              >
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('createEvent.review.title', {}, { defaultValue: 'Title' })}
                  </dt>
                  <dd className={cm.cn(cm.fontWeight('bold'), cm.sp('mt', 1))}>{title || '—'}</dd>
                </div>
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('createEvent.review.when', {}, { defaultValue: 'When' })}
                  </dt>
                  <dd className={cm.cn(cm.fontWeight('bold'), cm.sp('mt', 1))}>
                    {startDate || '—'} {startTime ? `· ${startTime}` : ''}
                  </dd>
                </div>
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('createEvent.review.venue', {}, { defaultValue: 'Venue' })}
                  </dt>
                  <dd className={cm.cn(cm.fontWeight('bold'), cm.sp('mt', 1))}>
                    {venue || '—'}
                    {city ? ` · ${city}` : ''}
                  </dd>
                </div>
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('createEvent.review.tiers', {}, { defaultValue: 'Tiers' })}
                  </dt>
                  <dd className={cm.cn(cm.fontWeight('bold'), cm.sp('mt', 1))}>
                    {t(
                      'createEvent.review.tiersConfigured',
                      { count: tiers.filter((tier) => tier.name.trim()).length },
                      { defaultValue: '{{count}} configured' },
                    )}
                  </dd>
                </div>
              </div>
              <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                {t(
                  'createEvent.review.legal',
                  {},
                  {
                    defaultValue:
                      'By publishing, you agree to the organizer terms. Refunds up to 24h before doors are automatic.',
                  },
                )}
              </p>
            </section>
          ) : null}

          {/* Step nav */}
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.flexWrap('wrap'),
              cm.gap(3),
            )}
          >
            <button
              type="button"
              onClick={() => {
                const idx = STEPS.findIndex((s) => s.key === step)
                if (idx > 0) setStep(STEPS[idx - 1].key)
              }}
              disabled={step === STEPS[0].key}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.when({ on: 'disabled' }).opacity(40),
              )}
            >
              {t('createEvent.previous', {}, { defaultValue: 'Previous' })}
            </button>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
              <button
                type="button"
                disabled={busy}
                onClick={(e) => handleSubmit(e, 'draft')}
                data-mol-id="event-save-draft"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {busy
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('common.saveDraft', {}, { defaultValue: 'Save draft' })}
              </button>
              {step === 'review' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={(e) => handleSubmit(e, 'published')}
                  data-mol-id="event-publish"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.textColor('white'),
                    cm.textSize('sm'),
                    cm.fontWeight('extrabold'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 30),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                  }}
                >
                  {busy
                    ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                    : mode === 'edit'
                      ? t('createEvent.saveChanges', {}, { defaultValue: 'Save & publish' })
                      : t('createEvent.publish', {}, { defaultValue: 'Publish event' })}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const idx = STEPS.findIndex((s) => s.key === step)
                    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1].key)
                  }}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.textColor('white'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 30),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                  }}
                >
                  {t('createEvent.next', {}, { defaultValue: 'Next' })}
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Right rail */}
        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).position('sticky'),
            cm.when({ from: 'lg' }).offset('top', 6),
            'stack-y',
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('sm'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.sp('mb', 2),
              )}
            >
              {t('createEvent.preview.eyebrow', {}, { defaultValue: 'Live preview' })}
            </p>
            <div
              className={cm.cn(
                cm.aspectRatio([16, 9]),
                cm.cornerRadius('xl'),
                cm.position('relative'),
                cm.overflow('hidden'),
              )}
              style={{
                background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
              }}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 3),
                  cm.offset('left', 3),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('xl'),
                  cm.textColor('white'),
                  cm.textAlign('center'),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-accent), var(--color-accent-dark))',
                }}
              >
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.lineHeight('none'),
                    cm.opacity(90),
                  )}
                >
                  {startDate
                    ? new Date(startDate)
                        .toLocaleDateString(undefined, { month: 'short' })
                        .toUpperCase()
                    : t('createEvent.preview.tbd', {}, { defaultValue: 'TBD' })}
                </span>
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize('xl'),
                    cm.fontWeight('extrabold'),
                    cm.lineHeight('none'),
                    cm.sp('mt', 0.5),
                  )}
                >
                  {startDate ? new Date(startDate).getDate() : '—'}
                </span>
              </span>
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('bottom', 3),
                  cm.offset('left', 3),
                  cm.offset('right', 3),
                  cm.textColor('white'),
                  cm.fontWeight('extrabold'),
                  cm.textSize('lg'),
                  cm.lineHeight('snug'),
                )}
              >
                {title ||
                  t(
                    'createEvent.preview.titlePlaceholder',
                    {},
                    { defaultValue: 'Your event title' },
                  )}
              </span>
            </div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 3),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'createEvent.preview.body',
                {},
                { defaultValue: 'This is how your event card looks on Discover.' },
              )}
            </p>
          </article>

          {mode === 'edit' && eventId ? (
            <article
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('error', undefined, 30),
                cm.bgColor('error', 5),
                'stack-y',
                cm.spaceBetween(3, 'vertical'),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('error'),
                )}
              >
                {t('nav.dangerZone', {}, { defaultValue: 'Danger zone' })}
              </p>
              <h3
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('createEvent.danger.heading', {}, { defaultValue: 'Cancel or delete' })}
              </h3>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'createEvent.danger.body',
                  {},
                  {
                    defaultValue:
                      'Cancelling refunds every attendee. Deleting hides the event but keeps records for audit.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                <ConfirmButton
                  disabled={busy}
                  variant="outline"
                  color="error"
                  label={t('createEvent.danger.cancel', {}, { defaultValue: 'Cancel event' })}
                  confirmLabel={t(
                    'createEvent.danger.confirmCancel',
                    {},
                    { defaultValue: 'Tap again to cancel' },
                  )}
                  pendingLabel={t(
                    'createEvent.danger.confirmCancel',
                    {},
                    { defaultValue: 'Tap again to cancel' },
                  )}
                  disarmSeconds={5}
                  onConfirm={cancelEvent}
                  data-mol-id="event-cancel"
                />
                <ConfirmButton
                  disabled={busy}
                  color="error"
                  label={t('createEvent.danger.delete', {}, { defaultValue: 'Delete event' })}
                  confirmLabel={t(
                    'createEvent.danger.confirmDelete',
                    {},
                    { defaultValue: 'Tap again to delete' },
                  )}
                  pendingLabel={t(
                    'createEvent.danger.confirmDelete',
                    {},
                    { defaultValue: 'Tap again to delete' },
                  )}
                  disarmSeconds={5}
                  onConfirm={deleteEvent}
                  data-mol-id="event-delete"
                />
              </div>
            </article>
          ) : null}
        </aside>
      </div>
    </div>
  )
}

export default CreateEvent
