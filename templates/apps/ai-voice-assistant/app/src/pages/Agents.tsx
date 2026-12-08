import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AgentPersonaCard } from '../components/AgentPersonaCard.js'

interface AgentRow {
  id: string
  name: string
  system_prompt: string
  voice_id: string | null
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0 || parts[0] === '') return 'AG'
  if (parts.length === 1) return (parts[0] ?? '').slice(0, 2).toUpperCase()
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase()
}

function Agents() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [agents, setAgents] = useState<AgentRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await http.get<AgentRow[]>('/agents')
        if (cancelled) return
        setAgents(Array.isArray(res.data) ? res.data : [])
      } catch (e) {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('agents.fetchError', {}, { defaultValue: 'Could not load agents.' }),
        )
        setAgents([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function handleCreate() {
    if (creating) return
    setCreating(true)
    setError(null)
    try {
      const res = await http.post<AgentRow>('/agents', {
        name: t('agents.newName', {}, { defaultValue: 'Untitled persona' }),
        system_prompt: t(
          'agents.newPrompt',
          {},
          {
            defaultValue:
              'You are a thoughtful, voice-native thinking partner. Mirror the user’s tempo.',
          },
        ),
      })
      if (res.data) {
        setAgents((prev) => [res.data, ...(prev ?? [])])
        // Domain event: a persona was created — the agent funnel's entry point.
        track({ name: 'agent.created', properties: { agentId: res.data.id } })
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : t('agents.createError', {}, { defaultValue: 'Could not create agent.' }),
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('foreground'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.sp('px', 6),
          cm.sp('py', 6),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('border'),
        )}
      >
        <div className={cm.cn(cm.flex({ direction: 'col' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textMuted,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('semibold'),
            )}
          >
            {t('agents.eyebrow', {}, { defaultValue: 'Personas' })}
          </span>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('agents.title', {}, { defaultValue: 'Choose a voice to think with.' })}
          </h1>
          <p className={cm.cn(cm.textMuted, cm.sp('mt', 1))}>
            {t(
              'agents.subtitle',
              {},
              {
                defaultValue:
                  'Each agent has its own tone, tempo, and specialty. Switch any time mid-conversation.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreate}
          disabled={creating}
          className={cm.cn(
            cm.roundedFull,
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.fontWeight('bold'),
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).opacity(90),
            cm.when({ on: 'active' }).scale(95),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
          {creating
            ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
            : t('agents.create', {}, { defaultValue: 'New persona' })}
        </button>
      </header>

      <main
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 8),
          cm.mxAuto,
          cm.w('full'),
          cm.maxW({ px: 1200 }),
        )}
      >
        {agents === null ? (
          <p className={cm.cn(cm.textMuted, cm.textSize('sm'))}>
            {t('agents.loading', {}, { defaultValue: 'Loading personas…' })}
          </p>
        ) : agents.length === 0 ? (
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.sp('py', 16),
              cm.textCenter,
            )}
          >
            <span
              className={cm.cn(
                cm.roundedFull,
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h(16),
                cm.w(16),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.textColor('foreground-tertiary'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }))}>psychology</span>
            </span>
            <p className={cm.cn(cm.fontWeight('semibold'))}>
              {t('agents.emptyTitle', {}, { defaultValue: 'No personas yet.' })}
            </p>
            <p className={cm.cn(cm.textMuted, cm.textSize('sm'))}>
              {t(
                'agents.emptyBody',
                {},
                {
                  defaultValue: 'Create one to give your conversations a distinct voice and tone.',
                },
              )}
            </p>
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'xl' }).gridColumns(3),
            )}
          >
            {agents.map((a) => (
              <AgentPersonaCard
                key={a.id}
                to={`/agents/${a.id}`}
                name={a.name}
                voice={a.voice_id ?? t('agents.noVoice', {}, { defaultValue: 'No voice set' })}
                description={
                  a.system_prompt || t('agents.noPrompt', {}, { defaultValue: 'No description.' })
                }
                capabilities={[]}
                initials={initials(a.name)}
              />
            ))}
          </div>
        )}
        {error ? (
          <p
            role="alert"
            className={cm.cn(
              cm.sp('mt', 4),
              cm.textSize('sm'),
              cm.sp('p', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('error', 15),
              cm.textColor('error'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
            )}
          >
            {error}
          </p>
        ) : null}
      </main>
    </div>
  )
}

export default Agents
export { Agents, Agents as AgentsPage }
