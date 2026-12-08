import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ReviewCard } from '../components/ReviewCard.js'

type ReviewRow = {
  id: string
  reviewer_id?: string
  reviewer_name?: string
  rating: number
  body?: string
  created_at?: string
}

type AvailabilityRow = {
  id: string
  day_of_week: number
  start_time: string
  end_time: string
  recurring?: boolean
}

type TutorDetail = {
  id: string
  name?: string
  display_name?: string
  headline?: string
  bio?: string
  subjects?: string[]
  rate_per_hour_cents?: number
  hourly_rate?: number | string
  rating_average?: number | string
  rating_count?: number
  session_count?: number
  response_minutes?: number
  repeat_student_pct?: number
  verified?: boolean
  reviews?: ReviewRow[]
}

const DAY_LABELS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function tutorRate(t: TutorDetail): number {
  if (typeof t.hourly_rate === 'number') return t.hourly_rate
  if (typeof t.hourly_rate === 'string') {
    const n = Number(t.hourly_rate)
    if (!Number.isNaN(n)) return n
  }
  if (typeof t.rate_per_hour_cents === 'number') return Math.round(t.rate_per_hour_cents / 100)
  return 0
}

function tutorRating(t: TutorDetail): number {
  if (typeof t.rating_average === 'number') return t.rating_average
  if (typeof t.rating_average === 'string') {
    const n = Number(t.rating_average)
    if (!Number.isNaN(n)) return n
  }
  return 0
}

function relativeTime(iso: string | undefined): string {
  if (!iso) return ''
  const ts = new Date(iso).getTime()
  if (Number.isNaN(ts)) return ''
  const diff = Date.now() - ts
  const days = Math.floor(diff / 86_400_000)
  if (days < 1) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 14) return `${days} days ago`
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`
  if (days < 365) return `${Math.floor(days / 30)} months ago`
  return `${Math.floor(days / 365)} years ago`
}

const FALLBACK_TUTOR: TutorDetail = {
  id: 'demo-rivera',
  display_name: 'Dr. Maya Rivera',
  headline: 'PhD in physics from MIT. I help students see the structure beneath the formulas.',
  bio: "Hi, I'm Maya. I’ve taught physics and calculus for nine years — to high schoolers, undergrads, and the occasional career switcher. Sessions are paced to your goals: AP/IB exam crunch, conceptual remediation, or research-style problem solving. I’ll send you a small worked-example pack after each session so the ideas stick.",
  subjects: ['Physics', 'Calculus', 'AP Physics C', 'IB Physics HL', 'Linear algebra'],
  rate_per_hour_cents: 9500,
  rating_average: 4.95,
  rating_count: 312,
  session_count: 1284,
  response_minutes: 12,
  repeat_student_pct: 78,
  verified: true,
}

const FALLBACK_REVIEWS: ReviewRow[] = [
  {
    id: 'r-1',
    reviewer_name: 'Priya Patel',
    rating: 5,
    body: 'Patient and clear. Made calc concepts feel intuitive.',
  },
]

export function TutorProfile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [tutor, setTutor] = useState<TutorDetail | null>(null)
  const [availability, setAvailability] = useState<AvailabilityRow[]>([])
  const [errored, setErrored] = useState(false)

  useEffect(() => {
    if (!id) {
      setTutor(FALLBACK_TUTOR)
      return
    }
    let active = true
    Promise.all([
      http.get<TutorDetail>(`/api/tutors/${id}`),
      http.get<AvailabilityRow[]>(`/api/tutors/${id}/availability`),
    ])
      .then(([tutorRes, availRes]) => {
        if (!active) return
        const data = (tutorRes as { data?: TutorDetail | null }).data
        const slots = (availRes as { data?: AvailabilityRow[] | null }).data
        setTutor(data && Object.keys(data).length > 0 ? data : FALLBACK_TUTOR)
        setAvailability(Array.isArray(slots) ? slots : [])
        // Funnel event: a tutor profile rendered with real catalog data.
        if (data?.id) void track({ name: 'tutor.viewed', properties: { tutorId: data.id } })
      })
      .catch(() => {
        if (!active) return
        setErrored(true)
        setTutor(FALLBACK_TUTOR)
      })
    return () => {
      active = false
    }
  }, [http, id])

  const availabilityByDay = useMemo<Array<{ day: string; slots: string[] }>>(() => {
    const out: Array<{ day: string; slots: string[] }> = []
    for (let dow = 1; dow <= 7; dow++) {
      const realDow = dow === 7 ? 0 : dow
      const slots: string[] = []
      for (const slot of availability) {
        if (slot.day_of_week === realDow) {
          const [sh] = slot.start_time.split(':').map(Number) as [number]
          const [eh] = slot.end_time.split(':').map(Number) as [number]
          for (let h = sh; h < eh; h++) {
            slots.push(`${String(h).padStart(2, '0')}:00`)
          }
        }
      }
      out.push({ day: DAY_LABELS_SHORT[realDow] ?? '', slots })
    }
    return out
  }, [availability])

  const reviewsToRender = useMemo<ReviewRow[]>(() => {
    if (tutor?.reviews && tutor.reviews.length > 0) return tutor.reviews
    if (tutor && tutor.id !== FALLBACK_TUTOR.id) return []
    return FALLBACK_REVIEWS
  }, [tutor])

  if (!tutor) {
    return (
      <div className={cm.cn(cm.sp('p', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('tutorProfile.loading', {}, { defaultValue: 'Loading tutor profile…' })}
      </div>
    )
  }

  const displayName = tutor.display_name ?? tutor.name ?? 'Tutor'
  const ratePerHour = tutorRate(tutor)
  const ratingValue = tutorRating(tutor)

  return (
    <div className={cm.cn(cm.sp('px', 6), cm.sp('py', 8), cm.stack(8))}>
      {errored && (
        <div
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.alignSelf('start'),
            cm.bgColor('warning-light'),
            cm.textColor('warning'),
          )}
        >
          {t('tutorProfile.fallback', {}, { defaultValue: 'Showing curated demo profile' })}
        </div>
      )}

      <header
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('on-primary'),
          cm.shadow('xl'),
          cm.sp('p', 10),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--mol-color-primary-dark) 0%, var(--mol-color-primary) 60%, #7c3aed 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('top', -24),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ gap: 'lg' }),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).alignItems('end'),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.cornerRadius('full'),
              cm.overflow('hidden'),
              cm.ring(4),
              cm.ringColor('white', 40),
              cm.shadow('xl'),
              cm.flexShrink(0),
            )}
            style={{ width: 144, height: 144 }}
          >
            <img
              src={`https://i.pravatar.cc/288?u=${encodeURIComponent(tutor.id)}`}
              alt={displayName}
              className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
            />
          </div>
          <div className={cm.cn(cm.flex1, cm.stack(2))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.opacity(85),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('tutorProfile.eyebrow', {}, { defaultValue: 'Tutor profile' })}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
              <h1
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.fontFamily('display'),
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.letterSpacing('tight'),
                )}
              >
                {displayName}
              </h1>
              {tutor.verified && (
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.backdropBlur('md'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    verified
                  </span>
                  {t('tutorProfile.verifiedBadge', {}, { defaultValue: 'Verified' })}
                </span>
              )}
            </div>
            <p className={cm.cn(cm.textSize('lg'), cm.opacity(90), cm.maxW('2xl'))}>
              {tutor.headline ??
                t('tutorProfile.fallbackHeadline', {}, { defaultValue: 'Experienced tutor.' })}
            </p>
            <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'lg' }), cm.sp('mt', 3))}>
              <Stat
                label={t('form.rating', {}, { defaultValue: 'Rating' })}
                value={`${ratingValue.toFixed(2)}★`}
              />
              <Stat
                label={t('tutorProfile.stat.sessions', {}, { defaultValue: 'Sessions' })}
                value={(tutor.session_count ?? 0).toLocaleString()}
              />
              <Stat
                label={t('tutorProfile.stat.response', {}, { defaultValue: 'Avg response' })}
                value={t(
                  'tutorProfile.stat.responseValue',
                  { mins: tutor.response_minutes ?? 30 },
                  { defaultValue: '{{mins}} min' },
                )}
              />
              <Stat
                label={t('tutorProfile.stat.repeats', {}, { defaultValue: 'Repeat students' })}
                value={t(
                  'tutorProfile.stat.repeatsValue',
                  { pct: tutor.repeat_student_pct ?? 65 },
                  { defaultValue: '{{pct}}%' },
                )}
              />
            </div>
          </div>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'end', gap: 'sm' }),
              cm.sp('p', 5),
              cm.cornerRadius('2xl'),
              cm.backdropBlur('md'),
              cm.flexShrink(0),
            )}
            style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.opacity(85),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('form.rate', {}, { defaultValue: 'Rate' })}
            </p>
            <p
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.fontFamily('display'),
                cm.textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.tabularNumbers,
              )}
            >
              ${ratePerHour}
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.opacity(80))}>
                {t('tutorProfile.perHour', {}, { defaultValue: ' / hr' })}
              </span>
            </p>
            <Link
              to={`/book/${tutor.id}`}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('full'),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.bgColor('surface'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.03 }),
                cm.transition('transform'),
              )}
              style={{ color: 'var(--mol-color-primary-dark)' }}
            >
              {t('tutorProfile.bookCta', {}, { defaultValue: 'Book a session' })}
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                arrow_forward
              </span>
            </Link>
            <Link
              to={`/messages?with=${tutor.id}`}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('full'),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.backdropBlur('md'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 40),
                cm.when({ on: 'hover' }).bgColor('surface', 15),
                cm.transition('colors'),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                chat
              </span>
              {t('tutorProfile.messageCta', {}, { defaultValue: 'Message tutor' })}
            </Link>
          </div>
        </div>
      </header>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }))}>
        <div
          className={cm.cn(
            cm.stack(8),
            cm.columnSpan(1),
            cm.when({ from: 'sm' }).columnSpan(2),
            cm.when({ from: 'lg' }).columnSpan(6),
            cm.when({ from: 'xl' }).columnSpan(8),
          )}
        >
          <section className={cm.stack(3)}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('2xl'),
                cm.fontFamily('display'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.lineHeight({ ratio: 1.7 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {tutor.bio ?? FALLBACK_TUTOR.bio}
            </p>
          </section>

          <section className={cm.stack(3)}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('2xl'),
                cm.fontFamily('display'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('tutorProfile.subjects', {}, { defaultValue: 'Subjects' })}
            </h2>
            <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'xs' }))}>
              {(tutor.subjects ?? []).map((s) => (
                <span
                  key={s}
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.cornerRadius('full'),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                  )}
                  style={{
                    backgroundColor: 'var(--chalk-booked-light)',
                    color: 'var(--mol-color-primary-dark)',
                  }}
                >
                  {s}
                </span>
              ))}
            </div>
          </section>

          <section className={cm.stack(3)}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('2xl'),
                cm.fontFamily('display'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('tutorProfile.reviews', {}, { defaultValue: 'Recent reviews' })}
            </h2>
            <div className={cm.stack(3)}>
              {reviewsToRender.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('p', 6),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.textColor('on-surface-variant'),
                    cm.textAlign('center'),
                  )}
                >
                  {t(
                    'tutorProfile.reviews.empty',
                    {},
                    { defaultValue: 'No reviews yet — be the first.' },
                  )}
                </p>
              ) : (
                reviewsToRender.map((rv) => (
                  <ReviewCard
                    key={rv.id}
                    id={rv.id}
                    reviewerName={rv.reviewer_name ?? 'Student'}
                    rating={Number(rv.rating) || 0}
                    body={rv.body ?? ''}
                    postedAgo={relativeTime(rv.created_at)}
                    subject=""
                  />
                ))
              )}
            </div>
          </section>
        </div>

        <aside
          className={cm.cn(
            cm.columnSpan(1),
            cm.when({ from: 'sm' }).columnSpan(2),
            cm.when({ from: 'lg' }).columnSpan(6),
            cm.when({ from: 'xl' }).columnSpan(4),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
              cm.shadow('sm'),
              cm.position('sticky'),
              cm.offset('top', 24),
            )}
          >
            <header className={cm.stack(1)}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('tutorProfile.availability', {}, { defaultValue: 'Availability this week' })}
              </p>
              <h3
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.fontFamily('display'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'tutorProfile.availabilityHeadline',
                  {},
                  { defaultValue: 'Pick a slot to start' },
                )}
              </h3>
            </header>
            <div className={cm.stack(2)}>
              {availabilityByDay.map((row) => (
                <div
                  key={row.day}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                      cm.w(12),
                    )}
                  >
                    {row.day}
                  </span>
                  <div
                    className={cm.cn(
                      cm.flex({ wrap: 'wrap', gap: 'xs' }),
                      cm.justifyContent('end'),
                      cm.flexFactor(1),
                    )}
                  >
                    {row.slots.length === 0 ? (
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.italic,
                        )}
                      >
                        {t('tutorProfile.noSlots', {}, { defaultValue: 'No slots' })}
                      </span>
                    ) : (
                      row.slots.map((slot) => (
                        <Link
                          key={slot}
                          to={`/book/${tutor.id}?day=${row.day}&time=${encodeURIComponent(slot)}`}
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            // 36px compact tap target (cm.touchTargetCompact floor)
                            cm.cornerRadius('full'),
                            cm.sp('px', 3),
                            cm.sp('py', 2),
                            cm.minH({ px: 36 }),
                            cm.display('inline-flex'),
                            cm.alignItems('center'),
                            cm.transition('colors'),
                          )}
                          style={{
                            backgroundColor: 'var(--chalk-available-light)',
                            color: 'var(--chalk-available)',
                          }}
                        >
                          {slot}
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
            <Link
              to={`/book/${tutor.id}`}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.cornerRadius('xl'),
                cm.sp('py', 3),
                cm.textColor('on-primary'),
                cm.transition('transform'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
              )}
              style={{ backgroundColor: 'var(--mol-color-primary)' }}
            >
              {t('tutorProfile.bookFull', {}, { defaultValue: 'See full schedule' })}
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                arrow_forward
              </span>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div className={cm.stack(1)}>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.opacity(80),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.fontFamily('display'),
          cm.textSize('2xl'),
          cm.letterSpacing('tight'),
          cm.tabularNumbers,
        )}
      >
        {value}
      </p>
    </div>
  )
}
