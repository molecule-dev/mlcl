// Pattern source: ai-chatbot-builder/components/KnowledgeBaseSourceCard.tsx.
// Authed knowledge base management — vector index cards with chunk counts.
import { useCallback, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { PromptDialog } from '@molecule/app-ui-react'

import { PageHeader } from '../components/PageHeader.js'

interface KnowledgeBaseRow {
  id: string
  name: string
  description?: string
  embedding_model?: string
  document_count?: number
  ingested_at?: string | null
  updated_at?: string
}

function formatRelative(iso?: string | null): string {
  if (!iso) return '—'
  const ms = Date.now() - new Date(iso).getTime()
  if (ms < 60_000) return 'just now'
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m ago`
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)}h ago`
  return `${Math.floor(ms / 86_400_000)}d ago`
}

export function KnowledgeBases() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [rows, setRows] = useState<KnowledgeBaseRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  // New-index flow lives in a shared PromptDialog (replaces the old
  // window.prompt, which is broken headless). The suggested name is seeded
  // ONCE at open time — PromptDialog re-seeds from `initialValue` whenever it
  // changes, so computing it inline would clobber the user's typing on every
  // keystroke re-render.
  const [createOpen, setCreateOpen] = useState(false)
  const [suggestedName, setSuggestedName] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get<KnowledgeBaseRow[]>('/knowledge-bases')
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

  function openCreate(): void {
    setSuggestedName(`kb_${Date.now().toString(36)}`)
    setCreateOpen(true)
  }

  async function newIndex(rawName: string): Promise<void> {
    // Empty input behaves like the old prompt's cancel (window.prompt
    // returned "" → bail without POSTing).
    if (!rawName) return
    setError(null)
    try {
      const res = await http.post<KnowledgeBaseRow>('/knowledge-bases', {
        name: rawName,
        description: t('knowledgeBases.defaultDescription', {}, { defaultValue: 'Vector index' }),
      })
      track({
        name: 'knowledge_base.created',
        properties: { kbId: res.data?.id, name: rawName },
      })
      await refresh()
    } catch (err) {
      // The page-level banner keeps showing POST failures exactly as before;
      // resolving (not rejecting) closes the dialog like an accepted prompt.
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function resync(id: string): Promise<void> {
    setError(null)
    try {
      await http.put(`/knowledge-bases/${id}`, {})
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div data-mol-id="page-knowledge-bases">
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
            data-mol-id="kb-new"
            onClick={openCreate}
            type="button"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>add</span>
            {t('knowledgeBases.newIndex', {}, { defaultValue: 'New Index' })}
          </button>
        }
        subtitle={t(
          'knowledgeBases.subtitle',
          {},
          {
            defaultValue: 'Vector indexes that ground your agents. Re-sync to refresh embeddings.',
          },
        )}
        title={t('knowledgeBases.title', {}, { defaultValue: 'Knowledge Bases' })}
      />

      {error && (
        <p
          className={cm.cn(
            cm.sp('mb', 4),
            cm.textSize('sm'),
            cm.textColor('error'),
            cm.fontFamily('mono'),
          )}
          data-mol-id="kb-error"
          role="alert"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('sm'), cm.textColor('tertiary'))}
          data-mol-id="kb-loading"
        >
          {t('knowledgeBases.loading', {}, { defaultValue: 'Loading knowledge bases…' })}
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
          data-mol-id="kb-empty"
        >
          {t(
            'knowledgeBases.empty',
            {},
            { defaultValue: 'No knowledge bases yet — create one above.' },
          )}
        </div>
      ) : (
        <div className={cm.cn(cm.grid({ cols: 2, gap: 4 }))}>
          {rows.map((kb) => (
            <div
              key={kb.id}
              className={cm.cn(
                cm.sp('p', 5),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.when({ on: 'hover' }).borderColor('outline-variant', undefined, 30),
                cm.transition('colors'),
              )}
              data-mol-id="kb-card"
            >
              <div
                className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.sp('mb', 3))}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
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
                    <span className="material-symbols-outlined">storage</span>
                  </div>
                  <div>
                    <h3
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize('sm'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {kb.name}
                    </h3>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                        cm.textColor('tertiary'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.sp('mt', 1),
                        cm.display('block'),
                      )}
                    >
                      {kb.embedding_model ?? ''}
                    </span>
                  </div>
                </div>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mb', 4),
                  cm.textColor('tertiary'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {kb.description ?? ''}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('pt', 3),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('surface', undefined, 5),
                )}
              >
                <div>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface'),
                      cm.tabularNumbers,
                    )}
                  >
                    {(kb.document_count ?? 0).toLocaleString()}
                  </div>
                  <div
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textColor('tertiary'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('knowledgeBases.docs', {}, { defaultValue: 'Docs' })}
                  </div>
                </div>
                <button
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('secondary', undefined, 40),
                    cm.textColor('secondary'),
                    cm.when({ on: 'hover' }).bgColor('secondary', 10),
                    cm.transition('colors'),
                  )}
                  data-mol-id="kb-resync"
                  onClick={() => resync(kb.id)}
                  type="button"
                >
                  {t(
                    'knowledgeBases.resync',
                    { time: formatRelative(kb.ingested_at ?? kb.updated_at) },
                    { defaultValue: 'Re-sync · {{time}}' },
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <PromptDialog
        confirmLabel={t('knowledgeBases.newIndex', {}, { defaultValue: 'New Index' })}
        confirmMolId="kb-create-confirm"
        initialValue={suggestedName}
        inputMolId="kb-name-input"
        onClose={() => setCreateOpen(false)}
        onSubmit={newIndex}
        open={createOpen}
        placeholder={t(
          'knowledgeBases.namePrompt',
          {},
          { defaultValue: 'New knowledge base name' },
        )}
        title={t('knowledgeBases.namePrompt', {}, { defaultValue: 'New knowledge base name' })}
      />
    </div>
  )
}

export default KnowledgeBases
