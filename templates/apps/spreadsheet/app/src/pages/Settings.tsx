import { useEffect, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { WorkbenchLayout } from '../components/WorkbenchLayout.js'

const STORAGE_KEY = 'calcite.settings.v1'

const SECTIONS = [
  { id: 'general', icon: 'tune', label: 'General' },
  { id: 'sharing', icon: 'share', label: 'Sharing defaults' },
  { id: 'appearance', icon: 'palette', label: 'Appearance' },
  { id: 'language', icon: 'translate', label: 'Language' },
  { id: 'notifications', icon: 'notifications', label: 'Notifications' },
  { id: 'security', icon: 'lock', label: 'Security' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

interface ToggleSpec {
  id: string
  section: SectionId
  label: string
  desc: string
  defaultValue: boolean
}

const TOGGLES: ToggleSpec[] = [
  {
    id: 'tabular_nums',
    section: 'general',
    label: 'Tabular numerals everywhere',
    desc: 'Render every numeric cell with monospaced figures.',
    defaultValue: true,
  },
  {
    id: 'thousands',
    section: 'general',
    label: 'Thousands separators',
    desc: 'Use locale-aware thousands separators in the grid.',
    defaultValue: true,
  },
  {
    id: 'auto_save',
    section: 'general',
    label: 'Auto-save every change',
    desc: 'Persist edits within 250ms of the last keystroke.',
    defaultValue: true,
  },
  {
    id: 'public_share',
    section: 'sharing',
    label: 'Allow public share links',
    desc: 'Members can publish read-only links to the public web.',
    defaultValue: false,
  },
  {
    id: 'default_role',
    section: 'sharing',
    label: 'New collaborators get Editor',
    desc: 'Defaults to Viewer otherwise.',
    defaultValue: false,
  },
  {
    id: 'compact',
    section: 'appearance',
    label: 'Compact row height',
    desc: 'Default row height switches from 32px to 24px.',
    defaultValue: false,
  },
  {
    id: 'cmt_emails',
    section: 'notifications',
    label: 'Email me on @mentions',
    desc: 'Comment threads with your name go to your inbox.',
    defaultValue: true,
  },
  {
    id: 'auto_alerts',
    section: 'notifications',
    label: 'Automation completion alerts',
    desc: 'Ping in app + email when a scheduled run finishes.',
    defaultValue: true,
  },
  {
    id: 'twofa',
    section: 'security',
    label: 'Require 2FA for owners',
    desc: 'Workspace owners must enroll a TOTP authenticator.',
    defaultValue: false,
  },
]

function defaultsState(): Record<string, boolean> {
  return Object.fromEntries(TOGGLES.map((tg) => [tg.id, tg.defaultValue]))
}

function loadState(): Record<string, boolean> {
  if (typeof window === 'undefined') return defaultsState()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultsState()
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const merged = defaultsState()
    for (const k of Object.keys(merged)) {
      if (typeof parsed[k] === 'boolean') merged[k] = parsed[k] as boolean
    }
    return merged
  } catch (_error) {
    // JSON.parse failed (corrupted storage); fall back to defaults
    return defaultsState()
  }
}

function saveState(state: Record<string, boolean>): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (_error) {
    // localStorage full or disabled; settings persist only for this session
  }
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [activeSection, setActiveSection] = useState<SectionId>('general')
  const [state, setState] = useState<Record<string, boolean>>(loadState)
  const [savedAt, setSavedAt] = useState<number | null>(null)

  useEffect(() => {
    saveState(state)
  }, [state])

  const visible = TOGGLES.filter((tg) => tg.section === activeSection)

  return (
    <WorkbenchLayout>
      <div
        className={cm.cn(cm.flex({ justify: 'between', align: 'end', wrap: 'wrap', gap: 'md' }))}
      >
        <div>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('nav.settings', {}, { defaultValue: 'Settings' })}
          </h1>
          <p
            className={cm.cn(cm.sp('mt', 1), cm.textSize('lg'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'settings.subhead',
              {},
              { defaultValue: 'Workspace preferences. Saved on this device automatically.' },
            )}
          </p>
        </div>
        {savedAt && (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('emerald-600'),
              cm.when({ dark: true }).textColor('emerald-400'),
            )}
            role="status"
            aria-live="polite"
            data-testid="settings-saved"
          >
            {t('common.saved', {}, { defaultValue: 'Saved' })}
          </p>
        )}
      </div>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'lg' }))}>
        <nav
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(3), cm.stack(1))}
          aria-label={t('nav.settingsSections', {}, { defaultValue: 'Settings sections' })}
        >
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSection(s.id)}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.textAlign('left'),
                cm.transition('colors'),
                activeSection === s.id
                  ? cm.cn(
                      cm.bgColor('primary-fixed'),
                      cm.textColor('primary'),
                      cm.fontWeight('bold'),
                      cm.borderWidth(4, 'left'),
                      cm.borderColor('primary'),
                    )
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} aria-hidden="true">
                {s.icon}
              </span>
              <span>{t(`settings.section.${s.id}`, {}, { defaultValue: s.label })}</span>
            </button>
          ))}
        </nav>
        <section
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(9),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.overflow('hidden'),
          )}
        >
          <header
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 4),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('settings.section.eyebrow', {}, { defaultValue: 'Workspace preference' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.sp('mt', 1),
              )}
            >
              {t(
                `settings.section.${activeSection}.headline`,
                {},
                {
                  defaultValue: SECTIONS.find((x) => x.id === activeSection)?.label || 'Section',
                },
              )}
            </h2>
          </header>
          {activeSection === 'language' ? (
            <div className={cm.cn(cm.sp('p', 6), cm.stack(4))}>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'settings.language.description',
                  {},
                  { defaultValue: 'Choose the language used throughout the app.' },
                )}
              </p>
              <LanguagePicker />
            </div>
          ) : (
            <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
              {visible.map((tg) => (
                <li
                  key={tg.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                    cm.sp('px', 6),
                    cm.sp('py', 5),
                  )}
                >
                  <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.minW(0))}>
                    <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                      {t(`settings.toggle.${tg.id}.label`, {}, { defaultValue: tg.label })}
                    </p>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t(`settings.toggle.${tg.id}.desc`, {}, { defaultValue: tg.desc })}
                    </p>
                  </div>
                  <Switch
                    checked={state[tg.id]}
                    onChange={(e) => {
                      const next = (e.target as HTMLInputElement).checked
                      setState((s) => ({ ...s, [tg.id]: next }))
                      setSavedAt(Date.now())
                    }}
                    aria-label={tg.label}
                    data-testid={`toggle-${tg.id}`}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section
          className={cm.cn(
            cm.columnSpan(12),
            cm.sp('p', 8),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
          )}
        >
          <div className={cm.sp('mb', 6)}>
            <h3
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.appearance.title', {}, { defaultValue: 'Appearance' })}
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
      </div>
    </WorkbenchLayout>
  )
}

export default Settings
