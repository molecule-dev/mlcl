import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useGet, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

interface UserPreferences {
  weeklyReminders: boolean
  mondayDigest: boolean
  coachingNudges: boolean
}

interface UserSettings {
  cadence: 'weekly' | 'biweekly'
  preferences: UserPreferences
  updated_at: string | null
}

interface ToggleProps {
  label: string
  description: string
  checked: boolean
  testId?: string
  onChange: (next: boolean) => void
}

function ToggleRow({ label, description, checked, testId, onChange }: ToggleProps) {
  const cm = getClassMap()
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      data-testid={testId}
      aria-pressed={checked}
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
        cm.sp('p', 4),
        cm.w('full'),
        cm.textAlign('left'),
        cm.cornerRadius('xl'),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
      )}
    >
      <div className={cm.cn(cm.stack(1), cm.minW(0))}>
        <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>{label}</p>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('snug'),
          )}
        >
          {description}
        </p>
      </div>
      <span
        aria-hidden
        className={cm.cn(
          cm.position('relative'),
          cm.w(10),
          cm.h(6),
          cm.cornerRadius('full'),
          cm.flexShrink(0),
          cm.transition('colors'),
          checked ? cm.bgColor('indigo-600') : cm.bgColor('surface-container-high'),
        )}
      >
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 0.5),
            cm.w(5),
            cm.h(5),
            cm.cornerRadius('full'),
            cm.bgColor('white'),
            cm.shadow(),
            cm.transition('transform'),
            checked ? cm.translateX({ px: 18 }) : cm.translateX(0.5),
          )}
        />
      </span>
    </button>
  )
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserProfile>()
  const client = useHttpClient()

  const { data: serverSettings, execute: refetchSettings } = useGet<UserSettings>('/api/settings', {
    immediate: true,
  })

  const fields = useForm({
    defaultValues: {
      cadence: 'weekly' as 'weekly' | 'biweekly',
      reminders: true,
      digest: true,
      coachNudges: false,
    },
    values: serverSettings
      ? {
          cadence: serverSettings.cadence,
          reminders: Boolean(serverSettings.preferences?.weeklyReminders),
          digest: Boolean(serverSettings.preferences?.mondayDigest),
          coachNudges: Boolean(serverSettings.preferences?.coachingNudges),
        }
      : undefined,
  })
  const [cadence, setCadence] = fields.asState('cadence')
  const [reminders, setReminders] = fields.asState('reminders')
  const [digest, setDigest] = fields.asState('digest')
  const [coachNudges, setCoachNudges] = fields.asState('coachNudges')
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!serverSettings) return
    setSavedAt(serverSettings.updated_at)
  }, [serverSettings])

  const persist = async (
    patch: Partial<{ cadence: 'weekly' | 'biweekly'; preferences: Partial<UserPreferences> }>,
  ) => {
    setSaving(true)
    setSaveError(null)
    try {
      const res = await client.patch<UserSettings>('/api/settings', patch)
      const next = res.data
      setCadence(next.cadence)
      setReminders(Boolean(next.preferences?.weeklyReminders))
      setDigest(Boolean(next.preferences?.mondayDigest))
      setCoachNudges(Boolean(next.preferences?.coachingNudges))
      setSavedAt(next.updated_at)
      void refetchSettings()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  const updateCadence = (next: 'weekly' | 'biweekly') => {
    setCadence(next)
    void persist({ cadence: next })
  }

  const updatePref = (key: keyof UserPreferences) => (next: boolean) => {
    if (key === 'weeklyReminders') setReminders(next)
    if (key === 'mondayDigest') setDigest(next)
    if (key === 'coachingNudges') setCoachNudges(next)
    void persist({ preferences: { [key]: next } as Partial<UserPreferences> })
  }

  return (
    <div className={cm.cn(cm.stack(8))}>
      <header className={cm.cn(cm.stack(2))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.22 }),
            cm.textColor('indigo-700'),
          )}
        >
          {t('settings.eyebrow', {}, { defaultValue: 'Workspace · Account · Cadence' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
          style={{ color: 'var(--color-heading-ink)' }}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p
          aria-live="polite"
          data-testid="settings-status"
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
        >
          {saveError
            ? t(
                'settings.saveError',
                { error: saveError },
                { defaultValue: 'Save failed: {{error}}' },
              )
            : saving
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : savedAt
                ? t(
                    'settings.savedAt',
                    { time: new Date(savedAt).toLocaleString() },
                    { defaultValue: 'Saved {{time}}' },
                  )
                : ''}
        </p>
      </header>

      <section className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }))}>
        <aside
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(4), cm.stack(4))}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(12),
                  cm.h(12),
                  cm.cornerRadius('full'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('indigo-100'),
                  cm.gradientTo('sky-100'),
                  cm.textColor('indigo-700'),
                  cm.fontWeight('bold'),
                )}
              >
                {(user?.name ?? user?.email ?? 'A').slice(0, 1).toUpperCase()}
              </div>
              <div className={cm.cn(cm.stack(1), cm.minW(0))}>
                <p
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.textTruncate,
                  )}
                >
                  {user?.name ?? t('settings.guestName', {}, { defaultValue: 'Climber' })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.textTruncate,
                  )}
                >
                  {user?.email ?? 'climber@team.com'}
                </p>
              </div>
            </div>
            <Link
              to="/profile"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
              )}
            >
              {t('settings.openProfile', {}, { defaultValue: 'Open profile' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                arrow_forward
              </span>
            </Link>
          </div>

          <Link
            to="/settings/billing"
            className={cm.cn(
              cm.sp('p', 5),
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.cornerRadius('2xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('indigo-600'),
              cm.gradientTo('sky-500'),
              cm.textColor('white'),
              cm.shadow('lg'),
              cm.shadowColor('indigo-500', 20),
              cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
              cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
              cm.transition('transform'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}>credit_card</span>
            <div className={cm.cn(cm.flex1, cm.minW(0))}>
              <p className={cm.cn(cm.fontWeight('bold'))}>
                {t('settings.billingTitle', {}, { defaultValue: 'Billing & seats' })}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('indigo-100'))}>
                {t(
                  'settings.billingSubtitle',
                  {},
                  { defaultValue: 'Manage plan, seats, and invoices' },
                )}
              </p>
            </div>
            <span className="material-symbols-outlined">arrow_forward</span>
          </Link>
        </aside>

        <div
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8), cm.stack(6))}
        >
          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <header className={cm.cn(cm.stack(1))}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('settings.cadenceHeading', {}, { defaultValue: 'Cadence' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'settings.cadenceBody',
                  { appName: APP_NAME },
                  { defaultValue: 'Choose how often {{appName}} prompts your team for check-ins.' },
                )}
              </p>
            </header>
            <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
              {(['weekly', 'biweekly'] as const).map((option) => {
                const active = cadence === option
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => updateCadence(option)}
                    data-testid={`cadence-${option}`}
                    aria-pressed={active}
                    disabled={saving}
                    className={cm.cn(
                      cm.flex1,
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.cornerRadius('xl'),
                      cm.ring(1),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                      active
                        ? cm.cn(
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                            cm.ringColor('primary'),
                            cm.shadow(),
                          )
                        : cm.cn(
                            cm.bgColor('surface-container-low'),
                            cm.textColor('on-surface'),
                            cm.ringColor('outline-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container'),
                          ),
                    )}
                  >
                    {t(
                      `settings.cadence.${option}` as 'settings.cadence.weekly',
                      {},
                      {
                        defaultValue:
                          option === 'weekly' ? 'Weekly · Friday 5pm' : 'Bi-weekly · Friday 5pm',
                      },
                    )}
                  </button>
                )
              })}
            </div>
          </article>

          <article
            className={cm.cn(
              cm.sp('p', 4),
              cm.stack(2),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.sp('px', 2),
              )}
            >
              {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            </h2>
            <ToggleRow
              label={t(
                'settings.toggleRemindersLabel',
                {},
                { defaultValue: 'Weekly check-in reminders' },
              )}
              description={t(
                'settings.toggleRemindersDescription',
                {},
                { defaultValue: 'Notify the team Friday morning if a check-in is still missing.' },
              )}
              checked={reminders}
              onChange={updatePref('weeklyReminders')}
              testId="toggle-weeklyReminders"
            />
            <ToggleRow
              label={t('settings.toggleDigestLabel', {}, { defaultValue: 'Monday digest email' })}
              description={t(
                'settings.toggleDigestDescription',
                {},
                { defaultValue: 'Sends a Monday roll-up of objectives by status to every owner.' },
              )}
              checked={digest}
              onChange={updatePref('mondayDigest')}
              testId="toggle-mondayDigest"
            />
            <ToggleRow
              label={t('settings.toggleCoachLabel', {}, { defaultValue: 'Coaching nudges' })}
              description={t(
                'settings.toggleCoachDescription',
                {},
                {
                  defaultValue: 'Surface mid-quarter prompts when a KR slips two confidence steps.',
                },
              )}
              checked={coachNudges}
              onChange={updatePref('coachingNudges')}
              testId="toggle-coachingNudges"
            />
          </article>

          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <header className={cm.cn(cm.stack(1))}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('footer.language', {}, { defaultValue: 'Language' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'common.chooseTheLanguage',
                  {},
                  { defaultValue: 'Choose the language used throughout the app.' },
                )}
              </p>
            </header>
            <LanguagePicker />
          </article>
        </div>
      </section>
      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.stack(4),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <header className={cm.cn(cm.stack(1))}>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'common.toggleLightDark',
              {},
              { defaultValue: 'Toggle between light and dark mode.' },
            )}
          </p>
        </header>
        <ThemeToggle />
      </section>
    </div>
  )
}

export default Settings
