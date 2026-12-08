import { useEffect, useMemo, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { AiSuggestionPanel } from '../components/AiSuggestionPanel.js'
import type { Tone } from '../components/TonePillRow.js'
import { TonePillRow } from '../components/TonePillRow.js'
import { loadPreferences, savePreferences } from '../lib/preferences.js'

interface IntegrationDef {
  key: 'gmail' | 'outlook' | 'slack' | 'hubspot' | 'notion'
  defaultLabel: string
  icon: string
  metaConnected: string
  metaDisconnected: string
}

const INTEGRATIONS: ReadonlyArray<IntegrationDef> = [
  {
    key: 'gmail',
    defaultLabel: 'Google Workspace',
    icon: 'mail',
    metaConnected: 'Connected',
    metaDisconnected: 'Connect to send via Gmail',
  },
  {
    key: 'outlook',
    defaultLabel: 'Microsoft Outlook',
    icon: 'inbox',
    metaConnected: 'Connected',
    metaDisconnected: 'Connect to send via Outlook',
  },
  {
    key: 'slack',
    defaultLabel: 'Slack',
    icon: 'forum',
    metaConnected: 'Sharing to channels enabled',
    metaDisconnected: 'Send drafts to a channel',
  },
  {
    key: 'hubspot',
    defaultLabel: 'HubSpot CRM',
    icon: 'group',
    metaConnected: 'Sync contacts + activity',
    metaDisconnected: 'Connect to sync contacts',
  },
  {
    key: 'notion',
    defaultLabel: 'Notion',
    icon: 'edit_document',
    metaConnected: 'Drafts vault enabled',
    metaDisconnected: 'Save drafts to a workspace',
  },
]

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const initialPrefs = useMemo(() => loadPreferences(), [])
  const [signature, setSignature] = useState(initialPrefs.signature)
  const [defaultTone, setDefaultTone] = useState<Tone>(initialPrefs.defaultTone)
  const [autoSummarize, setAutoSummarize] = useState(initialPrefs.autoSummarize)
  const [confirmBeforeSend, setConfirmBeforeSend] = useState(initialPrefs.confirmBeforeSend)
  const [integrations, setIntegrations] = useState<Record<string, boolean>>(
    initialPrefs.integrations,
  )
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!statusMessage) return
    const id = window.setTimeout(() => setStatusMessage(null), 3000)
    return () => window.clearTimeout(id)
  }, [statusMessage])

  const handleSave = () => {
    savePreferences({ signature, defaultTone, autoSummarize, confirmBeforeSend, integrations })
    setStatusMessage(
      t('settings.savedToast', {}, { defaultValue: 'Settings saved on this device.' }),
    )
  }

  const toggleIntegration = (key: string) => {
    setIntegrations((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      savePreferences({
        signature,
        defaultTone,
        autoSummarize,
        confirmBeforeSend,
        integrations: next,
      })
      return next
    })
  }

  return (
    <div
      data-mol-id="settings-page"
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.when({ from: 'md' }).sp('py', 8),
        cm.maxW('5xl'),
        cm.sp('mx', 'auto'),
        cm.stack(8),
      )}
    >
      <header className={cm.flex({ align: 'start', justify: 'between', gap: 'md', wrap: 'wrap' })}>
        <div>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {t('nav.settings', {}, { defaultValue: 'Settings' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'settings.subheading',
              { app: APP_NAME },
              { defaultValue: `Tune ${APP_NAME} to your sending style.` },
            )}
          </p>
        </div>
        <button
          type="button"
          data-mol-id="settings-save"
          onClick={handleSave}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.textColor('white'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).shadow('md'),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 70%, #a78bfa))',
          }}
        >
          {t('settings.save', {}, { defaultValue: 'Save settings' })}
        </button>
      </header>

      {statusMessage && (
        <div
          data-mol-id="settings-status"
          role="status"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('success', 10),
            cm.textColor('success'),
          )}
        >
          {statusMessage}
        </div>
      )}

      <section
        data-mol-id="settings-signature-section"
        className={cm.cn(
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.sp('mb', 2),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('settings.signatureHeading', {}, { defaultValue: 'Email Signature' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.signatureHelper',
            {},
            { defaultValue: 'Appended to every outgoing message. Plain text or markdown.' },
          )}
        </p>
        <h3
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 2),
          )}
        >
          {t('settings.defaultSignature', {}, { defaultValue: 'Default Signature' })}
        </h3>
        <textarea
          data-mol-id="settings-signature"
          value={signature}
          onChange={(e) => setSignature(e.target.value)}
          rows={6}
          placeholder={t(
            'settings.signaturePlaceholder',
            {},
            { defaultValue: 'Your name\nRole, Company\nEmail · Phone' },
          )}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 4),
            cm.w('full'),
            cm.textSize('sm'),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.outline('none'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.lineHeight('relaxed'),
          )}
          style={{ fontFamily: 'Newsreader, Georgia, serif' }}
        />
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.sp('mt', 4),
            cm.accentCard({ tone: 'custom' }),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-low'),
          )}
          style={{ ['--mol-accent' as string]: 'var(--color-secondary)' }}
        >
          <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.sp('mb', 2))}>
            {t('settings.signaturePreview', {}, { defaultValue: 'Preview' })}
          </p>
          <pre
            data-mol-id="settings-signature-preview"
            className={cm.cn(
              cm.textSize('sm'),
              cm.whiteSpace('pre-wrap'),
              cm.textColor('on-surface'),
            )}
            style={{ fontFamily: 'Newsreader, Georgia, serif' }}
          >
            {signature ||
              t('settings.signatureEmpty', {}, { defaultValue: '— No signature set —' })}
          </pre>
        </div>
      </section>

      <AiSuggestionPanel
        title={t('settings.toneHeading', {}, { defaultValue: 'Default tone' })}
        subtitle={t(
          'settings.toneSubheading',
          { app: APP_NAME },
          { defaultValue: `${APP_NAME} uses this tone unless you override on the draft.` },
        )}
      >
        <div data-mol-id="settings-tone">
          <TonePillRow value={defaultTone} onChange={setDefaultTone} />
        </div>
      </AiSuggestionPanel>

      <section
        data-mol-id="settings-behavior-section"
        className={cm.cn(
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.sp('mb', 4),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('settings.behaviorHeading', {}, { defaultValue: 'Composer behavior' })}
        </h2>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {[
            {
              key: 'auto_summarize',
              label: t(
                'settings.autoSummarizeLabel',
                {},
                { defaultValue: 'Auto-summarize long replies in the inbox' },
              ),
              hint: t(
                'settings.autoSummarizeHint',
                {},
                { defaultValue: 'Adds a 2-sentence summary above any message over 250 words.' },
              ),
              value: autoSummarize,
              onToggle: () => setAutoSummarize((v) => !v),
            },
            {
              key: 'confirm_send',
              label: t(
                'settings.confirmSendLabel',
                {},
                { defaultValue: 'Confirm before sending AI-drafted email' },
              ),
              hint: t(
                'settings.confirmSendHint',
                { app: APP_NAME },
                {
                  defaultValue: `Asks for one final review when the draft was generated by ${APP_NAME}.`,
                },
              ),
              value: confirmBeforeSend,
              onToggle: () => setConfirmBeforeSend((v) => !v),
            },
          ].map((row) => (
            <label
              key={row.key}
              data-mol-id={`settings-behavior-${row.key}`}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                cm.sp('px', 4),
                cm.sp('py', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.cursor('pointer'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.flexFactor(1))}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.display('block'),
                  )}
                >
                  {row.label}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.display('block'),
                    cm.sp('mt', 1),
                  )}
                >
                  {row.hint}
                </span>
              </span>
              <input
                type="checkbox"
                checked={row.value}
                onChange={row.onToggle}
                className={cm.cn(cm.w(5), cm.h(5), cm.accentColor('primary'))}
              />
            </label>
          ))}
        </div>
      </section>

      <section
        data-mol-id="settings-language-section"
        className={cm.cn(
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.sp('mb', 2),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('footer.language', {}, { defaultValue: 'Language' })}
        </h2>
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
        data-mol-id="settings-integrations-section"
        className={cm.cn(
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.sp('mb', 4),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('nav.integrations', {}, { defaultValue: 'Integrations' })}
        </h2>
        <div
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
          )}
        >
          {INTEGRATIONS.map((it) => {
            const connected = integrations[it.key] === true
            return (
              <div
                key={it.key}
                data-mol-id={`settings-integration-${it.key}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.sp('p', 5),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.roundedFull,
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    {it.icon}
                  </span>
                </span>
                <div className={cm.cn(cm.flexFactor(1))}>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      `settings.integration.${it.key}.label`,
                      {},
                      { defaultValue: it.defaultLabel },
                    )}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {connected
                      ? t(
                          `settings.integration.${it.key}.metaConnected`,
                          {},
                          { defaultValue: it.metaConnected },
                        )
                      : t(
                          `settings.integration.${it.key}.metaDisconnected`,
                          {},
                          { defaultValue: it.metaDisconnected },
                        )}
                  </p>
                </div>
                <button
                  type="button"
                  data-mol-id={`settings-integration-toggle-${it.key}`}
                  onClick={() => toggleIntegration(it.key)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.roundedFull,
                    cm.transition('colors'),
                    connected
                      ? cm.cn(
                          cm.bgColor('success', 15),
                          cm.textColor('success'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )
                      : cm.cn(
                          cm.bgColor('primary'),
                          cm.textColor('white'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.when({ on: 'hover' }).opacity(90),
                        ),
                  )}
                >
                  {connected
                    ? t('settings.disconnect', {}, { defaultValue: 'Disconnect' })
                    : t('common.connect', {}, { defaultValue: 'Connect' })}
                </button>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default Settings
export { Settings as SettingsPage }
