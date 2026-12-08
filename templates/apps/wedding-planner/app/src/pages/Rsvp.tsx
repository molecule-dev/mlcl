import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'

interface WeddingInfo {
  partner_a_name: string
  partner_b_name: string
  wedding_date: string
  venue: string | null
  plus_ones_allowed: boolean
  meals: Array<{ name: string; description: string | null }>
}

interface LookupResult {
  guest_id: string
  name: string
  rsvp_status: 'pending' | 'yes' | 'no' | 'maybe'
  meal_choice: string | null
  plus_ones: number
  plus_ones_allowed: boolean
}

type RsvpChoice = 'yes' | 'no' | 'maybe'

const CHOICE_STYLES: Record<RsvpChoice, { bg: string; fg: string; icon: string }> = {
  yes: { bg: 'var(--color-rsvp-yes-bg)', fg: 'var(--color-rsvp-yes)', icon: 'celebration' },
  no: { bg: 'var(--color-rsvp-no-bg)', fg: 'var(--color-rsvp-no)', icon: 'heart_broken' },
  maybe: { bg: 'var(--color-rsvp-maybe-bg)', fg: 'var(--color-rsvp-maybe)', icon: 'help' },
}

/** Formats a date-only `YYYY-MM-DD` (the API normalizes the DATE column to
 *  a calendar string). Rendered with `timeZone: 'UTC'` so every visitor sees
 *  the same calendar day regardless of their UTC offset. */
function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export function Rsvp() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { code = '' } = useParams()

  const [info, setInfo] = useState<WeddingInfo | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [lookup, setLookup] = useState<LookupResult | null>(null)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [choice, setChoice] = useState<RsvpChoice | ''>('')
  const [meal, setMeal] = useState('')
  const [plusOnes, setPlusOnes] = useState(0)
  const [confirmed, setConfirmed] = useState<'yes' | 'no' | 'maybe' | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await http.get(`/api/public/rsvp/${encodeURIComponent(code)}`)
        if (!cancelled) setInfo(res.data as WeddingInfo)
      } catch (e) {
        if (!cancelled) setLoadError((e as Error).message ?? 'RSVP code not found')
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http, code])

  async function findGuest(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setLookupError(null)
    try {
      const res = await http.post(`/api/public/rsvp/${encodeURIComponent(code)}/lookup`, {
        name: name.trim(),
      })
      const found = res.data as LookupResult
      setLookup(found)
      if (found.rsvp_status !== 'pending') setChoice(found.rsvp_status as RsvpChoice)
      setMeal(found.meal_choice ?? '')
      setPlusOnes(found.plus_ones ?? 0)
    } catch (e) {
      setLookup(null)
      setLookupError((e as Error).message ?? 'We could not find that name')
    } finally {
      setBusy(false)
    }
  }

  async function respond(e: React.FormEvent) {
    e.preventDefault()
    if (!lookup || !choice) return
    setBusy(true)
    setLookupError(null)
    try {
      await http.post(`/api/public/rsvp/${encodeURIComponent(code)}/respond`, {
        guest_id: lookup.guest_id,
        rsvp_status: choice,
        meal_choice: choice === 'no' ? null : meal || null,
        plus_ones: choice === 'yes' ? Number(plusOnes) || 0 : 0,
      })
      // The conversion moment of the whole app — the guest's answer lands.
      void track({
        name: 'rsvp.received',
        properties: { code, guest_id: lookup.guest_id, status: choice },
      })
      setConfirmed(choice)
    } catch (e) {
      setLookupError((e as Error).message ?? 'Could not record your response')
    } finally {
      setBusy(false)
    }
  }

  const inputCls = cm.cn(
    cm.w('full'),
    cm.cornerRadius('xl'),
    cm.borderWidth(),
    cm.borderColor('outline-variant', undefined, 60),
    cm.bgColor('input-background'),
    cm.sp('px', 3),
    cm.sp('py', 2.5),
    cm.when({ on: 'focus' }).outline('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 40),
  )

  if (loadError) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.bgColor('background'),
          cm.textColor('on-surface'),
          cm.antialiased,
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.sp('px', 6),
        )}
        data-mol-id="page-rsvp-not-found"
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.sp('mb', 4))}
          style={{ color: 'var(--color-accent)' }}
          aria-hidden="true"
        >
          search_off
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 2),
          )}
        >
          {t('rsvp.notFoundTitle', {}, { defaultValue: 'We couldn’t find that code' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.maxW('md'),
            cm.textAlign('center'),
            cm.sp('mb', 6),
          )}
        >
          {t(
            'rsvp.notFoundBody',
            {},
            {
              defaultValue:
                'Double-check the code on your invitation — it looks like WEDD1NG202 — or ask the couple to resend it.',
            },
          )}
        </p>
        <Link
          to="/"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2.5),
            cm.cornerRadius('xl'),
            cm.fontWeight('bold'),
            cm.textColor('white'),
          )}
          style={{ background: 'var(--color-primary)' }}
        >
          {t('rsvp.backHome', {}, { defaultValue: 'Back home' })}
        </Link>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
      data-mol-id="page-rsvp"
    >
      {/* Compact public header */}
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('3xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0))}>
            <BrandWordmark as="span" size="sm" />
          </Link>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.fontWeight('bold'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {code.toUpperCase()}
          </span>
        </div>
      </nav>

      <main className={cm.cn(cm.maxW('2xl'), cm.sp('px', 6), cm.sp('py', 12), cm.sp('mx', 'auto'))}>
        {!info ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('common.loading', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : confirmed ? (
          /* Confirmation state */
          <section
            className={cm.cn(
              cm.sp('p', 10),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('lg'),
              cm.textAlign('center'),
            )}
            data-mol-id="rsvp-confirmed"
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('6xl'), cm.sp('mb', 4))}
              style={{ color: CHOICE_STYLES[confirmed].fg }}
              aria-hidden="true"
            >
              {CHOICE_STYLES[confirmed].icon}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 3),
              )}
              style={{ fontFamily: 'var(--font-headline)' }}
            >
              {confirmed === 'yes'
                ? t('rsvp.confirmedYes', {}, { defaultValue: 'We can’t wait to see you there!' })
                : confirmed === 'no'
                  ? t(
                      'rsvp.confirmedNo',
                      {},
                      { defaultValue: 'You’ll be missed — thank you for letting us know.' },
                    )
                  : t(
                      'rsvp.confirmedMaybe',
                      {},
                      { defaultValue: 'Thanks — we’ll keep a seat on hold while you decide.' },
                    )}
            </h1>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'rsvp.confirmedBody',
                {
                  a: info.partner_a_name,
                  b: info.partner_b_name,
                  date: formatDate(info.wedding_date),
                },
                { defaultValue: '{{a}} & {{b}} · {{date}}' },
              )}
            </p>
            {confirmed === 'no' ? null : (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 2),
                )}
                data-mol-id="rsvp-confirmed-meal"
              >
                {meal
                  ? t('rsvp.confirmedMeal', { meal }, { defaultValue: 'Meal: {{meal}}' })
                  : t('rsvp.confirmedNoMeal', {}, { defaultValue: 'No meal selected' })}
                {confirmed === 'yes' && plusOnes > 0
                  ? t(
                      'rsvp.confirmedPlusOnes',
                      { count: plusOnes },
                      { defaultValue: ' · +{{count}} guest(s)' },
                    )
                  : ''}
              </p>
            )}
          </section>
        ) : !lookup ? (
          /* Step 1 — find your name */
          <>
            <section
              className={cm.cn(
                cm.sp('p', 10),
                cm.cornerRadius('3xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('lg'),
              )}
              data-mol-id="rsvp-lookup"
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('mb', 3),
                )}
                style={{ color: 'var(--color-accent)' }}
              >
                {t('rsvp.eyebrow', {}, { defaultValue: 'You’re invited' })}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                  cm.sp('mb', 3),
                )}
                style={{ fontFamily: 'var(--font-headline)' }}
              >
                {t(
                  'rsvp.title',
                  { a: info.partner_a_name, b: info.partner_b_name },
                  { defaultValue: '{{a}} & {{b}} are getting married' },
                )}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 8),
                )}
              >
                {formatDate(info.wedding_date)}
                {info.venue ? ` · ${info.venue}` : ''}
              </p>

              <form onSubmit={findGuest} className={cm.cn(cm.stack(3))}>
                <label className={cm.cn(cm.stack(1))}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'rsvp.findName',
                      {},
                      { defaultValue: 'Your name (as written on the invitation)' },
                    )}
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    data-mol-id="rsvp-name-input"
                    className={cm.cn(inputCls, cm.textSize('lg'))}
                  />
                </label>
                {lookupError ? (
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('error'),
                      cm.fontWeight('medium'),
                    )}
                    data-mol-id="rsvp-lookup-error"
                    role="alert"
                  >
                    {lookupError}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={busy || !name.trim()}
                  data-mol-id="rsvp-lookup-submit"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.cornerRadius('xl'),
                    cm.fontWeight('bold'),
                    cm.textColor('white'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  style={{ background: 'var(--color-primary)' }}
                >
                  {busy
                    ? t('rsvp.looking', {}, { defaultValue: 'Looking…' })
                    : t('rsvp.findMe', {}, { defaultValue: 'Find my invitation' })}
                </button>
              </form>
            </section>

            {/* Celebration details & travel notes (per the design's concierge block) */}
            <section
              className={cm.cn(
                cm.sp('p', 8),
                cm.sp('mt', 6),
                cm.cornerRadius('3xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
              )}
              data-mol-id="rsvp-travel-notes"
            >
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.sp('mb', 1),
                )}
              >
                {t('rsvp.travel.title', {}, { defaultValue: 'Celebration Details & Travel Notes' })}
              </h2>
              <h3
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 5),
                )}
              >
                {t('rsvp.travel.subtitle', {}, { defaultValue: 'Everything for your journey' })}
              </h3>
              <ul
                className={cm.cn(
                  cm.display('grid'),
                  cm.gap(4),
                  cm.when({ from: 'sm' }).gridColumns(3),
                )}
              >
                <li
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('xl'),
                      cm.textColor('primary'),
                      cm.sp('mb', 2),
                      cm.display('block'),
                    )}
                    aria-hidden="true"
                  >
                    checkroom
                  </span>
                  <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.sp('mb', 1))}>
                    {t('rsvp.travel.dressTitle', {}, { defaultValue: 'Sartorial guide' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(
                      'rsvp.travel.dressBody',
                      {},
                      {
                        defaultValue:
                          'Dress code and palette notes from the couple come printed on your invitation — flat shoes are wise for garden cobblestones.',
                      },
                    )}
                  </p>
                </li>
                <li
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('xl'),
                      cm.textColor('primary'),
                      cm.sp('mb', 2),
                      cm.display('block'),
                    )}
                    aria-hidden="true"
                  >
                    hotel
                  </span>
                  <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.sp('mb', 1))}>
                    {t('rsvp.travel.lodgingTitle', {}, { defaultValue: 'Preferred lodging' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(
                      'rsvp.travel.lodgingBody',
                      {},
                      {
                        defaultValue:
                          'Room blocks and shuttle departures, when the couple has arranged them, are included on your invitation insert.',
                      },
                    )}
                  </p>
                </li>
                <li
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('xl'),
                      cm.textColor('primary'),
                      cm.sp('mb', 2),
                      cm.display('block'),
                    )}
                    aria-hidden="true"
                  >
                    support_agent
                  </span>
                  <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.sp('mb', 1))}>
                    {t('rsvp.travel.conciergeTitle', {}, { defaultValue: 'Live assistance' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(
                      'rsvp.travel.conciergeBody',
                      {},
                      {
                        defaultValue:
                          'Need to change the names in your party or arrange accessible transit? Reply to your invitation email and the couple’s planner will help.',
                      },
                    )}
                  </p>
                </li>
              </ul>
            </section>
          </>
        ) : (
          /* Step 2 — respond */
          <section
            className={cm.cn(
              cm.sp('p', 10),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('lg'),
            )}
            data-mol-id="rsvp-respond"
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 2),
              )}
              style={{ color: 'var(--color-accent)' }}
            >
              {t('rsvp.respondEyebrow', {}, { defaultValue: 'RSVP' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 1),
              )}
            >
              {t('rsvp.greeting', { name: lookup.name }, { defaultValue: 'Hello, {{name}}!' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 6),
              )}
            >
              {t(
                'rsvp.respondBody',
                { a: info.partner_a_name, b: info.partner_b_name },
                { defaultValue: 'Will you be joining {{a}} & {{b}}?' },
              )}
            </p>

            <form onSubmit={respond} className={cm.cn(cm.stack(5))}>
              <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
                {t('rsvp.attendanceHeading', {}, { defaultValue: 'Attendance Confirmation' })}
              </h2>
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gap(3),
                  cm.when({ from: 'sm' }).gridColumns(3),
                )}
                role="radiogroup"
                aria-label={t('rsvp.choiceAria', {}, { defaultValue: 'Your response' })}
              >
                {(['yes', 'maybe', 'no'] as const).map((option) => {
                  const selected = choice === option
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setChoice(option)}
                      data-mol-id={`rsvp-choice-${option}`}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 4),
                        cm.cornerRadius('2xl'),
                        cm.fontWeight('bold'),
                        cm.borderWidth(2),
                        cm.transition('all'),
                        selected
                          ? cm.cn(cm.borderColor('current'), cm.shadow('md'))
                          : cm.borderColor('outline-variant', undefined, 40),
                      )}
                      style={{
                        background: selected ? CHOICE_STYLES[option].bg : 'transparent',
                        color: selected ? CHOICE_STYLES[option].fg : undefined,
                      }}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('2xl'),
                          cm.sp('mb', 1),
                          cm.display('block'),
                        )}
                        aria-hidden="true"
                      >
                        {CHOICE_STYLES[option].icon}
                      </span>
                      {t(
                        `rsvp.choice.${option}`,
                        {},
                        {
                          defaultValue:
                            option === 'yes'
                              ? 'Joyfully accept'
                              : option === 'no'
                                ? 'Regretfully decline'
                                : 'Not sure yet',
                        },
                      )}
                    </button>
                  )
                })}
              </div>

              {choice === 'yes' || choice === 'maybe' ? (
                <>
                  {info.meals.length > 0 ? (
                    <div className={cm.cn(cm.stack(1))}>
                      <h3 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
                        {t(
                          'rsvp.mealsHeading',
                          {},
                          { defaultValue: 'Dinner & Culinary Selections' },
                        )}
                      </h3>
                      <label className={cm.cn(cm.stack(1))}>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t('rsvp.mealChoice', {}, { defaultValue: 'Meal choice' })}
                        </span>
                        <select
                          value={meal}
                          onChange={(e) => setMeal(e.target.value)}
                          data-mol-id="rsvp-meal-select"
                          className={inputCls}
                        >
                          <option value="">
                            {t('rsvp.mealNone', {}, { defaultValue: 'No preference' })}
                          </option>
                          {info.meals.map((m) => (
                            <option key={m.name} value={m.name}>
                              {m.name}
                              {m.description ? ` — ${m.description}` : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  ) : null}

                  {lookup.plus_ones_allowed ? (
                    <label className={cm.cn(cm.stack(1))}>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t('rsvp.plusOnes', {}, { defaultValue: 'Guests you’re bringing' })}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, 10 - lookup.plus_ones)}
                        value={plusOnes}
                        onChange={(e) => setPlusOnes(Number(e.target.value))}
                        data-mol-id="rsvp-plus-ones"
                        className={cm.cn(inputCls, cm.maxW({ rem: 8 }))}
                      />
                    </label>
                  ) : null}
                </>
              ) : null}

              {lookupError ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('error'),
                    cm.fontWeight('medium'),
                  )}
                  data-mol-id="rsvp-respond-error"
                  role="alert"
                >
                  {lookupError}
                </p>
              ) : null}

              <div className={cm.flex({ align: 'center', gap: 'md' })}>
                <button
                  type="submit"
                  disabled={busy || !choice}
                  data-mol-id="rsvp-respond-submit"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.cornerRadius('xl'),
                    cm.fontWeight('bold'),
                    cm.textColor('white'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  style={{ background: 'var(--color-primary)' }}
                >
                  {busy
                    ? t('rsvp.sending', {}, { defaultValue: 'Sending…' })
                    : t('rsvp.submit', {}, { defaultValue: 'Send my response' })}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLookup(null)
                    setChoice('')
                    setLookupError(null)
                  }}
                  data-mol-id="rsvp-back"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                >
                  {t('common.back', {}, { defaultValue: 'Back' })}
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  )
}

export default Rsvp
