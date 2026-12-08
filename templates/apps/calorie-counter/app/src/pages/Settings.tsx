import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import {
  AccountSection,
  AuthSection,
  DevicesSection,
  ThisDeviceSection,
} from '@molecule/app-settings-panel-react'
import { NotificationsSection } from '@molecule/app-settings-panel-react/notifications'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { NoshTopBar } from '../components/NoshTopBar.js'

interface ToggleRow {
  key: string
  icon: string
  label: string
  defaultLabel: string
  description: string
  defaultDescription: string
  defaultEnabled: boolean
}

interface DetailRow {
  key: string
  icon: string
  label: string
  defaultLabel: string
  description: string
  defaultDescription: string
  to: string
}

const NOTIFICATIONS: ToggleRow[] = [
  {
    key: 'meals',
    icon: 'restaurant',
    label: 'Meal reminders',
    defaultLabel: 'Meal reminders',
    description: 'Get a friendly nudge at each mealtime.',
    defaultDescription: 'Get a friendly nudge at each mealtime.',
    defaultEnabled: true,
  },
  {
    key: 'water',
    icon: 'water_drop',
    label: 'Water reminders',
    defaultLabel: 'Water reminders',
    description: 'Hydration check-ins every 2 hours.',
    defaultDescription: 'Hydration check-ins every 2 hours.',
    defaultEnabled: true,
  },
  {
    key: 'streak',
    icon: 'local_fire_department',
    label: 'Streak alerts',
    defaultLabel: 'Streak alerts',
    description: 'Heads-up before your streak resets.',
    defaultDescription: 'Heads-up before your streak resets.',
    defaultEnabled: false,
  },
  {
    key: 'weekly',
    icon: 'mail',
    label: 'Weekly summary email',
    defaultLabel: 'Weekly summary email',
    description: 'Sunday recap of your wins and patterns.',
    defaultDescription: 'Sunday recap of your wins and patterns.',
    defaultEnabled: true,
  },
]

const ACCOUNT: DetailRow[] = [
  {
    key: 'profile',
    icon: 'person',
    label: 'Profile',
    defaultLabel: 'Profile',
    description: 'Update your name and email.',
    defaultDescription: 'Update your name and email.',
    to: '/settings#profile',
  },
  {
    key: 'goals',
    icon: 'flag',
    label: 'Daily goals',
    defaultLabel: 'Daily goals',
    description: 'Calories, macros, and activity level.',
    defaultDescription: 'Calories, macros, and activity level.',
    to: '/goals',
  },
  {
    key: 'subscription',
    icon: 'workspace_premium',
    label: 'Subscription',
    defaultLabel: 'Subscription',
    description: 'Manage your plan and billing.',
    defaultDescription: 'Manage your plan and billing.',
    to: '/pricing',
  },
  {
    key: 'export',
    icon: 'download',
    label: 'Export data',
    defaultLabel: 'Export data',
    description: 'Download your full food log as CSV.',
    defaultDescription: 'Download your full food log as CSV.',
    to: '/settings#export',
  },
]

interface IntegrationRow {
  key: string
  icon: string
  defaultLabel: string
  defaultConnected: boolean
}

const INTEGRATIONS: IntegrationRow[] = [
  { key: 'appleHealth', icon: 'favorite', defaultLabel: 'Apple Health', defaultConnected: true },
  { key: 'googleFit', icon: 'monitor_heart', defaultLabel: 'Google Fit', defaultConnected: false },
]

interface NotificationPrefs {
  meals?: boolean
  water?: boolean
  streak?: boolean
  weekly?: boolean
}

interface DiaryExportRow {
  date: string
  meal_type: string
  food_name: string
  servings: number | string
  serving_unit: string
  calories: number | string
  protein: number | string
  carbs: number | string
  fat: number | string
}

const EXPORT_COLUMNS = [
  'date',
  'meal_type',
  'food_name',
  'servings',
  'serving_unit',
  'calories',
  'protein',
  'carbs',
  'fat',
] as const

const csvEscape = (v: unknown): string => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const todayDate = (): string => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { user, logout } = useAuth<UserProfile>()
  const [prefs, setPrefs] = useState<NotificationPrefs>(() => {
    const init: NotificationPrefs = {}
    for (const n of NOTIFICATIONS) init[n.key as keyof NotificationPrefs] = n.defaultEnabled
    return init
  })
  const [showDelete, setShowDelete] = useState(false)
  const [deletePw, setDeletePw] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [connectedApps, setConnectedApps] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(INTEGRATIONS.map((i) => [i.key, i.defaultConnected])),
  )
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const { hash } = useLocation()

  // The Account rows link to /settings#profile and /settings#export —
  // React Router does not scroll to hash fragments on its own.
  useEffect(() => {
    if (!hash) return
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [hash])

  useEffect(() => {
    let cancelled = false
    http
      .get<NotificationPrefs>('/api/notification-preferences')
      .then((r) => {
        if (cancelled) return
        if (r.data && typeof r.data === 'object') {
          setPrefs((prev) => ({ ...prev, ...(r.data as NotificationPrefs) }))
        }
      })
      .catch(() => {
        // Defaults already set; treat fetch error as silent.
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const handleToggle = async (key: keyof NotificationPrefs, next: boolean) => {
    const previous = prefs[key]
    setPrefs((p) => ({ ...p, [key]: next }))
    setError(null)
    try {
      await http.put('/api/notification-preferences', { [key]: next })
    } catch (e: unknown) {
      setPrefs((p) => ({ ...p, [key]: previous }))
      setError(
        e instanceof Error
          ? e.message
          : t('nosh.settings.toggleError', {}, { defaultValue: 'Could not save preference.' }),
      )
    }
  }

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setDeleting(true)
    try {
      await http.delete(`/api/users/${user?.id}`, { data: { password: deletePw } })
      track({ name: 'account.deleted', properties: { user_id: user?.id } })
      await logout()
      navigate('/login', { replace: true })
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : t('nosh.settings.deleteError', {}, { defaultValue: 'Could not delete account.' }),
      )
    } finally {
      setDeleting(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    setInfo(t('nosh.settings.loggedOut', {}, { defaultValue: 'Signed out.' }))
    navigate('/login', { replace: true })
  }

  const handleExport = async () => {
    setError(null)
    setInfo(null)
    setExporting(true)
    try {
      const r = await http.get<DiaryExportRow[]>(
        `/api/diary/range?start_date=1970-01-01&end_date=${todayDate()}`,
      )
      const rows = Array.isArray(r.data) ? (r.data as DiaryExportRow[]) : []
      const csv = [
        EXPORT_COLUMNS.join(','),
        ...rows.map((row) => EXPORT_COLUMNS.map((col) => csvEscape(row[col])).join(',')),
      ].join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${APP_NAME.toLowerCase()}-food-log.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setInfo(
        t(
          'nosh.settings.export.done',
          { count: rows.length },
          { defaultValue: 'Downloaded {{count}} diary entries as CSV.' },
        ),
      )
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t('nosh.settings.export.error', {}, { defaultValue: 'Could not export your data.' }),
      )
    } finally {
      setExporting(false)
    }
  }

  const toggleIntegration = (key: string, label: string) => {
    const willConnect = !(connectedApps[key] ?? false)
    setConnectedApps((prev) => ({ ...prev, [key]: willConnect }))
    track({
      name: 'settings.integration_toggled',
      properties: { integration: key, connected: willConnect },
    })
    setInfo(
      willConnect
        ? t(
            'nosh.settings.connected.connectedToast',
            { name: label },
            { defaultValue: 'Connected {{name}}.' },
          )
        : t(
            'nosh.settings.connected.disconnectedToast',
            { name: label },
            { defaultValue: 'Disconnected {{name}}.' },
          ),
    )
  }

  return (
    <>
      <NoshTopBar
        title={t('nav.settings', {}, { defaultValue: 'Settings' })}
        eyebrow={t(
          'nosh.settings.eyebrow',
          {},
          { defaultValue: 'Account · Notifications · Privacy' },
        )}
      />

      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
          role="alert"
        >
          {error}
        </div>
      ) : null}
      {info ? (
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('success-container'),
            cm.textColor('on-success-container'),
          )}
          role="status"
        >
          {info}
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(2),
          cm.gap(6),
        )}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
        >
          <h3
            className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 4), cm.textColor('on-surface'))}
          >
            {t('settings.account', {}, { defaultValue: 'Account' })}
          </h3>
          <ul
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.listStyle('none'),
              cm.divider('y'),
              cm.dividerColor('outline', 30),
            )}
          >
            {ACCOUNT.map((row) => (
              <li key={row.key}>
                <Link
                  to={row.to}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('py', 4),
                    'group',
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('xl'),
                        cm.bgColor('primary-container'),
                        cm.textColor('primary'),
                      )}
                    >
                      <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                        {row.icon}
                      </span>
                    </span>
                    <div>
                      <p
                        className={cm.cn(
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                          cm.when({ group: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        {t(
                          `nosh.settings.${row.key}.label`,
                          {},
                          { defaultValue: row.defaultLabel },
                        )}
                      </p>
                      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                        {t(
                          `nosh.settings.${row.key}.description`,
                          {},
                          { defaultValue: row.defaultDescription },
                        )}
                      </p>
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('on-surface-variant'),
                      cm.when({ group: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    chevron_right
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
        >
          <h3
            className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 4), cm.textColor('on-surface'))}
          >
            {t('nosh.settings.notifications.title', {}, { defaultValue: 'Notifications' })}
          </h3>
          <ul
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.listStyle('none'),
              cm.divider('y'),
              cm.dividerColor('outline', 30),
            )}
          >
            {NOTIFICATIONS.map((row) => {
              const checked = prefs[row.key as keyof NotificationPrefs] ?? row.defaultEnabled
              return (
                <li
                  key={row.key}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('py', 4),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('xl'),
                        cm.bgColor('primary-container'),
                        cm.textColor('primary'),
                      )}
                    >
                      <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                        {row.icon}
                      </span>
                    </span>
                    <div>
                      <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                        {t(
                          `nosh.settings.${row.key}.label`,
                          {},
                          { defaultValue: row.defaultLabel },
                        )}
                      </p>
                      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                        {t(
                          `nosh.settings.${row.key}.description`,
                          {},
                          { defaultValue: row.defaultDescription },
                        )}
                      </p>
                    </div>
                  </div>
                  <label
                    className={cm.cn(
                      cm.position('relative'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.cursor('pointer'),
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        handleToggle(row.key as keyof NotificationPrefs, e.target.checked)
                      }
                      className={cm.cn(cm.srOnly, 'peer')}
                      aria-label={t(
                        `nosh.settings.${row.key}.label`,
                        {},
                        { defaultValue: row.defaultLabel },
                      )}
                    />
                    <span
                      className={cm.cn(
                        cm.w(11),
                        cm.h(6),
                        cm.bgColor('outline'),
                        cm.cornerRadius('full'),
                        'peer',
                        cm.when({ peer: 'checked' }).bgColor('primary'),
                        cm.transition('colors'),
                        cm.when({ part: 'after' }).content(''),
                        cm.when({ part: 'after' }).position('absolute'),
                        cm.when({ part: 'after' }).offset('top', 0.5),
                        cm.when({ part: 'after' }).offset('left', 0.5),
                        cm.when({ part: 'after' }).w(5),
                        cm.when({ part: 'after' }).h(5),
                        cm.when({ part: 'after' }).cornerRadius('full'),
                        cm.when({ part: 'after' }).bgColor('surface'),
                        cm.when({ part: 'after' }).shadow(),
                        cm.when({ part: 'after' }).transition('transform'),
                        cm.when({ peer: 'checked', part: 'after' }).translateX(5),
                      )}
                    />
                  </label>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <NotificationsSection />
      </section>

      <section
        id="profile"
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.scrollMargin(24, 'top'),
        )}
      >
        <h3
          className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 4), cm.textColor('on-surface'))}
        >
          {t('nosh.settings.profile.label', {}, { defaultValue: 'Profile' })}
        </h3>
        <div className={cm.stack(6)}>
          <AccountSection />
          <AuthSection />
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <div className={cm.stack(6)}>
          <DevicesSection />
          <ThisDeviceSection />
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <h3
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.fontWeight('semibold'),
            cm.sp('mb', 2),
            cm.textColor('on-surface'),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}>
            extension
          </span>
          {t('nosh.settings.connected.title', {}, { defaultValue: 'Connected Apps' })}
        </h3>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}>
          {t(
            'nosh.settings.connected.description',
            {},
            { defaultValue: 'Sync meals and activity with the health apps you already use.' },
          )}
        </p>
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.listStyle('none'))}>
          {INTEGRATIONS.map((row) => {
            const label = t(
              `nosh.settings.connected.${row.key}.label`,
              {},
              { defaultValue: row.defaultLabel },
            )
            const isConnected = connectedApps[row.key] ?? row.defaultConnected
            return (
              <li
                key={row.key}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline', undefined, 30),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('xl'),
                      cm.bgColor('primary-container'),
                      cm.textColor('primary'),
                    )}
                  >
                    <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                      {row.icon}
                    </span>
                  </span>
                  <div>
                    <p
                      className={cm.cn(
                        cm.fontWeight('medium'),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {label}
                    </p>
                    <p
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                        isConnected ? cm.textColor('success') : cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.display('inline-block'),
                          cm.w(2),
                          cm.h(2),
                          cm.cornerRadius('full'),
                          isConnected ? cm.bgColor('success') : cm.bgColor('outline'),
                        )}
                      />
                      {isConnected
                        ? t(
                            'nosh.settings.connected.status.connected',
                            {},
                            { defaultValue: 'Connected' },
                          )
                        : t(
                            'nosh.settings.connected.status.notConnected',
                            {},
                            { defaultValue: 'Not connected' },
                          )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-mol-id={isConnected ? 'connected-app-disconnect' : 'connected-app-connect'}
                  onClick={() => toggleIntegration(row.key, label)}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {isConnected
                    ? t('nosh.settings.connected.disconnect', {}, { defaultValue: 'Disconnect' })
                    : t('nosh.settings.connected.connect', {}, { defaultValue: 'Connect' })}
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section
        id="export"
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.scrollMargin(24, 'top'),
        )}
      >
        <h3
          className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 2), cm.textColor('on-surface'))}
        >
          {t('nosh.settings.export.label', {}, { defaultValue: 'Export data' })}
        </h3>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}>
          {t(
            'nosh.settings.export.description',
            {},
            { defaultValue: 'Download your full food log as CSV.' },
          )}
        </p>
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-light'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
            download
          </span>
          {exporting
            ? t('nosh.settings.export.preparing', {}, { defaultValue: 'Preparing…' })
            : t('nosh.settings.export.cta', {}, { defaultValue: 'Download CSV' })}
        </button>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <h3
          className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 2), cm.textColor('on-surface'))}
        >
          {t('settings.language.title', {}, { defaultValue: 'Language' })}
        </h3>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}>
          {t(
            'common.chooseTheLanguage',
            {},
            { defaultValue: 'Choose the language used throughout the app.' },
          )}
        </p>
        <LanguagePicker />
      </section>

      <section
        className={cm.cn(cm.sp('p', 8), cm.bgColor('surface-container-low'), cm.cornerRadius('xl'))}
      >
        <div className={cm.sp('mb', 6)}>
          <h3
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
          </h3>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'common.toggleLightDark',
              {},
              { defaultValue: 'Toggle between light and dark mode.' },
            )}
          </p>
        </div>
        <ThemeToggle />
      </section>
      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <h3
          className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 3), cm.textColor('on-surface'))}
        >
          {t('nosh.settings.session.title', {}, { defaultValue: 'Session' })}
        </h3>
        <button
          type="button"
          onClick={handleLogout}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('surface-variant'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('outline'),
            cm.transition('colors'),
          )}
        >
          {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
        </button>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('error', undefined, 30),
        )}
      >
        <h3
          className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'), cm.sp('mb', 1))}
        >
          {t('nav.dangerZone', {}, { defaultValue: 'Danger zone' })}
        </h3>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 4))}>
          {t(
            'nosh.settings.danger.body',
            {},
            { defaultValue: 'Permanently delete your account and all logged data.' },
          )}
        </p>
        {!showDelete ? (
          <button
            type="button"
            onClick={() => setShowDelete(true)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.when({ on: 'hover' }).bgColor('error'),
              cm.when({ on: 'hover' }).textColor('on-error'),
              cm.transition('colors'),
            )}
          >
            {t('settings.deleteAccount', {}, { defaultValue: 'Delete account' })}
          </button>
        ) : (
          <form onSubmit={handleDelete} className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'nosh.settings.danger.confirm',
                {},
                { defaultValue: 'Confirm with your password to delete your account permanently.' },
              )}
            </p>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={deletePw}
              onChange={(e) => setDeletePw(e.target.value)}
              placeholder={t(
                'nosh.settings.danger.passwordPlaceholder',
                {},
                { defaultValue: 'Current password' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.maxW('sm'),
                cm.h(11),
                cm.sp('px', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.when({ on: 'focus' }).borderColor('error'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('error', 20),
                cm.transition('all'),
                cm.textColor('on-surface'),
                cm.outline('none'),
              )}
            />
            <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
              <button
                type="submit"
                disabled={deleting || !deletePw}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('error'),
                  cm.textColor('on-error'),
                  cm.when({ on: 'hover' }).bgColor('error', 90),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {deleting
                  ? t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })
                  : t(
                      'nosh.settings.danger.confirmCta',
                      {},
                      { defaultValue: 'Permanently delete' },
                    )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDelete(false)
                  setDeletePw('')
                }}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
            </div>
          </form>
        )}
      </section>
    </>
  )
}
