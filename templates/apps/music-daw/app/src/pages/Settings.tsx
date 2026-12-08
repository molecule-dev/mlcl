/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { unwrapSingle } from '@molecule/app-http'
import { error as logError } from '@molecule/app-logger'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

interface ShortcutRow {
  id: string
  defaultLabel: string
  binding: string
}

interface PreferencesData {
  handle?: string
  bio?: string
  city?: string
  audioDevice?: string
  sampleRate?: string
  bufferSize?: string
  midiInput?: string
  metronome?: boolean
  autoSave?: boolean
  pushNotifications?: boolean
}

const AUDIO_DEVICES = [
  'System Default',
  'MacBook Pro Speakers',
  'Focusrite Scarlett 2i2',
  'Universal Audio Apollo Twin',
]
const SAMPLE_RATES = ['44.1 kHz', '48 kHz', '96 kHz']
const BUFFER_SIZES = ['64 samples', '128 samples', '256 samples', '512 samples']
const MIDI_INPUTS = [
  'No MIDI input',
  'Arturia MiniLab MkII',
  'Native Instruments S61 MK3',
  'Akai MPK Mini Plus',
]

const SHORTCUTS: ShortcutRow[] = [
  { id: 'play', defaultLabel: 'Play / pause', binding: 'Space' },
  { id: 'record', defaultLabel: 'Record arm', binding: 'R' },
  { id: 'undo', defaultLabel: 'Undo last edit', binding: 'Ctrl Z' },
  { id: 'cut', defaultLabel: 'Split clip at playhead', binding: 'B' },
  { id: 'loop', defaultLabel: 'Toggle loop region', binding: 'L' },
  { id: 'rewind', defaultLabel: 'Rewind to start', binding: 'Home' },
  { id: 'mute', defaultLabel: 'Mute selected track', binding: 'M' },
  { id: 'solo', defaultLabel: 'Solo selected track', binding: 'S' },
]

const DEFAULTS: Required<
  Pick<
    PreferencesData,
    | 'audioDevice'
    | 'sampleRate'
    | 'bufferSize'
    | 'midiInput'
    | 'metronome'
    | 'autoSave'
    | 'pushNotifications'
  >
> = {
  audioDevice: 'System Default',
  sampleRate: '48 kHz',
  bufferSize: '128 samples',
  midiInput: 'No MIDI input',
  metronome: true,
  autoSave: true,
  pushNotifications: false,
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [prefs, setPrefs, fillPrefs] = useForm<PreferencesData>({
    defaultValues: { ...DEFAULTS } as PreferencesData,
    resetOptions: { keepDirtyValues: true },
  }).asState()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [bio, setBio, fillBio] = useForm({
    defaultValues: { bio: '' },
    resetOptions: { keepDirtyValues: true },
  }).asState('bio')
  const [city, setCity, fillCity] = useForm({
    defaultValues: { city: '' },
    resetOptions: { keepDirtyValues: true },
  }).asState('city')
  const [handle, setHandle, fillHandle] = useForm({
    defaultValues: { handle: '' },
    resetOptions: { keepDirtyValues: true },
  }).asState('handle')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get<unknown>('/api/preferences')
      .then((res) => {
        if (cancelled) return
        const data = unwrapSingle<PreferencesData>(res.data) ?? {}
        const merged = { ...DEFAULTS, ...data }
        fillPrefs(merged)
        fillHandle(data.handle ?? '')
        fillBio(data.bio ?? '')
        fillCity(data.city ?? '')
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) {
          setError(t('settings.loadError', {}, { defaultValue: 'Failed to load preferences.' }))
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [http, t, fillPrefs, fillHandle, fillBio, fillCity])

  const persist = async (next: PreferencesData, confirmation: string) => {
    setSaving(true)
    setError(null)
    setStatusMsg(null)
    try {
      const res = await http.put<unknown>('/api/preferences', { data: next })
      const saved = unwrapSingle<PreferencesData>(res.data) ?? next
      setPrefs((p) => ({ ...p, ...saved }))
      setStatusMsg(confirmation)
    } catch (error) {
      setError(t('settings.saveError', {}, { defaultValue: 'Failed to save preferences.' }))
      logError('settings.savePreferences', error)
    } finally {
      setSaving(false)
    }
  }

  const updateField = <K extends keyof PreferencesData>(key: K, value: PreferencesData[K]) => {
    const next = { ...prefs, handle, bio, city, [key]: value }
    setPrefs((p) => ({ ...p, [key]: value }))
    void persist(next, t('common.savedPeriod', {}, { defaultValue: 'Saved.' }))
  }

  const saveProfile = async () => {
    const next = { ...prefs, handle: handle.trim(), bio: bio.trim(), city: city.trim() }
    await persist(next, t('settings.profileSaved', {}, { defaultValue: 'Profile updated.' }))
  }

  return (
    <div
      className={cm.cn(
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('settings.eyebrow', {}, { defaultValue: 'Studio configuration' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 1),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t('settings.loading', {}, { defaultValue: 'Loading preferences…' })}
        </p>
      ) : (
        <>
          {error && (
            <p
              role="alert"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-error-container'),
                cm.bgColor('error-container'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
              )}
            >
              {error}
            </p>
          )}
          {statusMsg && !error && (
            <p role="status" className={cm.cn(cm.textSize('xs'), cm.textColor('primary'))}>
              {statusMsg}
            </p>
          )}

          <SettingsSection
            title={t('settings.profileHeading', {}, { defaultValue: 'Producer profile' })}
            description={t(
              'settings.profileBody',
              {},
              { defaultValue: 'Public name and bio shown on your profile page.' },
            )}
            icon="badge"
          >
            <TextRow
              id="settings-handle"
              label={t('settings.profile.handle', {}, { defaultValue: 'Handle' })}
              value={handle}
              onChange={setHandle}
              placeholder="aria-vega"
            />
            <TextRow
              id="settings-city"
              label={t('settings.profile.city', {}, { defaultValue: 'City' })}
              value={city}
              onChange={setCity}
              placeholder="Lisbon, PT"
            />
            <TextAreaRow
              id="settings-bio"
              label={t('settings.profile.bio', {}, { defaultValue: 'Short bio' })}
              value={bio}
              onChange={setBio}
              placeholder={t(
                'settings.profile.bioPlaceholder',
                {},
                { defaultValue: 'Producer / sound designer working out of…' },
              )}
            />
            <button
              type="button"
              onClick={saveProfile}
              disabled={saving}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                save
              </span>
              {saving
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveProfile', {}, { defaultValue: 'Save profile' })}
            </button>
          </SettingsSection>

          <SettingsSection
            title={t('settings.audioHeading', {}, { defaultValue: 'Audio interface' })}
            description={t(
              'settings.audioBody',
              {},
              { defaultValue: 'Output device, sample rate, and round-trip buffer.' },
            )}
            icon="speaker"
          >
            <SelectRow
              label={t('settings.audio.outputDevice', {}, { defaultValue: 'Output device' })}
              value={prefs.audioDevice ?? DEFAULTS.audioDevice}
              options={AUDIO_DEVICES}
              onChange={(v) => updateField('audioDevice', v)}
            />
            <SelectRow
              label={t('settings.audio.sampleRate', {}, { defaultValue: 'Sample rate' })}
              value={prefs.sampleRate ?? DEFAULTS.sampleRate}
              options={SAMPLE_RATES}
              onChange={(v) => updateField('sampleRate', v)}
            />
            <SelectRow
              label={t('settings.audio.bufferSize', {}, { defaultValue: 'Buffer size' })}
              value={prefs.bufferSize ?? DEFAULTS.bufferSize}
              options={BUFFER_SIZES}
              onChange={(v) => updateField('bufferSize', v)}
            />
            <ToggleRow
              label={t('settings.audio.metronome', {}, { defaultValue: 'Metronome on record' })}
              description={t(
                'settings.audio.metronomeBody',
                {},
                { defaultValue: 'Click track plays through monitor only.' },
              )}
              on={prefs.metronome ?? DEFAULTS.metronome}
              onToggle={(next) => updateField('metronome', next)}
            />
          </SettingsSection>

          <SettingsSection
            title={t('settings.midiHeading', {}, { defaultValue: 'MIDI input' })}
            description={t(
              'settings.midiBody',
              {},
              { defaultValue: 'Default controller assignment.' },
            )}
            icon="piano"
          >
            <SelectRow
              label={t('settings.midi.controller', {}, { defaultValue: 'Controller' })}
              value={prefs.midiInput ?? DEFAULTS.midiInput}
              options={MIDI_INPUTS}
              onChange={(v) => updateField('midiInput', v)}
            />
          </SettingsSection>

          <SettingsSection
            title={t('settings.shortcutsHeading', {}, { defaultValue: 'Keyboard shortcuts' })}
            description={t(
              'settings.shortcutsBody',
              { appName: APP_NAME },
              { defaultValue: 'Default {{appName}} keymap.' },
            )}
            icon="keyboard"
          >
            <ul
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.divider('y'),
                cm.dividerColor('outline-variant', 50),
                cm.overflow('hidden'),
              )}
            >
              {SHORTCUTS.map((shortcut) => (
                <li
                  key={shortcut.id}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.bgColor('surface-container-lowest'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                    {t(
                      `settings.shortcut.${shortcut.id}`,
                      {},
                      { defaultValue: shortcut.defaultLabel },
                    )}
                  </span>
                  <kbd
                    className={cm.cn(
                      cm.sp('px', 2.5),
                      cm.sp('py', 1),
                      cm.cornerRadius('md'),
                      cm.textSize({ px: 11 }),
                      cm.fontFamily('mono'),
                      cm.fontWeight('semibold'),
                      cm.bgColor('surface-container'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {shortcut.binding}
                  </kbd>
                </li>
              ))}
            </ul>
          </SettingsSection>

          <SettingsSection
            title={t('settings.languageHeading', {}, { defaultValue: 'Language' })}
            description={t(
              'settings.languageBody',
              { appName: APP_NAME },
              { defaultValue: 'Choose the language used throughout {{appName}}.' },
            )}
            icon="language"
          >
            <LanguagePicker />
          </SettingsSection>

          <SettingsSection
            title={t('settings.workflowHeading', {}, { defaultValue: 'Workflow' })}
            description={t(
              'settings.workflowBody',
              { appName: APP_NAME },
              { defaultValue: 'How {{appName}} handles saves and notifications.' },
            )}
            icon="auto_awesome"
          >
            <ToggleRow
              label={t(
                'settings.workflow.autoSave',
                {},
                { defaultValue: 'Auto-save every minute' },
              )}
              description={t(
                'settings.workflow.autoSaveBody',
                {},
                { defaultValue: 'Keep your work safe even if a tab crashes.' },
              )}
              on={prefs.autoSave ?? DEFAULTS.autoSave}
              onToggle={(next) => updateField('autoSave', next)}
            />
            <ToggleRow
              label={t('settings.pushNotifications', {}, { defaultValue: 'Push notifications' })}
              description={t(
                'settings.workflow.pushBody',
                {},
                { defaultValue: 'Get notified when collaborators leave a comment.' },
              )}
              on={prefs.pushNotifications ?? DEFAULTS.pushNotifications}
              onToggle={(next) => updateField('pushNotifications', next)}
            />
          </SettingsSection>

          <section
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.sp('p', 6),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.gap(4),
              cm.flexWrap('wrap'),
            )}
          >
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('settings.billingLink', {}, { defaultValue: 'Subscription & billing' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 1),
                )}
              >
                {t(
                  'settings.billingLinkBody',
                  {},
                  { defaultValue: 'Manage plan, payment method, and invoice history.' },
                )}
              </p>
            </div>
            <Link
              to="/settings/billing"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
              )}
            >
              {t('settings.billingCta', {}, { defaultValue: 'Manage billing' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </section>
          <section
            className={cm.cn(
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
        </>
      )}
    </div>
  )
}

function SettingsSection({
  title,
  description,
  icon,
  children,
}: {
  title: string
  description: string
  icon: string
  children: React.ReactNode
}) {
  const cm = getClassMap()
  return (
    <section className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
      <header className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(3))}>
        <span
          className={cm.cn(
            cm.w(9),
            cm.h(9),
            cm.cornerRadius('full'),
            cm.bgColor('primary-container'),
            cm.textColor('on-primary-container'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.flexShrink(0),
            cm.sp('mt', 0.5),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            {icon}
          </span>
        </span>
        <div>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {title}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 0.5),
            )}
          >
            {description}
          </p>
        </div>
      </header>
      <div className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.sp('pl', 12))}>{children}</div>
    </section>
  )
}

function SelectRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: readonly string[]
  onChange: (v: string) => void
}) {
  const cm = getClassMap()
  return (
    <label
      className={cm.cn(
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('between'),
        cm.gap(4),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
      )}
    >
      <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.bgColor('transparent'),
          cm.borderWidth(0),
          cm.outline('none'),
          cm.textColor('on-surface'),
          cm.cursor('pointer'),
        )}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </label>
  )
}

function TextRow({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  const cm = getClassMap()
  return (
    <label
      htmlFor={id}
      className={cm.cn(
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('between'),
        cm.gap(4),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
      )}
    >
      <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>{label}</span>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.bgColor('transparent'),
          cm.borderWidth(0),
          cm.outline('none'),
          cm.textColor('on-surface'),
          cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
          cm.textAlign('right'),
          cm.maxW({ px: 220 }),
        )}
      />
    </label>
  )
}

function TextAreaRow({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.gap(2),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
      )}
    >
      <label htmlFor={id} className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cm.cn(
          cm.textSize('sm'),
          cm.bgColor('transparent'),
          cm.borderWidth(0),
          cm.outline('none'),
          cm.resize('none'),
          cm.textColor('on-surface'),
          cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
        )}
      />
    </div>
  )
}

function ToggleRow({
  label,
  description,
  on,
  onToggle,
}: {
  label: string
  description?: string
  on: boolean
  onToggle: (next: boolean) => void
}) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('between'),
        cm.gap(4),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
      )}
    >
      <div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>{label}</p>
        {description && (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 0.5),
            )}
          >
            {description}
          </p>
        )}
      </div>
      <Switch
        checked={on}
        onChange={(e) => onToggle((e.target as HTMLInputElement).checked)}
        aria-label={label}
      />
    </div>
  )
}
