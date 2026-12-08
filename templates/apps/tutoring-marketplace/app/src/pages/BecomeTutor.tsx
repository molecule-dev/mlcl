import { useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

const PERKS = [
  {
    icon: 'payments',
    title: 'Set your own rate',
    body: `Most ${APP_NAME} tutors earn $40–$120 / hour. We never take a cut from upsells.`,
  },
  {
    icon: 'schedule',
    title: 'Teach when you want',
    body: 'Block off hours that work for you. Learners can only book your open slots.',
  },
  {
    icon: 'workspace_premium',
    title: 'Build a verified rep',
    body: 'Real student reviews, badge tiers, and discoverability you actually own.',
  },
  {
    icon: 'bolt',
    title: 'Fast, reliable payouts',
    body: 'Get paid weekly directly to your bank account with no hidden fees or minimum balances.',
  },
]

/** Tutor testimonials shown beneath the application form. */
const TESTIMONIALS: ReadonlyArray<{ name: string; subjects: string; quote: string }> = [
  {
    name: 'Sarah J.',
    subjects: 'Chemistry & Physics',
    quote:
      'Teaching here gave me the freedom to leave my demanding adjunct position. I now teach exactly the subjects I love — and actually have time for my family.',
  },
  {
    name: 'Miguel A.',
    subjects: 'Spanish & Conversation',
    quote:
      'I filled my calendar in three weeks. The booking flow handles payments and scheduling so I can focus on my students.',
  },
  {
    name: 'Priya K.',
    subjects: 'Python & Algebra',
    quote:
      'The built-in whiteboard and session recap tools make every lesson feel professional. My students keep coming back.',
  },
]

const SUBJECT_OPTIONS = [
  'Math',
  'Science',
  'Languages',
  'Coding',
  'Music',
  'Test prep',
  'Humanities',
  'Business',
] as const

type TutorRow = { id: string }

export function BecomeTutor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { user } = useAuth<UserProfile>()
  const [name, setName] = useState((user?.name as string | undefined) ?? '')
  const [email, setEmail] = useState((user?.email as string | undefined) ?? '')
  const [rate, setRate] = useState(60)
  const [pitch, setPitch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const toggleSubject = (subject: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(subject)) next.delete(subject)
      else next.add(subject)
      return next
    })
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setErrorMessage(null)
    try {
      const subjectsArray = Array.from(selected)
      const response = (await http.post<TutorRow>('/api/tutors', {
        display_name: name.trim() || (user?.email ?? 'New Tutor'),
        headline: pitch.split('\n')[0]?.slice(0, 120) || undefined,
        bio: pitch.trim() || undefined,
        hourly_rate: Math.max(0, Math.round(rate)),
        subject: subjectsArray[0],
        subjects: subjectsArray,
      })) as { data?: TutorRow | null }
      if (response.data?.id) {
        setSubmitted(true)
        void track({
          name: 'tutor.profile_created',
          properties: { tutorId: response.data.id },
        })
        setTimeout(() => navigate(`/tutor/${response.data!.id}`), 1200)
      } else {
        setErrorMessage(
          t('becomeTutor.form.error', {}, { defaultValue: 'Could not submit application.' }),
        )
      }
    } catch (err) {
      setErrorMessage(
        (err as { message?: string }).message ??
          t('becomeTutor.form.error', {}, { defaultValue: 'Could not submit application.' }),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={cm.cn(cm.sp('px', 6), cm.sp('py', 8), cm.stack(8))}>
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
            'linear-gradient(135deg, var(--mol-color-primary-dark) 0%, var(--mol-color-primary) 50%, #0d9488 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
        />
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('2xl'), cm.stack(3))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(85),
            )}
          >
            {t(
              'becomeTutor.eyebrow',
              { appName: APP_NAME },
              { defaultValue: 'Teach on {{appName}}' },
            )}
          </p>
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.fontFamily('display'),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.when({ from: 'lg' }).textSize('6xl'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 0.95 }),
            )}
          >
            {t(
              'becomeTutor.headline',
              {},
              { defaultValue: 'Earn doing what you love. Teach on your schedule.' },
            )}
          </h1>
          <p className={cm.cn(cm.textSize('lg'), cm.opacity(90))}>
            {t(
              'becomeTutor.subhead',
              {},
              {
                defaultValue:
                  'Apply in 5 minutes. Once verified, you’ll show up in search and start booking sessions.',
              },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'md' }),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(4),
            cm.sp('mt', 10),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          {PERKS.map((p) => (
            <div
              key={p.icon}
              className={cm.cn(cm.sp('p', 5), cm.cornerRadius('2xl'), cm.backdropBlur('md'))}
              style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
            >
              <span
                aria-hidden="true"
                className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {p.icon}
              </span>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.sp('mt', 2),
                  cm.fontFamily('display'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(`becomeTutor.perk.${p.icon}.title`, {}, { defaultValue: p.title })}
              </p>
              <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.opacity(85))}>
                {t(`becomeTutor.perk.${p.icon}.body`, {}, { defaultValue: p.body })}
              </p>
            </div>
          ))}
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        className={cm.cn(cm.maxW('2xl'), cm.sp('mx', 'auto'), cm.w('full'), cm.stack(6))}
      >
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(5),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
            cm.shadow('sm'),
          )}
        >
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xl'),
              cm.fontFamily('display'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('becomeTutor.form.title', {}, { defaultValue: 'Tell us about you' })}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'md' }),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            <Field label={t('form.fullName', {}, { defaultValue: 'Full name' })}>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className={cm.cn(
                  cm.w('full'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                )}
              />
            </Field>
            <Field label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className={cm.cn(
                  cm.w('full'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                )}
              />
            </Field>
          </div>

          <FieldGroup
            label={t('becomeTutor.form.subjects', {}, { defaultValue: 'Subjects you teach' })}
          >
            <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'xs' }))}>
              {SUBJECT_OPTIONS.map((s) => {
                const active = selected.has(s)
                const label = t(`becomeTutor.subject.${s}`, {}, { defaultValue: s })
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSubject(s)}
                    aria-label={label}
                    aria-pressed={active}
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.cornerRadius('full'),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.transition('colors'),
                      active
                        ? cm.textColor('on-primary')
                        : cm.cn(
                            cm.bgColor('surface-container-low'),
                            cm.textColor('on-surface'),
                            cm.when({ on: 'hover' }).bgColor('surface-container'),
                          ),
                    )}
                    style={active ? { backgroundColor: 'var(--mol-color-primary)' } : undefined}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </FieldGroup>

          <Field
            label={t(
              'becomeTutor.form.rate',
              { rate },
              { defaultValue: 'Hourly rate ($/hr): {{rate}}' },
            )}
          >
            <input
              type="range"
              min={20}
              max={200}
              step={5}
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className={cm.cn(cm.accentColor('primary'), cm.w('full'))}
            />
          </Field>

          <Field label={t('becomeTutor.form.pitch', {}, { defaultValue: 'Your pitch (optional)' })}>
            <textarea
              rows={4}
              value={pitch}
              onChange={(e) => setPitch(e.target.value)}
              placeholder={t(
                'becomeTutor.form.pitchPlaceholder',
                {},
                {
                  defaultValue:
                    'A few sentences students would see on your profile. Keep it specific and warm.',
                },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
              )}
            />
          </Field>

          <button
            type="submit"
            disabled={submitting}
            data-testid="become-tutor-submit"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.cornerRadius('full'),
              cm.sp('py', 4),
              cm.textColor('on-primary'),
              cm.transition('transform'),
              cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
            style={{ backgroundColor: 'var(--mol-color-primary)' }}
          >
            {submitting
              ? t('common.submittingEllipsis', {}, { defaultValue: 'Submitting…' })
              : t('becomeTutor.form.submit', {}, { defaultValue: 'Submit application' })}
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
              arrow_forward
            </span>
          </button>
          {errorMessage && (
            <p
              role="alert"
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.textAlign('center'),
                cm.bgColor('warning-light'),
                cm.textColor('warning'),
                cm.borderWidth(),
                cm.borderColor('amber-200'),
              )}
            >
              {errorMessage}
            </p>
          )}
          {submitted && (
            <p
              role="status"
              data-testid="become-tutor-submitted"
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.textAlign('center'),
              )}
              style={{
                backgroundColor: 'var(--chalk-available-light)',
                color: 'var(--chalk-available)',
              }}
            >
              {t(
                'becomeTutor.form.submitted',
                {},
                { defaultValue: 'Application submitted. Redirecting to your profile…' },
              )}
            </p>
          )}
        </div>
      </form>

      {/* Social proof — tutors on the platform */}
      <section className={cm.cn(cm.sp('py', 12), cm.textCenter)} aria-labelledby="tutor-love">
        <h2
          id="tutor-love"
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.fontFamily('display'),
            cm.textSize('3xl'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 3),
          )}
        >
          {t(
            'becomeTutor.testimonials.title',
            {},
            { defaultValue: 'Loved by educators across the world' },
          )}
        </h2>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 8),
            cm.maxW('2xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          {t(
            'becomeTutor.testimonials.subtitle',
            {},
            { defaultValue: 'Join a thriving community of teachers making an impact.' },
          )}
        </p>
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.textAlign('left'),
            cm.maxW('6xl'),
            cm.mxAuto,
          )}
        >
          {TESTIMONIALS.map((tm) => (
            <figure
              key={tm.name}
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface-container-lowest'),
              )}
            >
              <div
                aria-hidden="true"
                className={cm.cn(cm.flex({ gap: 'xs' }), cm.textColor('warning'))}
              >
                {Array.from({ length: 5 }).map((_, i) => (
                  <span
                    key={i}
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                ))}
              </div>
              <blockquote className={cm.cn(cm.textSize('sm'), cm.italic, cm.flexFactor(1))}>
                “{t(`becomeTutor.testimonials.${tm.name}.quote`, {}, { defaultValue: tm.quote })}”
              </blockquote>
              <figcaption className={cm.stack(1)}>
                <span className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>
                  {t(`becomeTutor.testimonials.${tm.name}.name`, {}, { defaultValue: tm.name })}
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    `becomeTutor.testimonials.${tm.name}.subjects`,
                    {},
                    { defaultValue: tm.subjects },
                  )}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const cm = getClassMap()
  return (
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
        {label}
      </span>
      {children}
    </label>
  )
}

function FieldGroup({ label, children }: { label: string; children: React.ReactNode }) {
  const cm = getClassMap()
  return (
    <div role="group" aria-label={label} className={cm.stack(2)}>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </span>
      {children}
    </div>
  )
}
