import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { KeyframeTimelineMini } from '../components/KeyframeTimelineMini.js'
import { ProjectCard, type ProjectSummary } from '../components/ProjectCard.js'
import { type ProjectStatus, StatusPill } from '../components/StatusPill.js'
import { VivaceWordmark } from '../components/VivaceWordmark.js'

interface ApiProject {
  id: string
  name: string
  duration?: number | string
  updated_at?: string
  created_at?: string
}

const SWATCHES = [
  'linear-gradient(135deg, #f59e0b, #ef4444)',
  'linear-gradient(135deg, #22c55e, #06b6d4)',
  'linear-gradient(135deg, #06b6d4, #22c55e)',
  'linear-gradient(135deg, #8b5cf6, #ec4899)',
]

const ICONS = ['bolt', 'view_carousel', 'bar_chart', 'auto_awesome']

type EmbedFormat = 'html' | 'react' | 'vue' | 'iframe'

const EMBED_FORMATS: Array<{ id: EmbedFormat; labelKey: string; defaultLabel: string }> = [
  { id: 'html', labelKey: 'sharePreview.embedFormatHtml', defaultLabel: 'HTML/CSS' },
  { id: 'iframe', labelKey: 'sharePreview.embedFormatIframe', defaultLabel: 'iframe' },
  { id: 'react', labelKey: 'sharePreview.embedFormatReact', defaultLabel: 'React' },
  { id: 'vue', labelKey: 'sharePreview.embedFormatVue', defaultLabel: 'Vue' },
]

function formatTimecode(durationSeconds: number): string {
  const total = Math.max(0, Math.floor(durationSeconds))
  const hh = Math.floor(total / 3600)
  const mm = Math.floor((total % 3600) / 60)
  const ss = total % 60
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}

function formatTimeAgo(iso: string | undefined): string {
  if (!iso) return ''
  const then = Date.parse(iso)
  if (Number.isNaN(then)) return ''
  const seconds = Math.floor((Date.now() - then) / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function projectStatus(p: ApiProject): ProjectStatus {
  const updated = Date.parse(String(p.updated_at ?? p.created_at ?? ''))
  if (Number.isNaN(updated)) return 'shared'
  return 'shared'
}

function toSummary(p: ApiProject, idx: number): ProjectSummary {
  const durSec = Number(p.duration ?? 0)
  return {
    id: p.id,
    name: p.name,
    duration: formatTimecode(durSec),
    lastEdited: formatTimeAgo(p.updated_at ?? p.created_at),
    status: projectStatus(p),
    swatch: SWATCHES[idx % SWATCHES.length],
    icon: ICONS[idx % ICONS.length],
  }
}

export function SharePreview() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { state, isAuthenticated } = useAuth()
  const { token } = useParams<{ token: string }>()
  const [related, setRelated] = useState<ApiProject[] | null>(null)
  const [relatedError, setRelatedError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [embedFormat, setEmbedFormat] = useState<EmbedFormat>('iframe')
  const [embedCopied, setEmbedCopied] = useState(false)

  const shareUrl = `https://vivace.io/share/${token ?? ''}`
  const embedSnippet = (() => {
    switch (embedFormat) {
      case 'html':
        return (
          `<link rel="stylesheet" href="${shareUrl}.css">\n` +
          `<div class="vivace-embed" data-share="${token ?? ''}"></div>`
        )
      case 'react':
        return (
          `import VivaceEmbed from '@vivace/embed-react'\n\n` +
          `export function Share() {\n` +
          `  return <VivaceEmbed src="${shareUrl}" autoplay={false} />\n` +
          `}`
        )
      case 'vue':
        return (
          `<script setup>\n` +
          `import { VivaceEmbed } from '@vivace/embed-vue'\n` +
          `</script>\n\n` +
          `<template>\n  <VivaceEmbed src="${shareUrl}" :autoplay="false" />\n</template>`
        )
      case 'iframe':
      default:
        return (
          `<iframe\n  src="${shareUrl}"\n  width="640" height="360"\n` +
          `  loading="lazy"\n  allow="autoplay"\n></iframe>`
        )
    }
  })()

  useEffect(() => {
    let cancelled = false
    // Public share preview must NOT hit /api/projects without auth — the
    // request would 401 and surface as a noisy console error / failed
    // resource on the public route. Gate on the auth bond's reactive state
    // (the bearer token is in-memory + httpOnly cookie, never localStorage —
    // see config.ts [M1-1]), not a localStorage key that is always absent.
    if (!state.initialized) return // wait for auth bootstrap before deciding
    if (!isAuthenticated) {
      setRelated([])
      setRelatedError(
        t('sharePreview.relatedError', {}, { defaultValue: 'Sign in to see related animations.' }),
      )
      return
    }
    http
      .get<ApiProject[]>('/api/projects')
      .then((res) => {
        if (cancelled) return
        const arr = Array.isArray(res.data) ? res.data : []
        setRelated(arr.slice(0, 3))
      })
      .catch(() => {
        if (cancelled) return
        setRelatedError(
          t(
            'sharePreview.relatedError',
            {},
            { defaultValue: 'Sign in to see related animations.' },
          ),
        )
        setRelated([])
      })
    return () => {
      cancelled = true
    }
  }, [http, t, state.initialized, isAuthenticated])

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor({ var: '--anim-background' }),
        cm.textColor({ var: '--anim-text' }),
        cm.fontFamily('body'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.h(16),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor({ var: '--anim-border' }),
          cm.bgColor({ var: '--anim-surface' }, 80),
          cm.backdropBlur('md'),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
        )}
      >
        <VivaceWordmark size="md" to="/" />
        <Link
          to="/signup"
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.gradientDirection('r'),
            cm.gradientFrom({ var: '--anim-primary' }),
            cm.gradientTo({ var: '--anim-secondary' }),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
        >
          <span>
            {t(
              'sharePreview.tryFree',
              { appName: APP_NAME },
              { defaultValue: 'Try {{appName}} free' },
            )}
          </span>
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>arrow_forward</span>
        </Link>
      </header>

      <main
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 10),
          cm.maxW({ px: 1100 }),
          cm.sp('mx', 'auto'),
          cm.w('full'),
        )}
      >
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridTemplate([{ fr: 1 }, { px: 320 }]),
            cm.gap(6),
          )}
        >
          <div className={cm.stack(6)}>
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(4),
                cm.cornerRadius('2xl'),
                cm.bgColor({ var: '--anim-surface' }),
                cm.borderWidth(),
                cm.borderColor({ var: '--anim-border' }),
              )}
            >
              <header className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 3 }))}>
                <div>
                  <p
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor({ var: '--anim-primary' }),
                    )}
                  >
                    {t('sharePreview.shared', {}, { defaultValue: '// shared via public preview' })}
                  </p>
                  <h1
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mt', 1),
                      cm.fontFamily('headline'),
                      cm.textColor({ var: '--anim-text' }),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {t(
                      'sharePreview.title',
                      { token: token ?? '' },
                      { defaultValue: 'Animation preview' },
                    )}
                  </h1>
                </div>
                <StatusPill status="shared" />
              </header>

              <div
                className={cm.cn(
                  cm.aspectRatio('video'),
                  cm.cornerRadius('xl'),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.ring(1),
                  cm.ringColor({ var: '--anim-primary' }, 40),
                  cm.shadow({
                    x: 0,
                    y: 0,
                    blur: 60,
                    spread: -10,
                    color: { var: '--anim-primary' },
                    alpha: 50,
                  }),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--anim-canvas-bg) 0%, var(--anim-surface) 100%), radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--anim-primary) 40%, transparent), transparent 60%)',
                }}
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setPlaying((v) => !v)}
                    data-mol-id="share-play-toggle"
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.flex({ align: 'center', gap: 2 }),
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.cornerRadius('full'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom({ var: '--anim-primary' }),
                      cm.gradientTo({ var: '--anim-secondary' }),
                      cm.textColor('white'),
                      cm.shadow({
                        x: 0,
                        y: 20,
                        blur: 60,
                        spread: -10,
                        color: { var: '--anim-primary' },
                        alpha: 60,
                      }),
                      cm.when({ on: 'hover' }).scale(105),
                      cm.transition('transform'),
                    )}
                  >
                    <span className="material-symbols-outlined">
                      {playing ? 'pause' : 'play_arrow'}
                    </span>
                    <span>
                      {playing
                        ? t('sharePreview.pause', {}, { defaultValue: 'Pause preview' })
                        : t('sharePreview.play', {}, { defaultValue: 'Play preview' })}
                    </span>
                  </button>
                </div>
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('bottom', 3),
                    cm.offset('left', 3),
                    cm.offset('right', 3),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setPlaying((v) => !v)}
                    aria-label={t(
                      'sharePreview.toggleControl',
                      {},
                      { defaultValue: 'Toggle playback' },
                    )}
                    className={cm.cn(
                      cm.textColor('white', 80),
                      cm.when({ on: 'hover' }).textColor('white'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                      {playing ? 'pause' : 'play_arrow'}
                    </span>
                  </button>
                  <div
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.h(1),
                      cm.bgColor('surface', 10),
                      cm.cornerRadius('full'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.h('full'),
                        cm.w('1/3'),
                        cm.gradientDirection('r'),
                        cm.gradientFrom({ var: '--anim-primary' }),
                        cm.gradientTo({ var: '--anim-secondary' }),
                        cm.cornerRadius('full'),
                      )}
                    />
                  </div>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('white', 80),
                    )}
                  >
                    00:05 / 00:15
                  </span>
                </div>
              </div>

              <KeyframeTimelineMini playheadPercent={28} />
            </div>

            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(4),
                cm.cornerRadius('2xl'),
                cm.bgColor({ var: '--anim-surface' }),
                cm.borderWidth(),
                cm.borderColor({ var: '--anim-border' }),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 2 }))}>
                <h2
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 2 }),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor({ var: '--anim-text' }),
                    cm.fontFamily('headline'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 18 }),
                      cm.textColor({ var: '--anim-accent' }),
                    )}
                  >
                    code_blocks
                  </span>
                  {t('sharePreview.quickEmbed', {}, { defaultValue: 'Quick Embed' })}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    void copyTextWithFallback(embedSnippet).then((copied) => {
                      if (!copied) return
                      setEmbedCopied(true)
                      window.setTimeout(() => setEmbedCopied(false), 2000)
                    })
                  }}
                  data-mol-id="share-embed-copy"
                  aria-label={t(
                    'sharePreview.embedCopyAria',
                    {},
                    { defaultValue: 'Copy embed code to clipboard' },
                  )}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('p', 2),
                    cm.cornerRadius('md'),
                    cm.textColor({ var: '--anim-text-muted' }),
                    cm.when({ on: 'hover' }).textColor({ var: '--anim-text' }),
                    cm.when({ on: 'hover' }).bgColor({ var: '--anim-surface-elevated' }),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                    {embedCopied ? 'check' : 'content_copy'}
                  </span>
                </button>
              </div>
              <div className={cm.cn(cm.flex({ gap: 2 }), cm.flexWrap('wrap'))}>
                {EMBED_FORMATS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setEmbedFormat(f.id)}
                    data-mol-id={`share-embed-format-${f.id}`}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.cornerRadius('md'),
                      cm.borderWidth(),
                      cm.transition('colors'),
                      embedFormat === f.id
                        ? cm.cn(
                            cm.bgColor({ var: '--anim-primary' }, 15),
                            cm.textColor({ var: '--anim-primary' }),
                            cm.borderColor({ var: '--anim-primary' }, undefined, 40),
                          )
                        : cm.cn(
                            cm.bgColor({ var: '--anim-surface-raised' }),
                            cm.textColor({ var: '--anim-text-muted' }),
                            cm.borderColor({ var: '--anim-border' }),
                            cm.when({ on: 'hover' }).textColor({ var: '--anim-text' }),
                          ),
                    )}
                  >
                    {t(f.labelKey, {}, { defaultValue: f.defaultLabel })}
                  </button>
                ))}
              </div>
              <pre
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.bgColor({ var: '--anim-background' }),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--anim-border' }),
                  cm.cornerRadius('lg'),
                  cm.sp('p', 4),
                  cm.overflow('auto', 'x'),
                  cm.textColor({ var: '--anim-primary' }),
                  cm.whiteSpace('pre'),
                )}
              >
                {embedSnippet}
              </pre>
            </section>
          </div>

          <aside className={cm.stack(6)}>
            <section
              className={cm.cn(
                cm.sp('p', 5),
                cm.stack(4),
                cm.cornerRadius('xl'),
                cm.bgColor({ var: '--anim-surface' }),
                cm.borderWidth(),
                cm.borderColor({ var: '--anim-border' }),
              )}
            >
              <h3
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor({ var: '--anim-text' }),
                  cm.fontFamily('headline'),
                )}
              >
                {t('sharePreview.commentsHeading', {}, { defaultValue: 'Discussion' })}
              </h3>
              <p
                className={cm.cn(cm.textSize('xs'), cm.textColor({ var: '--anim-text-secondary' }))}
              >
                {t(
                  'sharePreview.commentsEmpty',
                  {},
                  {
                    defaultValue:
                      'Comments are available to signed-in collaborators on the project.',
                  },
                )}
              </p>
              <Link
                to="/signup"
                data-mol-id="share-signup-cta"
                className={cm.cn(
                  cm.w('full'),
                  cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderStyle('dashed'),
                  cm.borderColor({ var: '--anim-border' }),
                  cm.textColor({ var: '--anim-text-secondary' }),
                  cm.when({ on: 'hover' }).borderColor({ var: '--anim-primary' }, undefined, 40),
                  cm.when({ on: 'hover' }).textColor({ var: '--anim-primary' }),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                  add_comment
                </span>
                <span>
                  {t('sharePreview.signInToComment', {}, { defaultValue: 'Sign in to comment' })}
                </span>
              </Link>
            </section>

            <section className={cm.cn(cm.stack(3))}>
              <h3
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor({ var: '--anim-text' }),
                  cm.fontFamily('headline'),
                )}
              >
                {t('sharePreview.related', {}, { defaultValue: 'Related animations' })}
              </h3>
              {related === null ? (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor({ var: '--anim-text-secondary' }),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
                </p>
              ) : relatedError ? (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor({ var: '--anim-text-secondary' }),
                  )}
                >
                  {relatedError}
                </p>
              ) : related.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor({ var: '--anim-text-secondary' }),
                  )}
                >
                  {t(
                    'sharePreview.relatedEmpty',
                    {},
                    { defaultValue: 'No related animations yet.' },
                  )}
                </p>
              ) : (
                <div className={cm.stack(3)}>
                  {related.map((p, idx) => (
                    <ProjectCard key={p.id} project={toSummary(p, idx)} />
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 10),
          cm.sp('px', 6),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor({ var: '--anim-border' }),
          cm.bgColor({ var: '--anim-background' }),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 4 }),
            cm.maxW({ px: 1100 }),
            cm.sp('mx', 'auto'),
          )}
        >
          <VivaceWordmark size="sm" />
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--anim-text-muted' }),
            )}
          >
            {t(
              'sharePreview.poweredBy',
              { appName: APP_NAME },
              { defaultValue: 'Shared via {{appName}} · Motion brought to life' },
            )}
          </p>
        </div>
      </footer>
    </div>
  )
}

export default SharePreview
