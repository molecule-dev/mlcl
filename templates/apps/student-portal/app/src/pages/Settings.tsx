import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

interface PreferenceRow {
  id: string
  icon: string
  title: string
  body: string
  controlLabel: string
  enabled?: boolean
}

const PREFERENCES: readonly PreferenceRow[] = [
  {
    id: 'grade-postings',
    icon: 'grade',
    title: 'Grade postings',
    body: 'Notify me when a teacher posts a new grade or rubric note.',
    controlLabel: 'Push + email',
    enabled: true,
  },
  {
    id: 'assignment-reminders',
    icon: 'assignment',
    title: 'Assignment reminders',
    body: '24 hours before any assignment is due.',
    controlLabel: 'Push only',
    enabled: true,
  },
  {
    id: 'attendance',
    icon: 'how_to_reg',
    title: 'Attendance alerts',
    body: 'Family receives a same-day note when you’re marked absent or tardy.',
    controlLabel: 'Email family',
    enabled: true,
  },
  {
    id: 'announcements',
    icon: 'campaign',
    title: 'School announcements',
    body: 'School-wide messages from the front office.',
    controlLabel: 'In-app only',
    enabled: false,
  },
] as const

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xl' }))} data-mol-id="page-settings">
      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('settings.eyebrow', {}, { defaultValue: 'Account · Riley Carter' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.subtitle',
            {},
            { defaultValue: 'Profile, notification routing, and family-sharing controls.' },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.when({ from: 'lg' }).columnSpan(1),
          )}
        >
          <span
            className={cm.cn(
              cm.w(14),
              cm.h(14),
              cm.roundedFull,
              cm.flex({ align: 'center', justify: 'center' }),
              cm.bgColor('white', 20),
              cm.backdropBlur('md'),
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
            )}
          >
            R
          </span>
          <p
            className={cm.cn(
              cm.textSize('xl'),
              cm.sp('mt', 4),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('settings.profile.name', {}, { defaultValue: 'Riley Carter' })}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.opacity(80))}>
            {t('settings.profile.school', {}, { defaultValue: 'Bayside High · Class of 2027' })}
          </p>
          <dl
            className={cm.cn(
              cm.sp('mt', 6),
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.textSize('sm'),
            )}
          >
            <div className={cm.flex({ justify: 'between' })}>
              <dt className={cm.cn(cm.opacity(80))}>
                {t('settings.profile.studentId', {}, { defaultValue: 'Student ID' })}
              </dt>
              <dd className={cm.cn(cm.fontWeight('bold'), cm.tabularNumbers)}>#46524</dd>
            </div>
            <div className={cm.flex({ justify: 'between' })}>
              <dt className={cm.cn(cm.opacity(80))}>
                {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              </dt>
              <dd className={cm.cn(cm.fontWeight('bold'))}>riley@bayside.edu</dd>
            </div>
            <div className={cm.flex({ justify: 'between' })}>
              <dt className={cm.cn(cm.opacity(80))}>
                {t('nav.plan', {}, { defaultValue: 'Plan' })}
              </dt>
              <dd className={cm.cn(cm.fontWeight('bold'))}>Family</dd>
            </div>
          </dl>
        </div>

        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.when({ from: 'lg' }).columnSpan(2),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(4),
          )}
        >
          <header className={cm.flex({ align: 'center', justify: 'between' })}>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('nav.notificationPreferences', {}, { defaultValue: 'Notification preferences' })}
            </h2>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('settings.preferences.eyebrow', {}, { defaultValue: 'Per-channel routing' })}
            </span>
          </header>
          <ul className={cm.flex({ direction: 'col' })}>
            {PREFERENCES.map((p) => (
              <li
                key={p.id}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                  cm.sp('px', 4),
                  cm.sp('py', 4),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.when({ last: true }).borderWidth(0, 'bottom'),
                )}
              >
                <div className={cm.flex({ align: 'center', gap: 'md' })}>
                  <span
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.display('inline-flex'),
                      cm.cornerRadius('xl'),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                    )}
                  >
                    <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                      {p.icon}
                    </span>
                  </span>
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(`settings.pref.${p.id}.title`, {}, { defaultValue: p.title })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.maxW('md'),
                      )}
                    >
                      {t(`settings.pref.${p.id}.body`, {}, { defaultValue: p.body })}
                    </p>
                  </div>
                </div>
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.roundedFull,
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    p.enabled
                      ? cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
                      : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
                  )}
                >
                  {p.enabled ? p.controlLabel : t('settings.pref.off', {}, { defaultValue: 'Off' })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
      >
        <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('footer.language', {}, { defaultValue: 'Language' })}
          </h2>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('settings.language.eyebrow', {}, { defaultValue: 'App language' })}
          </span>
        </header>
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
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
      >
        <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('settings.security.title', {}, { defaultValue: 'Security & sign-in' })}
          </h2>
        </header>
        <ul
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
          )}
        >
          {[
            { id: 'password', icon: 'lock', label: 'Password', body: 'Last changed 26 days ago' },
            { id: '2fa', icon: 'shield', label: 'Two-step', body: 'On (authenticator app)' },
            {
              id: 'devices',
              icon: 'devices',
              label: 'Devices',
              body: '2 trusted · 1 phone, 1 laptop',
            },
          ].map((row) => (
            <li
              key={row.id}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
              )}
            >
              <span
                className={cm.cn(
                  cm.sp('p', 2),
                  cm.display('inline-flex'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface'),
                  cm.textColor('primary'),
                )}
              >
                <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                  {row.icon}
                </span>
              </span>
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`settings.security.${row.id}.label`, {}, { defaultValue: row.label })}
                </p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(`settings.security.${row.id}.body`, {}, { defaultValue: row.body })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export default Settings
export { Settings as SettingsPage }
