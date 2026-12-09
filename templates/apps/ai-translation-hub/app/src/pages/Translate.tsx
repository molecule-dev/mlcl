import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { LanguagePairBadge } from '../components/LanguagePairBadge.js'
import { ProjectStatusPill } from '../components/ProjectStatusPill.js'
import { SafeLink } from '../components/SafeLink.js'
import { type Segment, SegmentRow, type SegmentStatus } from '../components/SegmentRow.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface TranslateProject {
  id: string
  name: string
  source_lang: string
  target_langs?: string[] | string
  status: 'draft' | 'in_progress' | 'in_review' | 'review' | 'approved' | 'completed' | 'pending'
  due_date?: string | null
  segments?: ApiSegmentRow[]
  stats?: {
    total: number
    approved: number
    needs_review: number
    draft: number
    untranslated: number
  }
}

interface ApiSegmentRow {
  id?: unknown
  source_text?: unknown
  target_text?: unknown
  source_lang?: unknown
  target_lang?: unknown
  status?: unknown
  position?: unknown
  machine_translation?: unknown
}

interface TmMatch {
  id: string
  value: number
  source: string
  target: string
}

interface GlossaryEntry {
  id: string
  source_term: string
  target_term: string
  approved: boolean
}

const ALLOWED_STATUS: SegmentStatus[] = [
  'untranslated',
  'draft',
  'machine',
  'in_review',
  'needs_review',
  'needs_revision',
  'approved',
]
function normaliseStatus(raw: unknown): SegmentStatus {
  const s = String(raw ?? '').toLowerCase()
  return (ALLOWED_STATUS as string[]).includes(s) ? (s as SegmentStatus) : 'untranslated'
}

const STATUS_TO_DB: Record<SegmentStatus, 'untranslated' | 'draft' | 'needs_review' | 'approved'> =
  {
    untranslated: 'untranslated',
    draft: 'draft',
    machine: 'draft',
    in_review: 'needs_review',
    needs_review: 'needs_review',
    needs_revision: 'needs_review',
    approved: 'approved',
  }

function adaptSegment(row: ApiSegmentRow, idx: number): Segment {
  const target = String(row.target_text ?? '')
  const machine = typeof row.machine_translation === 'string' ? row.machine_translation : ''
  return {
    id: String(row.id ?? `s_${idx}`),
    number: typeof row.position === 'number' ? row.position + 1 : idx + 1,
    source: String(row.source_text ?? ''),
    target: target || machine,
    status: normaliseStatus(row.status),
    confidence: target ? 90 : 60,
  }
}

export function Translate() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [project, setProject] = useState<TranslateProject | null>(null)
  const [segments, setSegments] = useState<ReadonlyArray<Segment>>([])
  const [tmMatches, setTmMatches] = useState<ReadonlyArray<TmMatch>>([])
  const [glossaryEntries, setGlossaryEntries] = useState<ReadonlyArray<GlossaryEntry>>([])
  const [activeId, setActiveId] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exportStatus, setExportStatus] = useState<string | null>(null)
  const [actionStatus, setActionStatus] = useState<string | null>(null)
  const [aiSuggesting, setAiSuggesting] = useState(false)
  const [mtRunning, setMtRunning] = useState(false)
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      id ? http.get(`/projects/${encodeURIComponent(id)}`) : http.get('/projects'),
      http.get(id ? `/segments?project_id=${encodeURIComponent(id)}` : '/segments'),
      http.get('/memory'),
      http.get('/glossary'),
    ])
      .then(([pRes, sRes, tmRes, gRes]) => {
        if (cancelled) return
        const single = unwrapSingle<TranslateProject>(pRes)
        if (single) setProject(single)
        else {
          const list = unwrapList<TranslateProject>(pRes)
          setProject(list[0] ?? null)
        }
        const apiSegments = unwrapList<ApiSegmentRow>(sRes)
        const adapted = apiSegments.map((s, i) => adaptSegment(s, i))
        setSegments(adapted)
        if (adapted.length > 0) setActiveId(adapted[0].id)
        const tmList = unwrapList<Record<string, unknown>>(tmRes).slice(0, 6)
        setTmMatches(
          tmList.map((m, i) => ({
            id: String(m.id ?? `tm_${i}`),
            value: 100,
            source: String(m.source_text ?? ''),
            target: String(m.target_text ?? ''),
          })),
        )
        const glossList = unwrapList<Record<string, unknown>>(gRes).slice(0, 8)
        setGlossaryEntries(
          glossList.map((g, i) => ({
            id: String(g.id ?? `g_${i}`),
            source_term: String(g.source_term ?? ''),
            target_term: String(g.target_term ?? ''),
            approved: g.notes != null,
          })),
        )
      })
      .catch(() => {
        if (!cancelled)
          setError(t('translate.loadError', {}, { defaultValue: 'Failed to load project.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, http, t])

  const active = useMemo(() => segments.find((s) => s.id === activeId), [segments, activeId])

  const totalSegments = segments.length
  const approvedSegments = segments.filter((s) => s.status === 'approved').length

  const projectTargetLang = useMemo(() => {
    const list = Array.isArray(project?.target_langs) ? project.target_langs : []
    return typeof list[0] === 'string' ? list[0] : 'ES'
  }, [project])
  const projectSourceLang = useMemo(() => {
    return (project?.source_lang ? String(project.source_lang) : 'EN').toUpperCase()
  }, [project])

  // Persist a segment edit to the backend.
  const handleCommitTarget = async (segId: string, newTarget: string) => {
    const prev = segments.find((s) => s.id === segId)
    if (!prev) return
    const nextStatus: SegmentStatus =
      newTarget.trim().length === 0
        ? 'untranslated'
        : prev.status === 'untranslated'
          ? 'draft'
          : prev.status
    setSegments((curr) =>
      curr.map((s) => (s.id === segId ? { ...s, target: newTarget, status: nextStatus } : s)),
    )
    try {
      await http.put(`/segments/${encodeURIComponent(segId)}`, {
        target_text: newTarget,
        status: STATUS_TO_DB[nextStatus],
      })
      // Domain event: a segment translation was persisted (success point).
      void track({
        name: 'translation.saved',
        properties: {
          segment_id: segId,
          project_id: project?.id ?? null,
          status: nextStatus,
        },
      })
      setActionStatus(t('common.savedPeriod', {}, { defaultValue: 'Saved.' }))
    } catch (_error) {
      // Segment save failed — revert optimistic update and surface the error.
      setSegments((curr) => curr.map((s) => (s.id === segId ? prev : s)))
      setActionStatus(t('common.saveFailed', {}, { defaultValue: 'Save failed.' }))
    }
  }

  // Commit a workflow status change against the backend.
  const setStatus = async (newStatus: SegmentStatus) => {
    if (!active) return
    const prev = active
    const dbStatus = STATUS_TO_DB[newStatus]
    setSegments((curr) => curr.map((s) => (s.id === prev.id ? { ...s, status: newStatus } : s)))
    try {
      await http.put(`/segments/${encodeURIComponent(prev.id)}`, { status: dbStatus })
      // Domain event: workflow transitions (approved / review requested / flagged).
      void track({
        name:
          newStatus === 'approved'
            ? 'translation.approved'
            : newStatus === 'needs_review' || newStatus === 'in_review'
              ? 'review.requested'
              : 'translation.flagged',
        properties: {
          segment_id: prev.id,
          project_id: project?.id ?? null,
          status: newStatus,
        },
      })
      setActionStatus(
        t(
          'translate.statusUpdated',
          { number: prev.number },
          { defaultValue: 'Segment {{number}} updated.' },
        ),
      )
    } catch (_error) {
      // Status update failed — revert optimistic update and surface the error.
      setSegments((curr) => curr.map((s) => (s.id === prev.id ? prev : s)))
      setActionStatus(
        t('translate.statusUpdateFailed', {}, { defaultValue: 'Could not update segment status.' }),
      )
    }
  }

  const handleApprove = () => {
    void setStatus('approved')
  }
  const handleRequestReview = () => {
    void setStatus('needs_review')
  }
  const handleFlag = () => {
    void setStatus('needs_revision')
  }

  const handleInsertTm = async (matchId: string) => {
    if (!active) return
    const m = tmMatches.find((x) => x.id === matchId)
    if (!m) return
    await handleCommitTarget(active.id, m.target)
    setActionStatus(
      t('translate.tmInsertedStatus', {}, { defaultValue: 'Inserted from translation memory.' }),
    )
  }

  const handleMachineTranslate = async () => {
    if (!active) return
    setMtRunning(true)
    setActionStatus(null)
    try {
      const res = await http.post('/translations/translate', {
        text: active.source,
        source_lang: projectSourceLang,
        target_lang: projectTargetLang.toUpperCase(),
      })
      const body = res as { data?: { target_text?: string }; target_text?: string }
      const proposed = body.data?.target_text ?? body.target_text ?? ''
      if (!proposed) {
        setActionStatus(
          t('translate.mtFailed', {}, { defaultValue: 'Machine translation failed.' }),
        )
        return
      }
      await handleCommitTarget(active.id, proposed)
      // Domain event: a machine translation was produced + inserted.
      void track({
        name: 'translation.created',
        properties: {
          segment_id: active.id,
          project_id: project?.id ?? null,
          source_lang: projectSourceLang,
          target_lang: projectTargetLang.toUpperCase(),
        },
      })
      setActionStatus(
        t('translate.mtInserted', {}, { defaultValue: 'Machine translation inserted.' }),
      )
    } catch (_error) {
      // Machine translation request failed — surface the error message to the user.
      setActionStatus(t('translate.mtFailed', {}, { defaultValue: 'Machine translation failed.' }))
    } finally {
      setMtRunning(false)
    }
  }

  const handleSuggest = async () => {
    if (!active) return
    setAiSuggesting(true)
    setAiSuggestion(null)
    setActionStatus(null)
    try {
      const res = await http.post('/translations/suggest', {
        source_text: active.source,
        current_translation: active.target,
        source_lang: projectSourceLang,
        target_lang: projectTargetLang.toUpperCase(),
      })
      const body = res as { data?: { suggestion?: string }; suggestion?: string }
      const suggestion = body.data?.suggestion ?? body.suggestion ?? ''
      if (!suggestion) {
        setActionStatus(t('translate.suggestFailed', {}, { defaultValue: 'No AI suggestion.' }))
        return
      }
      setAiSuggestion(suggestion)
    } catch (_error) {
      // AI suggest request failed — surface the error message to the user.
      setActionStatus(t('translate.suggestFailed', {}, { defaultValue: 'AI suggestion failed.' }))
    } finally {
      setAiSuggesting(false)
    }
  }

  const handleApplySuggestion = async () => {
    if (!active || !aiSuggestion) return
    await handleCommitTarget(active.id, aiSuggestion)
    setAiSuggestion(null)
  }

  // Real export — hits GET /api/projects/:id/export and downloads the CSV.
  // Auth rides the httpOnly session cookie (same-origin fetch); never read
  // tokens out of localStorage for an Authorization header — that is the
  // XSS-exfiltration anti-pattern the platform's auth model exists to avoid.
  const handleExport = async () => {
    if (!project?.id) return
    setExportStatus(t('translate.exportStarting', {}, { defaultValue: 'Starting export…' }))
    try {
      const url = `/api/projects/${encodeURIComponent(String(project.id))}/export`
      const resp = await fetch(url)
      if (!resp.ok) {
        setExportStatus(t('translate.exportFailed', {}, { defaultValue: 'Export failed.' }))
        return
      }
      const blob = await resp.blob()
      const objectUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = objectUrl
      a.download = `${String(project.name ?? 'project')}-segments.csv`
      a.rel = 'noopener'
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      setExportStatus(
        t('translate.exportReady', {}, { defaultValue: 'Export ready — file downloaded.' }),
      )
    } catch (_error) {
      // Export request failed — surface the error message to the user.
      setExportStatus(t('translate.exportFailed', {}, { defaultValue: 'Export failed.' }))
    }
  }

  const projectStatus = (() => {
    const raw = project?.status ?? 'in_progress'
    if (raw === 'in_progress' || raw === 'in_review' || raw === 'approved' || raw === 'pending')
      return raw
    if (raw === 'review') return 'in_review' as const
    if (raw === 'completed') return 'approved' as const
    return 'in_progress' as const
  })()

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('surface-container-high', undefined, 40),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(20),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          <SafeLink
            to="/projects"
            aria-label={t('translate.back', {}, { defaultValue: 'Back to projects' })}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(9),
              cm.h(9),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} aria-hidden="true">
              arrow_back
            </span>
          </SafeLink>
          <div className={cm.flex({ direction: 'col' })}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('translate.eyebrow', {}, { defaultValue: 'Translation editor' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-background'),
              )}
            >
              {project?.name ?? t('translate.untitled', {}, { defaultValue: 'Untitled project' })}
            </h1>
          </div>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
          {project && (
            <LanguagePairBadge
              source={project.source_lang ?? 'en'}
              target={projectTargetLang.toLowerCase()}
            />
          )}
          {project && <ProjectStatusPill status={projectStatus} />}
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'translate.progress',
              { done: approvedSegments, total: totalSegments },
              { defaultValue: '{{done}} / {{total}} segments approved' },
            )}
          </span>
          <button
            data-mol-id="translate-export"
            onClick={() => {
              void handleExport()
            }}
            type="button"
            disabled={!project?.id}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.textColor('on-primary'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.shadow('sm'),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              file_download
            </span>
            {t('common.export', {}, { defaultValue: 'Export' })}
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('mx', 8),
            cm.sp('mt', 4),
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </div>
      )}

      {exportStatus && (
        <div
          role="status"
          data-mol-id="translate-export-status"
          className={cm.cn(
            cm.sp('mx', 8),
            cm.sp('mt', 4),
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor('primary-fixed', 40),
            cm.textColor('on-primary-fixed'),
            cm.textSize('sm'),
          )}
        >
          {exportStatus}
        </div>
      )}

      {loading && (
        <p
          className={cm.cn(
            cm.sp('mx', 8),
            cm.sp('mt', 4),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('translate.loading', {}, { defaultValue: 'Loading project…' })}
        </p>
      )}

      {!loading && segments.length === 0 && !error && (
        <div
          className={cm.cn(
            cm.sp('mx', 8),
            cm.sp('mt', 4),
            cm.flex({ direction: 'col', gap: 'sm' }),
          )}
        >
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'translate.empty',
              {},
              { defaultValue: 'No segments yet — add a source segment to start translating.' },
            )}
          </p>
          {project?.id && (
            <AddSegmentForm
              projectId={String(project.id)}
              targetLang={projectTargetLang.toUpperCase()}
              sourceLang={(project?.source_lang ?? 'EN').toString().toUpperCase()}
              onAdded={(seg) => {
                const adapted = adaptSegment(seg, 0)
                setSegments([adapted])
                setActiveId(adapted.id)
              }}
            />
          )}
        </div>
      )}

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.sp('p', 8),
          cm.gridColumns(1),
          cm.when({ from: 'xl' }).gridColumns(12),
          cm.alignItems('start'),
        )}
      >
        <section
          className={cm.cn(
            cm.when({ from: 'xl' }).columnSpan(8),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius({ rem: 1.25 }),
            cm.borderWidth(),
            cm.borderColor('surface-container', undefined, 50),
            cm.shadow('sm'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 6),
              cm.sp('py', 4),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('surface-container-high', undefined, 50),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('translate.segmentsHeading', {}, { defaultValue: 'Segments' })}
            </h2>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {segments.length} {t('translate.shown', {}, { defaultValue: 'shown' })}
            </span>
          </div>
          <div>
            {segments.map((s) => (
              <SegmentRow
                key={s.id}
                segment={s}
                active={s.id === activeId}
                onSelect={setActiveId}
                onCommit={handleCommitTarget}
              />
            ))}
            {project?.id && segments.length > 0 && (
              <AddSegmentForm
                projectId={String(project.id)}
                targetLang={projectTargetLang.toUpperCase()}
                sourceLang={(project?.source_lang ?? 'EN').toString().toUpperCase()}
                onAdded={(seg) => {
                  setSegments((curr) => {
                    const adapted = adaptSegment(seg, curr.length)
                    return [...curr, adapted]
                  })
                  setActiveId(String(seg.id ?? ''))
                }}
              />
            )}
          </div>
        </section>

        <aside
          className={cm.cn(
            cm.when({ from: 'xl' }).columnSpan(4),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(6),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius({ rem: 1.25 }),
              cm.borderWidth(),
              cm.borderColor('surface-container', undefined, 50),
              cm.shadow('sm'),
            )}
          >
            <h3
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('mb', 4),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 18 }),
                  cm.textColor('primary'),
                )}
                aria-hidden="true"
              >
                storage
              </span>
              {t('translate.tmHeading', {}, { defaultValue: 'TM matches' })}
            </h3>
            <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
              {!loading && tmMatches.length === 0 ? (
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t('translate.tmEmpty', {}, { defaultValue: 'No memory matches yet.' })}
                </p>
              ) : (
                tmMatches.map((m) => {
                  const tone =
                    m.value >= 95
                      ? cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
                      : m.value >= 75
                        ? cm.cn(cm.bgColor('warning-light'), cm.textColor('warning'))
                        : cm.cn(cm.bgColor('tertiary-container', 15), cm.textColor('tertiary'))
                  return (
                    <div
                      key={m.id}
                      className={cm.cn(
                        cm.sp('p', 3),
                        cm.bgColor('surface-container-low'),
                        cm.cornerRadius('lg'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'between' }),
                          cm.sp('mb', 2),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.display('inline-flex'),
                            cm.alignItems('center'),
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('full'),
                            cm.textSize({ px: 11 }),
                            cm.fontFamily('mono'),
                            tone,
                          )}
                        >
                          {m.value}%
                        </span>
                        <button
                          disabled={!active}
                          onClick={() => {
                            void handleInsertTm(m.id)
                          }}
                          type="button"
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.textColor('primary'),
                            cm.when({ on: 'hover' }).textDecoration('underline'),
                          )}
                        >
                          {t('translate.tmInsert', {}, { defaultValue: 'Insert' })}
                        </button>
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          'font-serif-content',
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {m.source}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          'font-serif-content',
                          cm.textColor('on-surface'),
                          cm.sp('mt', 1),
                        )}
                      >
                        {m.target}
                      </p>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius({ rem: 1.25 }),
              cm.borderWidth(),
              cm.borderColor('surface-container', undefined, 50),
              cm.shadow('sm'),
            )}
          >
            <h3
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('mb', 4),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 18 }),
                  cm.textColor('primary'),
                )}
                aria-hidden="true"
              >
                menu_book
              </span>
              {t('translate.glossaryHeading', {}, { defaultValue: 'Glossary terms' })}
            </h3>
            <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
              {!loading && glossaryEntries.length === 0 ? (
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t('translate.glossaryEmpty', {}, { defaultValue: 'No glossary terms yet.' })}
                </p>
              ) : (
                glossaryEntries.map((g) => (
                  <div
                    key={g.id}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('p', 3),
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('lg'),
                    )}
                  >
                    <div className={cm.flex({ direction: 'col' })}>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.fontWeight('bold'),
                          cm.textColor('primary'),
                        )}
                      >
                        {g.source_term}
                      </span>
                      <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                        {g.target_term}
                      </span>
                    </div>
                    {g.approved && (
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'xs' }),
                          cm.textSize('xs'),
                          cm.textColor('success'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                          aria-hidden="true"
                        >
                          check_circle
                        </span>
                        {t('translate.glossaryApproved', {}, { defaultValue: 'Approved' })}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {active && (
            <div
              className={cm.cn(
                cm.sp('p', 5),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius({ rem: 1.25 }),
                cm.borderWidth(),
                cm.borderColor('surface-container', undefined, 50),
                cm.shadow('sm'),
              )}
            >
              <h3
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('mb', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 18 }),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  bolt
                </span>
                {t(
                  'translate.activeHeading',
                  { number: active.number },
                  { defaultValue: 'Segment {{number}} actions' },
                )}
              </h3>
              {actionStatus && (
                <p
                  role="status"
                  data-mol-id="translate-action-status"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mb', 3),
                    cm.textColor('primary'),
                    cm.fontWeight('medium'),
                  )}
                >
                  {actionStatus}
                </p>
              )}
              <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
                <button
                  data-mol-id="translate-machine"
                  onClick={() => {
                    void handleMachineTranslate()
                  }}
                  type="button"
                  disabled={mtRunning}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  {mtRunning
                    ? t('translate.mtRunning', {}, { defaultValue: 'Translating…' })
                    : t(
                        'translate.machineTranslate',
                        {},
                        { defaultValue: 'Machine translate (DeepL)' },
                      )}
                </button>
                <button
                  data-mol-id="translate-suggest"
                  onClick={() => {
                    void handleSuggest()
                  }}
                  type="button"
                  disabled={aiSuggesting}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  {aiSuggesting
                    ? t('translate.suggesting', {}, { defaultValue: 'Asking AI…' })
                    : t('translate.suggest', {}, { defaultValue: 'AI suggest review' })}
                </button>
                {aiSuggestion && (
                  <div
                    data-mol-id="translate-ai-suggestion"
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('success-light'),
                      cm.textColor('on-surface'),
                      cm.textSize('sm'),
                      'font-serif-content',
                      cm.borderWidth(),
                      cm.borderColor('success-light'),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.sp('mb', 1),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.fontWeight('bold'),
                        cm.textColor('success'),
                      )}
                    >
                      {t('translate.aiProposal', {}, { defaultValue: 'AI proposes' })}
                    </p>
                    <p>{aiSuggestion}</p>
                    <button
                      onClick={() => {
                        void handleApplySuggestion()
                      }}
                      type="button"
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.sp('mt', 2),
                        cm.fontWeight('bold'),
                        cm.textColor('success'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      {t('translate.applySuggestion', {}, { defaultValue: 'Apply' })}
                    </button>
                  </div>
                )}
                <button
                  data-mol-id="translate-approve"
                  onClick={handleApprove}
                  type="button"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.cornerRadius('lg'),
                    cm.textColor('on-primary'),
                    cm.bgColor('primary'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                >
                  {t('translate.approve', {}, { defaultValue: 'Approve translation' })}
                </button>
                <button
                  data-mol-id="translate-request-review"
                  onClick={handleRequestReview}
                  type="button"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  {t('translate.requestReview', {}, { defaultValue: 'Request review' })}
                </button>
                <button
                  data-mol-id="translate-flag"
                  onClick={handleFlag}
                  type="button"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.cornerRadius('lg'),
                    cm.textColor('tertiary'),
                    cm.when({ on: 'hover' }).bgColor('tertiary-container', 15),
                    cm.transition('colors'),
                  )}
                >
                  {t('translate.flag', {}, { defaultValue: 'Flag for revision' })}
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

interface AddSegmentFormProps {
  projectId: string
  sourceLang: string
  targetLang: string
  onAdded: (seg: {
    id?: string
    source_text?: string
    target_text?: string
    status?: string
    position?: number
    source_lang?: string
    target_lang?: string
  }) => void
}

function AddSegmentForm({ projectId, sourceLang, targetLang, onAdded }: AddSegmentFormProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    setError(null)
    try {
      const res = await http.post('/segments', {
        project_id: projectId,
        source_text: text,
        source_lang: sourceLang,
        target_lang: targetLang,
        position: 0,
      })
      const body = res as unknown as { data?: Record<string, unknown> } & Record<string, unknown>
      const seg = (body.data ?? body) as Record<string, unknown>
      onAdded({
        id: seg.id ? String(seg.id) : undefined,
        source_text: seg.source_text ? String(seg.source_text) : undefined,
        target_text: seg.target_text ? String(seg.target_text) : '',
        status: seg.status ? String(seg.status) : 'untranslated',
        position: typeof seg.position === 'number' ? seg.position : 0,
        source_lang: seg.source_lang ? String(seg.source_lang) : sourceLang,
        target_lang: seg.target_lang ? String(seg.target_lang) : targetLang,
      })
      setText('')
    } catch (_error) {
      // Add segment request failed — surface the error message to the user.
      setError(t('translate.addSegmentFailed', {}, { defaultValue: 'Failed to add segment.' }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={handleAdd}
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'sm' }),
        cm.sp('p', 4),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('surface-container', undefined, 50),
      )}
    >
      <label
        htmlFor="add-segment-source"
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('translate.addSegment', {}, { defaultValue: 'Add a source segment' })}
      </label>
      <textarea
        id="add-segment-source"
        data-mol-id="add-segment-source"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t(
          'translate.addSegmentPlaceholder',
          {},
          { defaultValue: 'Paste source text…' },
        )}
        rows={3}
        className={cm.cn(
          cm.w('full'),
          cm.sp('px', 4),
          cm.sp('py', 2),
          cm.cornerRadius('lg'),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(0),
          cm.when({ on: 'focus' }).ring(2),
          cm.when({ on: 'focus' }).ringColor('primary', 30),
          cm.when({ on: 'focus' }).outline('none'),
          'font-serif-content',
        )}
      />
      {error && (
        <p role="alert" className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}>
          {error}
        </p>
      )}
      <button
        type="submit"
        data-mol-id="add-segment-submit"
        disabled={!text.trim() || busy}
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 2),
          cm.fontWeight('semibold'),
          cm.textSize('sm'),
          cm.alignSelf('start'),
          cm.cornerRadius('full'),
          cm.textColor('on-primary'),
          cm.bgColor('primary'),
          cm.when({ on: 'hover' }).opacity(90),
          cm.when({ on: 'disabled' }).opacity(60),
        )}
      >
        {busy
          ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
          : t('translate.addSegmentSubmit', {}, { defaultValue: 'Add segment' })}
      </button>
    </form>
  )
}

export default Translate
export { Translate as TranslatePage }
