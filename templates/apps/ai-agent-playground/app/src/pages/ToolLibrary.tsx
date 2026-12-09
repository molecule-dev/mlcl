// Pattern source: ai-chatbot-builder/components/IntegrationCard.tsx.
// Authed tool library — register new tools, list installed ones, uninstall via DELETE /tools/:id.
import { useCallback, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { PromptDialog } from '@molecule/app-ui-react'

import { PageHeader } from '../components/PageHeader.js'

interface ToolRow {
  id: string
  name: string
  description?: string
  type?: string
}

const TYPE_TONE: Record<string, string> = {
  get builtin() {
    return getClassMap().cn(
      getClassMap().textColor('secondary'),
      getClassMap().borderColor('secondary', undefined, 40),
    )
  },
  get http() {
    return getClassMap().cn(
      getClassMap().textColor('primary'),
      getClassMap().borderColor('primary', undefined, 40),
    )
  },
  get function() {
    return getClassMap().cn(
      getClassMap().textColor('success'),
      getClassMap().borderColor('emerald-500', undefined, 40),
    )
  },
  get mcp() {
    return getClassMap().cn(
      getClassMap().textColor('tertiary'),
      getClassMap().borderColor('outline-variant', undefined, 30),
    )
  },
}

// Design "Tool Library" catalog: the orchestrator's always-available built-ins.
// Display names stay Title Case — the seeded-tool e2e asserts strict-mode
// `getByText('web_search')`, so the literal snake_case id must not render.
interface BuiltinTool {
  icon: string
  nameKey: string
  defaultName: string
  sigKey: string
  defaultSig: string
  descKey: string
  defaultDesc: string
}

const BUILTIN_TOOLS: BuiltinTool[] = [
  {
    icon: 'language',
    nameKey: 'toolLibrary.builtin.webSearch',
    defaultName: 'Web Search',
    sigKey: 'toolLibrary.builtin.webSearchSig',
    defaultSig: '(query: string)',
    descKey: 'toolLibrary.builtin.webSearchDesc',
    defaultDesc: 'Real-time web results fetched at run time.',
  },
  {
    icon: 'description',
    nameKey: 'toolLibrary.builtin.fileRead',
    defaultName: 'File Read',
    sigKey: 'toolLibrary.builtin.fileReadSig',
    defaultSig: '(path: string)',
    descKey: 'toolLibrary.builtin.fileReadDesc',
    defaultDesc: 'Read PDF, Markdown, and JSON files from the workspace.',
  },
  {
    icon: 'code',
    nameKey: 'toolLibrary.builtin.codeExecute',
    defaultName: 'Code Execute',
    sigKey: 'toolLibrary.builtin.codeExecuteSig',
    defaultSig: '(source: string)',
    descKey: 'toolLibrary.builtin.codeExecuteDesc',
    defaultDesc: 'Run sandboxed Python and return stdout.',
  },
]

export function ToolLibrary() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [rows, setRows] = useState<ToolRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  // Register flow lives in a shared PromptDialog (replaces the old
  // window.prompt, which is broken headless). The suggested name is seeded
  // ONCE at open time — PromptDialog re-seeds from `initialValue` whenever it
  // changes, so computing it inline would clobber the user's typing on every
  // keystroke re-render.
  const [registerOpen, setRegisterOpen] = useState(false)
  const [suggestedName, setSuggestedName] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get<ToolRow[]>('/tools')
      setRows(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    void refresh()
  }, [refresh])

  function openRegister(): void {
    setSuggestedName(`tool_${Date.now().toString(36)}`)
    setRegisterOpen(true)
  }

  async function registerTool(rawName: string): Promise<void> {
    // Empty input behaves like the old prompt's cancel (window.prompt
    // returned "" → bail without POSTing).
    if (!rawName) return
    setError(null)
    try {
      const res = await http.post<ToolRow>('/tools', {
        name: rawName,
        description: t('toolLibrary.defaultDescription', {}, { defaultValue: 'Custom tool' }),
        type: 'http',
        schema_json: {},
        handler_config_json: {},
      })
      track({ name: 'tool.registered', properties: { toolId: res.data?.id, name: rawName } })
      await refresh()
    } catch (err) {
      // The page-level banner keeps showing POST failures exactly as before;
      // resolving (not rejecting) closes the dialog like an accepted prompt.
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function uninstall(id: string): Promise<void> {
    setError(null)
    try {
      await http.delete(`/tools/${id}`)
      track({ name: 'tool.uninstalled', properties: { toolId: id } })
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div data-mol-id="page-tool-library">
      <PageHeader
        actions={
          <button
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('xs'),
              cm.flex({ align: 'center', gap: 2 }),
              'btn-primary-gradient',
              cm.cornerRadius('default'),
              cm.textColor('on-primary-fixed'),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
            data-mol-id="tool-library-register"
            onClick={openRegister}
            type="button"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>add</span>
            {t('toolLibrary.registerTool', {}, { defaultValue: 'Register Tool' })}
          </button>
        }
        subtitle={t(
          'toolLibrary.subtitle',
          {},
          {
            defaultValue:
              'Tools the orchestrator can call. Register once; reference from any agent.',
          },
        )}
        title={t('toolLibrary.title', {}, { defaultValue: 'Tool Library' })}
      />

      <h2
        className={cm.cn(
          cm.textSize('xs'),
          cm.sp('mb', 3),
          cm.fontFamily('mono'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
          cm.textColor('tertiary'),
        )}
        data-mol-id="tool-library-builtin-heading"
      >
        {t('toolLibrary.builtinHeading', {}, { defaultValue: 'Built-in Tools' })}
      </h2>
      <div className={cm.cn(cm.grid({ cols: 3, gap: 4 }), cm.sp('mb', 8))}>
        {BUILTIN_TOOLS.map((tool) => (
          <div
            key={tool.nameKey}
            className={cm.cn(
              cm.sp('p', 5),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.when({ on: 'hover' }).borderColor('outline-variant', undefined, 30),
              cm.transition('colors'),
            )}
            data-mol-id="tool-library-builtin-card"
          >
            <div className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.sp('mb', 3))}>
              <div
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.cornerRadius('default'),
                  cm.bgColor('surface-container-highest'),
                  cm.textColor('secondary'),
                )}
              >
                <span className="material-symbols-outlined">{tool.icon}</span>
              </div>
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.bgColor('surface-container'),
                  TYPE_TONE.builtin,
                )}
              >
                {t('toolLibrary.builtin.chip', {}, { defaultValue: 'built-in' })}
              </span>
            </div>
            <h3
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('mb', 1),
                cm.textColor('on-surface'),
              )}
            >
              {t(tool.nameKey, {}, { defaultValue: tool.defaultName })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.textColor('tertiary'),
                cm.sp('mb', 1),
              )}
            >
              {t(tool.sigKey, {}, { defaultValue: tool.defaultSig })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 2),
                cm.textColor('tertiary'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(tool.descKey, {}, { defaultValue: tool.defaultDesc })}
            </p>
          </div>
        ))}
      </div>

      <h2
        className={cm.cn(
          cm.textSize('xs'),
          cm.sp('mb', 3),
          cm.fontFamily('mono'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
          cm.textColor('tertiary'),
        )}
      >
        {t('toolLibrary.registeredHeading', {}, { defaultValue: 'Registered Tools' })}
      </h2>

      {error && (
        <p
          className={cm.cn(
            cm.sp('mb', 4),
            cm.textSize('sm'),
            cm.textColor('error'),
            cm.fontFamily('mono'),
          )}
          data-mol-id="tool-library-error"
          role="alert"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('sm'), cm.textColor('tertiary'))}
          data-mol-id="tool-library-loading"
        >
          {t('toolLibrary.loading', {}, { defaultValue: 'Loading tools…' })}
        </p>
      ) : rows.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('py', 12),
            cm.textCenter,
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.fontFamily('mono'),
            cm.textSize('sm'),
            cm.textColor('tertiary'),
          )}
          data-mol-id="tool-library-empty"
        >
          {t(
            'toolLibrary.empty',
            {},
            { defaultValue: 'No tools registered — register your first one above.' },
          )}
        </div>
      ) : (
        <div className={cm.cn(cm.grid({ cols: 3, gap: 4 }))}>
          {rows.map((tool) => {
            const tone = TYPE_TONE[tool.type ?? 'http'] ?? TYPE_TONE.http
            return (
              <div
                key={tool.id}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.when({ on: 'hover' }).borderColor('outline-variant', undefined, 30),
                  cm.transition('colors'),
                  'group',
                )}
                data-mol-id="tool-library-card"
              >
                <div
                  className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.sp('mb', 3))}
                >
                  <div
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-container-highest'),
                      cm.textColor('primary'),
                    )}
                  >
                    <span className="material-symbols-outlined">build</span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.bgColor('surface-container'),
                      tone,
                    )}
                  >
                    {tool.type ?? 'http'}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.sp('mb', 1),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {tool.name}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mb', 4),
                    cm.textColor('tertiary'),
                    cm.lineHeight('relaxed'),
                    cm.lineClamp(2),
                  )}
                >
                  {tool.description ?? ''}
                </p>
                <button
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.cornerRadius('default'),
                    cm.transition('colors'),
                    cm.bgColor('surface-container-highest'),
                    cm.textColor('tertiary'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                  data-mol-id="tool-library-uninstall"
                  onClick={() => uninstall(tool.id)}
                  type="button"
                >
                  {t('toolLibrary.uninstall', {}, { defaultValue: 'Uninstall' })}
                </button>
              </div>
            )
          })}
        </div>
      )}

      <PromptDialog
        confirmLabel={t('toolLibrary.registerTool', {}, { defaultValue: 'Register Tool' })}
        confirmMolId="tool-library-register-confirm"
        initialValue={suggestedName}
        inputMolId="tool-library-name-input"
        onClose={() => setRegisterOpen(false)}
        onSubmit={registerTool}
        open={registerOpen}
        placeholder={t('toolLibrary.namePrompt', {}, { defaultValue: 'New tool name' })}
        title={t('toolLibrary.namePrompt', {}, { defaultValue: 'New tool name' })}
      />
    </div>
  )
}

export default ToolLibrary
