import { useCallback, useEffect, useMemo, useState } from 'react'

import { error as logError } from '@molecule/app-logger'
import { useForm, useHttpClient, useTranslation, useUser } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

const SECTIONS = ['profile', 'hours', 'preferences', 'appearance', 'language'] as const
type Section = (typeof SECTIONS)[number]

const DEFAULT_HOURS = [
  { day: 'Monday', open: '17:00', close: '22:00' },
  { day: 'Tuesday', open: '17:00', close: '22:00' },
  { day: 'Wednesday', open: '17:00', close: '22:00' },
  { day: 'Thursday', open: '17:00', close: '22:30' },
  { day: 'Friday', open: '17:00', close: '23:00' },
  { day: 'Saturday', open: '11:00', close: '23:00' },
  { day: 'Sunday', open: '11:00', close: '21:00' },
]

interface RestaurantPreferences {
  restaurantName?: string
  restaurantPhone?: string
  restaurantAddress?: string
  restaurantCuisine?: string
  serviceHours?: Array<{ day: string; open: string; close: string }>
  prefAutoRush?: boolean
  prefBellSound?: boolean
  prefEmailReceipts?: boolean
  prefQrOrdering?: boolean
}

interface User {
  id: string
  oauthData?: { preferences?: RestaurantPreferences }
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const user = useUser<User>()
  const [section, setSection] = useState<Section>('profile')

  const initialPrefs = useMemo<RestaurantPreferences>(
    () => user?.oauthData?.preferences ?? {},
    [user],
  )

  const restaurantFields = useForm({
    defaultValues: { name: '', phone: '', address: '', cuisine: '', hours: DEFAULT_HOURS },
    values: {
      name: initialPrefs.restaurantName ?? '',
      phone: initialPrefs.restaurantPhone ?? '',
      address: initialPrefs.restaurantAddress ?? '',
      cuisine: initialPrefs.restaurantCuisine ?? '',
      hours: initialPrefs.serviceHours ?? DEFAULT_HOURS,
    },
    resetKey: user?.id,
  })
  const [name, setName] = restaurantFields.asState('name')
  const [phone, setPhone] = restaurantFields.asState('phone')
  const [address, setAddress] = restaurantFields.asState('address')
  const [cuisine, setCuisine] = restaurantFields.asState('cuisine')
  const [hours, setHours] = restaurantFields.asState('hours')
  const [prefAutoRush, setPrefAutoRush, fillPrefAutoRush] = useForm({
    defaultValues: { value: true },
  }).asState('value')
  const [prefBellSound, setPrefBellSound, fillPrefBellSound] = useForm({
    defaultValues: { value: true },
  }).asState('value')
  const [prefEmailReceipts, setPrefEmailReceipts, fillPrefEmailReceipts] = useForm({
    defaultValues: { value: false },
  }).asState('value')
  const [prefQrOrdering, setPrefQrOrdering, fillPrefQrOrdering] = useForm({
    defaultValues: { value: true },
  }).asState('value')

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    fillPrefAutoRush(initialPrefs.prefAutoRush ?? true)
    fillPrefBellSound(initialPrefs.prefBellSound ?? true)
    fillPrefEmailReceipts(initialPrefs.prefEmailReceipts ?? false)
    fillPrefQrOrdering(initialPrefs.prefQrOrdering ?? true)
  }, [fillPrefAutoRush, fillPrefBellSound, fillPrefEmailReceipts, fillPrefQrOrdering, initialPrefs])

  const handleSave = useCallback(async () => {
    if (!user?.id) return
    setSaving(true)
    setError(null)
    setStatus(null)
    try {
      const updatedPrefs: RestaurantPreferences = {
        ...(user.oauthData?.preferences ?? {}),
        restaurantName: name,
        restaurantPhone: phone,
        restaurantAddress: address,
        restaurantCuisine: cuisine,
        serviceHours: hours,
        prefAutoRush,
        prefBellSound,
        prefEmailReceipts,
        prefQrOrdering,
      }
      await http.patch(`/api/users/${user.id}`, {
        oauthData: { ...(user.oauthData ?? {}), preferences: updatedPrefs },
      })
      setStatus(t('common.settingsSavedPeriod', {}, { defaultValue: 'Settings saved.' }))
    } catch (error) {
      logError('settings.save', error)
      setError(t('settings.saveError', {}, { defaultValue: 'Could not save settings.' }))
    } finally {
      setSaving(false)
    }
  }, [
    http,
    user,
    name,
    phone,
    address,
    cuisine,
    hours,
    prefAutoRush,
    prefBellSound,
    prefEmailReceipts,
    prefQrOrdering,
    t,
  ])

  const updateHours = useCallback(
    (idx: number, field: 'open' | 'close', value: string) => {
      setHours((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)))
    },
    [setHours],
  )

  if (!user) return <p>{t('common.loading', {}, { defaultValue: 'Loading…' })}</p>

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('settings.eyebrow', {}, { defaultValue: 'Restaurant settings' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.fontFamily('display'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.subheading',
            {},
            { defaultValue: 'Profile, hours, and service preferences.' },
          )}
        </p>
      </header>

      <div className={cm.cn(cm.grid({ gap: 'lg' }), cm.gridColumns(12))}>
        <aside className={cm.cn(cm.columnSpan(12), cm.when({ from: 'md' }).columnSpan(3))}>
          <nav
            className={cm.cn(cm.spaceBetween(1, 'vertical'))}
            aria-label={t('nav.settingsSections', {}, { defaultValue: 'Settings sections' })}
          >
            {SECTIONS.map((s) => {
              const active = section === s
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSection(s)}
                  data-testid={`settings-nav-${s}`}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.display('block'),
                    cm.w('full'),
                    cm.textAlign('left'),
                    cm.cornerRadius('xl'),
                    cm.transition('colors'),
                    active
                      ? cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container'))
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  {t(
                    `settings.section.${s}`,
                    {},
                    { defaultValue: s.replace(/^./, (c) => c.toUpperCase()) },
                  )}
                </button>
              )
            })}
          </nav>
        </aside>

        <main
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'md' }).columnSpan(9), cm.stack(4))}
        >
          {section === 'profile' && (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.stack(5),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('display'),
                )}
              >
                {t('settings.profile.heading', {}, { defaultValue: 'Restaurant profile' })}
              </h2>
              <Field
                id="r-name"
                label={t('settings.profile.name', {}, { defaultValue: 'Restaurant name' })}
                value={name}
                onChange={setName}
              />
              <Field
                id="r-phone"
                label={t('form.phone', {}, { defaultValue: 'Phone' })}
                value={phone}
                onChange={setPhone}
              />
              <Field
                id="r-address"
                label={t('form.address', {}, { defaultValue: 'Address' })}
                value={address}
                onChange={setAddress}
              />
              <Field
                id="r-cuisine"
                label={t('settings.profile.cuisine', {}, { defaultValue: 'Cuisine' })}
                value={cuisine}
                onChange={setCuisine}
              />
            </section>
          )}

          {section === 'hours' && (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.stack(3),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('display'),
                )}
              >
                {t('settings.hours.heading', {}, { defaultValue: 'Hours of service' })}
              </h2>
              <ul className={cm.stack(2)}>
                {hours.map((h, i) => (
                  <li
                    key={h.day}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                      cm.sp('py', 3),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.when({ last: true }).borderWidth(0),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.w(28))}>
                      {h.day}
                    </span>
                    <input
                      type="time"
                      value={h.open}
                      onChange={(e) => updateHours(i, 'open', e.target.value)}
                      data-testid={`settings-hours-${h.day.toLowerCase()}-open`}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.bgColor('surface-container-low'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.when({ on: 'focus' }).borderColor('primary'),
                        cm.when({ on: 'focus' }).ring(0),
                        cm.tabularNumbers,
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                      )}
                    />
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      –
                    </span>
                    <input
                      type="time"
                      value={h.close}
                      onChange={(e) => updateHours(i, 'close', e.target.value)}
                      data-testid={`settings-hours-${h.day.toLowerCase()}-close`}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.bgColor('surface-container-low'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.when({ on: 'focus' }).borderColor('primary'),
                        cm.when({ on: 'focus' }).ring(0),
                        cm.tabularNumbers,
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                      )}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {section === 'preferences' && (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.stack(4),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('display'),
                )}
              >
                {t('settings.preferences.heading', {}, { defaultValue: 'Service preferences' })}
              </h2>
              <Switch
                label={t(
                  'settings.preferences.autoRush',
                  {},
                  { defaultValue: 'Auto-flag rush after 10 min' },
                )}
                checked={prefAutoRush}
                onChange={(e) => setPrefAutoRush((e.target as HTMLInputElement).checked)}
                data-testid="settings-toggle-auto-rush"
              />
              <Switch
                label={t(
                  'settings.preferences.bellSound',
                  {},
                  { defaultValue: 'Audible bell on Ready' },
                )}
                checked={prefBellSound}
                onChange={(e) => setPrefBellSound((e.target as HTMLInputElement).checked)}
                data-testid="settings-toggle-bell"
              />
              <Switch
                label={t(
                  'settings.preferences.emailReceipts',
                  {},
                  { defaultValue: 'Email receipts to guests' },
                )}
                checked={prefEmailReceipts}
                onChange={(e) => setPrefEmailReceipts((e.target as HTMLInputElement).checked)}
                data-testid="settings-toggle-receipts"
              />
              <Switch
                label={t(
                  'settings.preferences.qrOrdering',
                  {},
                  { defaultValue: 'Enable table-side QR ordering' },
                )}
                checked={prefQrOrdering}
                onChange={(e) => setPrefQrOrdering((e.target as HTMLInputElement).checked)}
                data-testid="settings-toggle-qr"
              />
            </section>
          )}

          {section === 'appearance' && (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.stack(4),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('display'),
                )}
              >
                {t('settings.appearance.title', {}, { defaultValue: 'Appearance' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'settings.appearance.description',
                  {},
                  { defaultValue: 'Toggle between light and dark mode.' },
                )}
              </p>
              <ThemeToggle />
            </section>
          )}

          {section === 'language' && (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.stack(4),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('display'),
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
              <LanguagePicker />
            </section>
          )}

          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
              cm.sp('p', 4),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('2xl'),
            )}
          >
            <div>
              {error ? (
                <p
                  data-testid="settings-error"
                  className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
                >
                  {error}
                </p>
              ) : null}
              {status ? (
                <p
                  data-testid="settings-success"
                  className={cm.cn(cm.textSize('sm'), cm.textColor('primary'))}
                >
                  {status}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !user?.id}
              data-testid="settings-save"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {saving
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('settings.save', {}, { defaultValue: 'Save settings' })}
            </button>
          </div>
        </main>
      </div>
    </div>
  )
}

interface FieldProps {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
}

function Field({ id, label, value, onChange }: FieldProps) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(1.5))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={id}
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('lg'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).ring(0),
        )}
      />
    </div>
  )
}
