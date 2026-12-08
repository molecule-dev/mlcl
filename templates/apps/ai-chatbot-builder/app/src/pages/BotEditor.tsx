import { type FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import AiFlowPulseIndicator from '../components/AiFlowPulseIndicator.js'
import { AppShell } from '../components/AppShell.js'
import BotEditorCanvas from '../components/BotEditorCanvas.js'
import BotEditorNodePropertiesPanel from '../components/BotEditorNodePropertiesPanel.js'
import UserMenu from '../components/UserMenu.js'

interface NewBotResponse {
  id?: string
}

function CreateBotForm() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [welcomeMessage, setWelcomeMessage] = useState('Hi! I am here to help. Ask me anything.')
  const [systemPrompt, setSystemPrompt] = useState(
    'You are a friendly, concise assistant. Stay on-topic and acknowledge when you do not know.',
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await http.post('/api/bots', {
        name: name.trim(),
        description: description.trim(),
        welcome_message: welcomeMessage.trim(),
        system_prompt: systemPrompt.trim(),
      })
      const body = (res as { data?: unknown })?.data ?? res
      const id = (body as NewBotResponse | undefined)?.id
      if (!id) {
        throw new Error(
          t('botCreate.missingId', {}, { defaultValue: 'Server did not return a bot id.' }),
        )
      }
      // Domain analytics: the funnel's entry point (fire-and-forget).
      void track({ name: 'bot.created', properties: { bot_id: id } })
      navigate(`/bots/${id}/settings`)
    } catch (err) {
      const status = (err as { status?: number; response?: { status?: number } })?.status
      const responseStatus = (err as { response?: { status?: number } })?.response?.status
      if (status === 402 || responseStatus === 402) {
        setError(
          t(
            'botCreate.tierLimit',
            {},
            {
              defaultValue:
                'You have reached the bot limit on your current plan. Upgrade to add more bots.',
            },
          ),
        )
      } else {
        setError(
          err instanceof Error
            ? err.message
            : t('botCreate.failed', {}, { defaultValue: 'Could not create bot' }),
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.sp('px', 6),
        cm.sp('py', 12),
      )}
    >
      <form
        onSubmit={handleSubmit}
        className={cm.cn(
          cm.w('full'),
          cm.stack(6),
          cm.maxW('xl'),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          'ambient-shadow',
          cm.sp('p', 10),
        )}
        aria-label={t('botCreate.formLabel', {}, { defaultValue: 'Create a new bot' })}
      >
        <div>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.fontFamily('headline'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('botCreate.heading', {}, { defaultValue: 'Create a new bot' })}
          </h1>
          <p
            className={cm.cn(cm.sp('mt', 2), cm.textColor('on-surface-variant'), cm.textSize('sm'))}
          >
            {t(
              'botCreate.subtitle',
              {},
              {
                defaultValue:
                  'Give your bot a name and a brief role description. You can refine its prompt and behaviour after creating it.',
              },
            )}
          </p>
        </div>
        <div className={cm.stack(2)}>
          <label
            htmlFor="bot-name"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('botCreate.nameLabel', {}, { defaultValue: 'Bot name' })}
          </label>
          <input
            id="bot-name"
            name="name"
            required
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t(
              'botCreate.namePlaceholder',
              {},
              { defaultValue: 'Customer support concierge' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.bgColor('surface-container-high'),
              cm.borderStyle('none'),
              cm.cornerRadius('xl'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.transition('shadow'),
            )}
          />
        </div>
        <div className={cm.stack(2)}>
          <label
            htmlFor="bot-description"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.description', {}, { defaultValue: 'Description' })}
          </label>
          <input
            id="bot-description"
            name="description"
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t(
              'botCreate.descriptionPlaceholder',
              {},
              { defaultValue: 'What is this bot for?' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.bgColor('surface-container-high'),
              cm.borderStyle('none'),
              cm.cornerRadius('xl'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.transition('shadow'),
            )}
          />
        </div>
        <div className={cm.stack(2)}>
          <label
            htmlFor="bot-welcome"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('botCreate.welcomeLabel', {}, { defaultValue: 'Welcome message' })}
          </label>
          <input
            id="bot-welcome"
            name="welcome_message"
            maxLength={1000}
            value={welcomeMessage}
            onChange={(e) => setWelcomeMessage(e.target.value)}
            className={cm.cn(
              cm.w('full'),
              cm.bgColor('surface-container-high'),
              cm.borderStyle('none'),
              cm.cornerRadius('xl'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.transition('shadow'),
            )}
          />
        </div>
        <div className={cm.stack(2)}>
          <label
            htmlFor="bot-system-prompt"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('botCreate.systemPromptLabel', {}, { defaultValue: 'System prompt' })}
          </label>
          <textarea
            id="bot-system-prompt"
            name="system_prompt"
            rows={4}
            maxLength={10000}
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            className={cm.cn(
              cm.w('full'),
              cm.bgColor('surface-container-high'),
              cm.borderStyle('none'),
              cm.cornerRadius('xl'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.transition('shadow'),
            )}
          />
        </div>
        {error && (
          <p role="alert" className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting || !name.trim()}
          className={cm.cn(
            cm.w('full'),
            cm.fontWeight('bold'),
            'btn-gradient',
            cm.textColor('on-primary'),
            cm.sp('py', 3),
            cm.cornerRadius('xl'),
            cm.textSize('base'),
            cm.shadow('md'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          {submitting
            ? t('botCreate.submitting', {}, { defaultValue: 'Creating bot…' })
            : t('botCreate.submit', {}, { defaultValue: 'Create bot' })}
        </button>
      </form>
    </main>
  )
}

function BotEditor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [loadError, setLoadError] = useState<string | null>(null)
  const [botName, setBotName] = useState<string | undefined>(undefined)

  // The /bots/new route uses this same component. We branch early so users
  // arriving at /bots/new always see a real creation form (and the POST
  // that backs it) rather than the visual flow canvas with no save path.
  const isCreating = !id || id === 'new'

  useEffect(() => {
    if (isCreating) return
    let active = true
    http
      .get(`/api/bots/${id}`)
      .then((res) => {
        if (!active) return
        setLoadError(null)
        const body = (res as { data?: unknown })?.data ?? res
        const name = (body as { name?: string } | null)?.name
        if (typeof name === 'string' && name) setBotName(name)
      })
      .catch(() => {
        if (active)
          setLoadError(t('botEditor.loadError', {}, { defaultValue: 'Failed to load bot' }))
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isCreating])

  if (isCreating) {
    return <CreateBotForm />
  }

  // The former BotEditorTopBar, folded into the shared shell's top bar:
  // bot name in the leading slot, Test/Deploy + bot settings + user menu in
  // actions. The editor canvas fills the content column (h-screen, internal
  // overflow) exactly as before.
  const shellLeading = (
    <h1
      className={cm.cn(
        cm.fontWeight('bold'),
        cm.textSize('lg'),
        cm.textColor('on-surface'),
        cm.textTruncate,
      )}
    >
      {botName ?? t('botEditorTopBar.untitledBot', {}, { defaultValue: 'Untitled bot' })}
    </h1>
  )
  const shellActions = (
    <>
      <Link
        className={cm.cn(
          cm.textColor('foreground-tertiary'),
          cm.when({ dark: true }).textColor('outline-variant'),
          cm.when({ on: 'hover' }).textColor('indigo-300'),
          cm.when({ dark: true, on: 'hover' }).textColor({ var: '--mol-color-primary-light' }),
          cm.transition('all'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
        )}
        to={`/test-chat?botId=${id}`}
      >
        <span
          className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
          data-icon="play_circle"
        >
          play_circle
        </span>
        {t('botEditorTopBar.test', {}, { defaultValue: 'Test' })}
      </Link>
      <Link
        className={cm.cn(
          cm.bgColor('primary'),
          cm.sp('px', 5),
          cm.sp('py', 1.5),
          cm.cornerRadius('lg'),
          cm.textColor('on-primary'),
          cm.fontWeight('semibold'),
          cm.when({ on: 'hover' }).opacity(90),
          cm.when({ on: 'active' }).opacity(80),
          cm.transition('all'),
        )}
        to={`/bots/${id}/deploy`}
      >
        {t('botEditorTopBar.deploy', {}, { defaultValue: 'Deploy' })}
      </Link>
      <button
        type="button"
        aria-label={t('botEditorTopBar.botSettings', {}, { defaultValue: 'Bot settings' })}
        className={cm.cn(
          cm.cursorPointer,
          cm.iconGlyphFont,
          cm.when({ on: 'hover' }).textColor('indigo-300'),
          cm.transition('colors'),
        )}
        data-icon="settings"
        onClick={() => navigate(`/bots/${id}/settings`)}
      >
        settings
      </button>
      <UserMenu />
    </>
  )

  return (
    <AppShell
      className={cm.cn(
        'dark',
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
        cm.when({ part: 'selection' }).bgColor('primary', 30),
        cm.antialiased,
        cm.overflow('hidden'),
      )}
      leading={shellLeading}
      actions={shellActions}
      contentClassName={cm.cn(cm.h('screen'), cm.overflow('hidden'))}
    >
      <main
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.flex1,
          cm.position('relative'),
          cm.h('full'),
        )}
      >
        {/* Workspace Content: Canvas + Right Panel */}
        <div className={cm.cn(cm.flex(), cm.flex1, cm.overflow('hidden'))}>
          {/* Main Canvas (Visual Flow Editor) */}
          <BotEditorCanvas />
          {/* Right Panel (Node Properties) */}
          <BotEditorNodePropertiesPanel />
        </div>
        {loadError && (
          <div
            role="alert"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', 4),
              cm.offset('right', 4),
              cm.maxW('xs'),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.cornerRadius('default'),
              cm.textSize('sm'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.shadow(),
            )}
          >
            {loadError}
          </div>
        )}
      </main>
      {/* Floating AI Pulse Indicator (Center Bottom) */}
      <AiFlowPulseIndicator />
    </AppShell>
  )
}

export default BotEditor
export { BotEditor, BotEditor as BotEditorPage }
