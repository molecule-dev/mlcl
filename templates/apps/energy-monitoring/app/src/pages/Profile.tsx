/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'

import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { type EnergyKpi, EnergyKpiTriad } from '../components/EnergyKpiTriad.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface AuthUserShape {
  name?: string
  email?: string
}

interface MeResponse {
  id: string
  name: string | null
  email: string | null
  planKey: string | null
  householdSize: number
  goalKwhPerMonth: number
}

interface Achievement {
  key: string
  defaultLabel: string
  icon: string
  tint: string
}

const ACHIEVEMENTS: readonly Achievement[] = [
  {
    key: 'solar',
    defaultLabel: 'Solar Self-Sufficient · 30 days',
    icon: 'solar_power',
    get tint() {
      return getClassMap().textColor('warning')
    },
  },
  {
    key: 'savings',
    defaultLabel: '$200 saved this month',
    icon: 'savings',
    get tint() {
      return getClassMap().textColor('success')
    },
  },
  {
    key: 'peak',
    defaultLabel: 'Avoided 4 peak windows',
    icon: 'trending_down',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
] as const

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<AuthUserShape>()
  const http = useHttpClient()

  const [householdSize, setHouseholdSize, fillHouseholdSize] = useForm({
    defaultValues: { householdSize: '3' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('householdSize')
  const [goalKwh, setGoalKwh, fillGoalKwh] = useForm({
    defaultValues: { goalKwh: '600' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('goalKwh')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get<MeResponse>('/api/me')
      .then((payload) => {
        if (cancelled) return
        const body = unwrapSingle<MeResponse>(payload)
        if (body) {
          fillHouseholdSize(String(body.householdSize ?? 3))
          fillGoalKwh(String(body.goalKwhPerMonth ?? 600))
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('profile.loadError', {}, { defaultValue: 'Could not load profile preferences.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t, fillHouseholdSize, fillGoalKwh])

  async function save(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSavedAt(null)
    const householdNum = Number(householdSize)
    const goalNum = Number(goalKwh)
    if (!Number.isFinite(householdNum) || householdNum < 1) {
      setError(
        t(
          'profile.errorHousehold',
          {},
          { defaultValue: 'Household size must be a positive number.' },
        ),
      )
      setSaving(false)
      return
    }
    if (!Number.isFinite(goalNum) || goalNum < 1) {
      setError(
        t('profile.errorGoal', {}, { defaultValue: 'Monthly kWh goal must be a positive number.' }),
      )
      setSaving(false)
      return
    }
    try {
      await http.patch('/api/me', {
        householdSize: householdNum,
        goalKwhPerMonth: goalNum,
      })
      setSavedAt(Date.now())
    } catch (err) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : t('profile.errorGeneric', {}, { defaultValue: 'Could not save profile changes.' })
      setError(msg)
    } finally {
      setSaving(false)
    }
  }

  const kpis: EnergyKpi[] = [
    {
      key: 'streak',
      label: 'Solar self-suff. streak',
      value: '30 d',
      icon: 'whatshot',
      tint: cm.textColor('warning'),
    },
    {
      key: 'goal',
      label: 'Monthly goal progress',
      value: '72%',
      icon: 'flag',
      tint: cm.textColor('success'),
    },
    {
      key: 'co2',
      label: 'CO\u2082 avoided (yr)',
      value: '4.2 t',
      icon: 'park',
      tint: cm.textColor('primary'),
    },
  ]

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
      <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('settings.account', {}, { defaultValue: 'Account' })}
        </p>
        <h1 className={cm.cn(cm.textSize('4xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('nav.profile', {}, { defaultValue: 'Profile' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'profile.subheading',
            {},
            { defaultValue: 'Identity, household profile, energy goals, and achievements.' },
          )}
        </p>
      </div>

      <section
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.sp('p', 8),
          cm.minH({ px: 200 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary-fixed', 80),
              cm.sp('mb', 2),
            )}
          >
            {t('profile.signedInAs', {}, { defaultValue: 'Signed in as' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {user?.name || user?.email || `${APP_NAME} operator`}
          </p>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('white', 90),
            )}
          >
            {user?.email || ''}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -16),
            cm.offset('bottom', -16),
            cm.w(64),
            cm.h(64),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
      </section>

      <EnergyKpiTriad kpis={kpis} />

      <form
        data-mol-id="profile-form"
        onSubmit={save}
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.stack(4),
        )}
      >
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
          {t('profile.householdHeading', {}, { defaultValue: 'Household & goals' })}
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
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('profile.householdSize', {}, { defaultValue: 'Household size' })}
            </span>
            <input
              id="profile-household-size"
              type="number"
              value={householdSize}
              disabled={loading || saving}
              onChange={(e) => setHouseholdSize(e.target.value)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.outline('none'),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
                cm.transition('colors'),
              )}
            />
          </label>
          <label className={cm.stack(2)}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('profile.monthlyGoal', {}, { defaultValue: 'Monthly kWh goal' })}
            </span>
            <input
              id="profile-goal-kwh"
              type="number"
              value={goalKwh}
              disabled={loading || saving}
              onChange={(e) => setGoalKwh(e.target.value)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.outline('none'),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
                cm.transition('colors'),
              )}
            />
          </label>
        </div>
        {error ? (
          <p
            data-mol-id="profile-error"
            role="alert"
            className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
          >
            {error}
          </p>
        ) : null}
        {savedAt && !error ? (
          <p
            data-mol-id="profile-saved"
            role="status"
            className={cm.cn(cm.textSize('sm'), cm.textColor('success'))}
          >
            {t('common.profileSavedPeriod', {}, { defaultValue: 'Profile saved.' })}
          </p>
        ) : null}
        <div>
          <button
            type="submit"
            disabled={loading || saving}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {saving
              ? t('profile.saving', {}, { defaultValue: 'Saving\u2026' })
              : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
          </button>
        </div>
      </form>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.stack(4),
        )}
      >
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
          {t('nav.achievements', {}, { defaultValue: 'Achievements' })}
        </h2>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {ACHIEVEMENTS.map((a) => (
            <div
              key={a.key}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.sp('p', 4),
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.bgColor('surface-container'),
                  a.tint,
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">{a.icon}</span>
              </div>
              <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                {t(`profile.achievement.${a.key}`, {}, { defaultValue: a.defaultLabel })}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
