import { type ReactNode, useCallback, useEffect, useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { error as logError } from '@molecule/app-logger'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { VersalInput } from '../components/VersalInput.js'
import {
  EXPORT_FORMAT_KEY,
  type ExportFormat,
  readDefaultExportFormat,
} from '../lib/export-format.js'
import { DAILY_GOAL_KEY } from '../lib/goal.js'

interface ToggleRow {
  id: string
  label: string
  description: string
  defaultEnabled: boolean
}

const EDITOR_TOGGLES: ReadonlyArray<ToggleRow> = [
  {
    id: 'typewriterScroll',
    label: 'Typewriter scroll',
    description: 'Keep the active line vertically centered while you write.',
    defaultEnabled: true,
  },
  {
    id: 'fadeAdjacent',
    label: 'Fade adjacent paragraphs',
    description: 'Reduce opacity of paragraphs above and below the active line.',
    defaultEnabled: true,
  },
  {
    id: 'autoFocusOnIdle',
    label: 'Auto focus mode',
    description: 'Slip into focus mode after 30 seconds of typing without chrome interaction.',
    defaultEnabled: false,
  },
  {
    id: 'spellCheck',
    label: 'Spell check',
    description: 'Underline misspelled words in the editor surface.',
    defaultEnabled: true,
  },
]

const STORAGE_KEYS = {
  goal: DAILY_GOAL_KEY,
  toggles: 'versal.editorToggles',
  exportFormat: EXPORT_FORMAT_KEY,
}

interface SectionProps {
  eyebrow: string
  heading: string
  description: string
  children: ReactNode
}

function SettingsSection({ eyebrow, heading, description, children }: SectionProps) {
  const cm = getClassMap()
  return (
    <section
      className={cm.cn(
        cm.sp('p', 8),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
      )}
    >
      <div className={cm.cn(cm.sp('mb', 6), cm.maxW('xl'))}>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 2),
          )}
        >
          {eyebrow}
        </p>
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
          style={{
            fontFamily:
              'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
          }}
        >
          {heading}
        </h2>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {description}
        </p>
      </div>
      {children}
    </section>
  )
}

/**
 * Settings — profile + writing preferences.
 *
 * Profile (name + email) round-trips to /api/users/:id (PATCH) and the
 * resulting user is reflected back into the auth context. Writing
 * preferences (daily goal, editor toggles, default export format) live
 * in localStorage — they are user-local UI affordances, not
 * server-owned data.
 */
export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user, setUser } = useAuth<UserProfile>()
  const http = useHttpClient()

  const [name, setName, fillName] = useForm({ defaultValues: { value: user?.name ?? '' } }).asState(
    'value',
  )
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { value: user?.email ?? '' },
  }).asState('value')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMsg, setProfileMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const [dailyGoal, setDailyGoal, fillDailyGoal] = useForm({
    defaultValues: { value: '2000' },
  }).asState('value')
  const [toggles, setToggles, fillToggles] = useForm<Record<string, boolean>>({
    defaultValues: Object.fromEntries(EDITOR_TOGGLES.map((row) => [row.id, row.defaultEnabled])),
  }).asState()
  const [exportFormat, setExportFormat, fillExportFormat] = useForm<{ value: ExportFormat }>({
    defaultValues: { value: 'md' },
  }).asState('value')
  const [prefsMsg, setPrefsMsg] = useState<string | null>(null)

  useEffect(() => {
    fillName(user?.name ?? '')
    fillEmail(user?.email ?? '')
  }, [user?.name, user?.email, fillName, fillEmail])

  useEffect(() => {
    try {
      const goal = window.localStorage.getItem(STORAGE_KEYS.goal)
      if (goal) fillDailyGoal(goal)
      const tog = window.localStorage.getItem(STORAGE_KEYS.toggles)
      if (tog) fillToggles((prev) => ({ ...prev, ...(JSON.parse(tog) as Record<string, boolean>) }))
      fillExportFormat(readDefaultExportFormat())
    } catch (_error) {
      // localStorage unavailable (private mode, server-render) — safe to ignore.
    }
  }, [fillDailyGoal, fillExportFormat, fillToggles])

  const handleSaveProfile = useCallback(async () => {
    if (!user?.id) return
    setProfileSaving(true)
    setProfileMsg(null)
    try {
      // The user-resource handler returns `{ props: <user> }`. Surface
      // either shape so the auth client (which expects the entity at
      // top level) gets a clean update.
      // The user-resource update handler returns ONLY the changed props
      // wrapped as `{ props: { name: '...', updatedAt: '...' } }` — no
      // `id`, no full entity. Treat any 2xx with a non-empty `props`
      // object as a successful merge and update the auth context so the
      // change survives reload (the auth client hydrates from
      // localStorage on mount).
      const res = await http.patch<UserProfile & { props?: Partial<UserProfile> }>(
        `/users/${user.id}`,
        { name: name.trim(), email: email.trim() },
      )
      const updated = (res.data && (res.data.props ?? res.data)) as Partial<UserProfile> | undefined
      if (updated && Object.keys(updated).length > 0) {
        setUser({ ...(user as UserProfile), ...updated })
        setProfileMsg({
          kind: 'ok',
          text: t('common.profileSavedPeriod', {}, { defaultValue: 'Profile saved.' }),
        })
      } else {
        setProfileMsg({
          kind: 'err',
          text: t('common.couldNotSaveProfile', {}, { defaultValue: 'Could not save profile.' }),
        })
      }
    } catch (error) {
      logError('settings.handleSaveProfile', error)
      setProfileMsg({
        kind: 'err',
        text: t('common.couldNotSaveProfile', {}, { defaultValue: 'Could not save profile.' }),
      })
    } finally {
      setProfileSaving(false)
    }
  }, [user, http, name, email, setUser, t])

  const persistGoal = useCallback(
    (value: string) => {
      setDailyGoal(value)
      try {
        window.localStorage.setItem(STORAGE_KEYS.goal, value)
      } catch (_error) {
        // localStorage unavailable (private mode) — preference is held in state only.
      }
      setPrefsMsg('Saved')
    },
    [setDailyGoal],
  )

  const persistToggle = useCallback(
    (id: string, value: boolean) => {
      setToggles((prev) => {
        const next = { ...prev, [id]: value }
        try {
          window.localStorage.setItem(STORAGE_KEYS.toggles, JSON.stringify(next))
        } catch (_error) {
          // localStorage unavailable (private mode) — preference is held in state only.
        }
        return next
      })
      setPrefsMsg('Saved')
    },
    [setToggles],
  )

  const persistExport = useCallback(
    (value: ExportFormat) => {
      setExportFormat(value)
      try {
        window.localStorage.setItem(STORAGE_KEYS.exportFormat, value)
      } catch (_error) {
        // localStorage unavailable (private mode) — preference is held in state only.
      }
      setPrefsMsg('Saved')
    },
    [setExportFormat],
  )

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('5xl'),
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 2),
          )}
        >
          {t('settings.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}} · Settings' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
          style={{
            fontFamily:
              'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
          }}
        >
          {t('settings.heading', {}, { defaultValue: 'Make the room your own.' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 2),
            cm.textSize('base'),
            cm.textColor('on-surface-variant'),
            cm.maxW('xl'),
          )}
        >
          {t(
            'settings.subtitle',
            {},
            {
              defaultValue:
                'Profile, daily goals, editor preferences, and export defaults — all in one quiet column.',
            },
          )}
        </p>
      </header>

      <SettingsSection
        eyebrow={t('nav.profile', {}, { defaultValue: 'Profile' })}
        heading={t('settings.profile.heading', {}, { defaultValue: 'Who shows up on the page' })}
        description={t(
          'settings.profile.description',
          {},
          {
            defaultValue:
              'Your name appears on shared manuscripts; the email is for sign-in and reset links.',
          },
        )}
      >
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.gap(5),
          )}
        >
          <VersalInput
            label={t('form.displayName', {}, { defaultValue: 'Display name' })}
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="settings-name"
            autoComplete="name"
          />
          <VersalInput
            label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            data-testid="settings-email"
            autoComplete="email"
          />
        </div>
        <div
          className={cm.cn(cm.sp('mt', 4), cm.display('flex'), cm.alignItems('center'), cm.gap(3))}
        >
          <button
            type="button"
            onClick={() => void handleSaveProfile()}
            disabled={profileSaving || !user?.id}
            data-testid="settings-save-profile"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.cornerRadius('xl'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {profileSaving
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('common.saveProfile', {}, { defaultValue: 'Save profile' })}
          </button>
          {profileMsg ? (
            <span
              role="status"
              data-testid="settings-profile-msg"
              className={cm.cn(
                cm.textSize({ px: 12 }),
                cm.fontWeight('bold'),
                profileMsg.kind === 'ok' ? cm.textColor('success') : cm.textColor('error'),
              )}
            >
              {profileMsg.text}
            </span>
          ) : null}
        </div>
      </SettingsSection>

      <SettingsSection
        eyebrow={t('settings.goals.eyebrow', {}, { defaultValue: 'Word goals' })}
        heading={t(
          'settings.goals.heading',
          {},
          { defaultValue: 'A daily target — small enough to keep' },
        )}
        description={t(
          'settings.goals.description',
          { appName: APP_NAME },
          {
            defaultValue:
              '500 is a working session. 2,000 is a serious draft day. {{appName}} nudges, never nags.',
          },
        )}
      >
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.gap(4),
          )}
        >
          <VersalInput
            label={t('settings.goals.daily', {}, { defaultValue: 'Daily goal (words)' })}
            type="number"
            value={dailyGoal}
            onChange={(e) => persistGoal(e.target.value)}
            min={100}
            step={50}
            data-testid="settings-daily-goal"
          />
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('2xl'),
              cm.bgColor('primary', 5),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 20),
              cm.columnSpan(1),
              cm.when({ from: 'md' }).columnSpan(2),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              auto_awesome
            </span>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
              {t(
                'settings.goals.tip',
                {},
                {
                  defaultValue:
                    'Tip: a goal you meet four mornings a week beats a goal you miss seven.',
                },
              )}
            </p>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        eyebrow={t('settings.editor.eyebrow', {}, { defaultValue: 'Editor preferences' })}
        heading={t('settings.editor.heading', {}, { defaultValue: 'How the page behaves' })}
        description={t(
          'settings.editor.description',
          {},
          {
            defaultValue:
              'Typewriter scroll, paragraph fade, and idle focus — defaults are tuned for long sessions.',
          },
        )}
      >
        <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
          {EDITOR_TOGGLES.map((row) => (
            <li
              key={row.id}
              className={cm.cn(
                cm.sp('py', 4),
                cm.display('flex'),
                cm.alignItems('start'),
                cm.justifyContent('between'),
                cm.gap(4),
              )}
            >
              <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`settings.editor.${row.id}.label`, {}, { defaultValue: row.label })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 0.5),
                    cm.textSize({ px: 13 }),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    `settings.editor.${row.id}.description`,
                    {},
                    { defaultValue: row.description },
                  )}
                </p>
              </div>
              <Switch
                checked={toggles[row.id]}
                aria-label={row.label}
                data-testid={`settings-toggle-${row.id}`}
                onChange={(e) => persistToggle(row.id, (e.target as HTMLInputElement).checked)}
              />
            </li>
          ))}
        </ul>
      </SettingsSection>

      <SettingsSection
        eyebrow={t('settings.language.eyebrow', {}, { defaultValue: 'Language' })}
        heading={t('settings.language.heading', {}, { defaultValue: 'How the page speaks back' })}
        description={t(
          'common.chooseTheLanguage',
          {},
          { defaultValue: 'Choose the language used throughout the app.' },
        )}
      >
        <div data-testid="settings-language">
          <LanguagePicker />
        </div>
      </SettingsSection>

      <SettingsSection
        eyebrow={t('nav.appearance', {}, { defaultValue: 'Appearance' })}
        heading={t('settings.appearance.heading', {}, { defaultValue: 'Light or dark' })}
        description={t(
          'common.toggleLightDark',
          {},
          { defaultValue: 'Toggle between light and dark mode.' },
        )}
      >
        <ThemeToggle />
      </SettingsSection>

      <SettingsSection
        eyebrow={t('settings.export.eyebrow', {}, { defaultValue: 'Export & integrations' })}
        heading={t('settings.export.heading', {}, { defaultValue: 'Where finished pages go' })}
        description={t(
          'settings.export.description',
          { appName: APP_NAME },
          {
            defaultValue:
              'Default export format and where {{appName}} can push polished work on send.',
          },
        )}
      >
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(3),
            cm.gap(3),
          )}
        >
          {(
            [
              { id: 'md', label: 'Markdown', icon: 'data_object' },
              { id: 'txt', label: 'Plain text', icon: 'notes' },
              { id: 'html', label: 'HTML', icon: 'code' },
            ] as const
          ).map((fmt) => {
            const isActive = exportFormat === fmt.id
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => persistExport(fmt.id)}
                data-testid={`settings-export-${fmt.id}`}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.flex({
                    direction: 'col',
                    align: 'center',
                    justify: 'center',
                    gap: 'xs',
                  }),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.transition('colors'),
                  isActive
                    ? cm.cn(
                        cm.borderColor('primary', undefined, 60),
                        cm.bgColor('primary', 5),
                        cm.textColor('primary'),
                      )
                    : cm.cn(
                        cm.borderColor('outline-variant', undefined, 50),
                        cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }))}
                  aria-hidden="true"
                >
                  {fmt.icon}
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                  {t(`settings.export.${fmt.id}`, {}, { defaultValue: fmt.label })}
                </span>
                {isActive ? (
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary'),
                    )}
                  >
                    {t('settings.export.default', {}, { defaultValue: 'Default' })}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
        {prefsMsg ? (
          <p
            role="status"
            data-testid="settings-prefs-msg"
            className={cm.cn(
              cm.sp('mt', 4),
              cm.textSize({ px: 12 }),
              cm.fontWeight('bold'),
              cm.textColor('success'),
            )}
          >
            {prefsMsg}
          </p>
        ) : null}
      </SettingsSection>
    </div>
  )
}

export default Settings
