import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { GUIDE_BODIES } from '../lib/guide-content.js'
import { unwrapSingle } from '../lib/unwrap.js'

type GuideCategory = 'getting-started' | 'authentication' | 'core' | 'advanced' | 'recipes'

interface Guide {
  id: string
  title: string
  description: string
  category?: GuideCategory | null
  read_time?: number | null
  updated?: string | null
}

const CATEGORY_TINT: Record<GuideCategory, string> = {
  get 'getting-started'() {
    return getClassMap().cn(
      getClassMap().bgColor('emerald-500', 15),
      getClassMap().textColor('emerald-300'),
    )
  },
  get authentication() {
    return getClassMap().cn(
      getClassMap().bgColor('blue-500', 15),
      getClassMap().textColor('blue-300'),
    )
  },
  get core() {
    return getClassMap().cn(
      getClassMap().bgColor('violet-500', 15),
      getClassMap().textColor('violet-300'),
    )
  },
  get advanced() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 15),
      getClassMap().textColor('amber-300'),
    )
  },
  get recipes() {
    return getClassMap().cn(
      getClassMap().bgColor('rose-500', 15),
      getClassMap().textColor('rose-300'),
    )
  },
}

function categoryTint(c: string | null | undefined): string {
  const cm = getClassMap()
  return c && c in CATEGORY_TINT
    ? CATEGORY_TINT[c as GuideCategory]
    : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant'))
}

function fmtUpdated(value: string | null | undefined): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

/**
 * Single guide view — fetched from GET /api/guides/:id (the same static
 * catalog the Guides list serves). Renders the catalog metadata (category,
 * read time, updated date) plus the guide's summary as the lead paragraph.
 */
export function GuideDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [guide, setGuide] = useState<Guide | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/guides/${id}`)
      .then((res) => {
        if (!cancelled) setGuide(unwrapSingle<Guide>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('guideDetail.loadError', {}, { defaultValue: 'Failed to load guide.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  if (error || !guide) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.stack(4))}>
        <p className={cm.cn(cm.textColor('error'))}>
          {error ?? t('guideDetail.notFound', {}, { defaultValue: 'Guide not found.' })}
        </p>
        <Link
          to="/docs/guides"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textPrimary,
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('guideDetail.back', {}, { defaultValue: 'All guides' })}
        </Link>
      </div>
    )
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('4xl'), cm.mxAuto, cm.stack(8))}>
      <Link
        to="/docs/guides"
        className={cm.cn(
          cm.textSize('sm'),
          cm.textPrimary,
          cm.when({ on: 'hover' }).textDecoration('underline'),
        )}
      >
        ← {t('guideDetail.back', {}, { defaultValue: 'All guides' })}
      </Link>

      <header>
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }), cm.sp('mb', 3))}
        >
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.textSize({ px: 9 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontFamily('mono'),
              categoryTint(guide.category),
            )}
          >
            {(guide.category ?? 'core').replace('-', ' ')}
          </span>
          {guide.read_time != null ? (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
                cm.fontFamily('mono'),
              )}
            >
              {t(
                'guides.readTime',
                { mins: guide.read_time },
                { defaultValue: '{{mins}} min read' },
              )}
            </span>
          ) : null}
          {guide.updated ? (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
                cm.fontFamily('mono'),
              )}
            >
              {t(
                'guides.updated',
                { date: fmtUpdated(guide.updated) },
                { defaultValue: 'Updated {{date}}' },
              )}
            </span>
          ) : null}
        </div>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {guide.title}
        </h1>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('base'),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('relaxed'),
          )}
        >
          {guide.description}
        </p>
      </section>

      {(() => {
        const body = GUIDE_BODIES[guide.id]
        if (!body) return null
        return (
          <div className={cm.cn(cm.stack(8))}>
            {body.callout && (
              <aside
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.cornerRadius('lg', 'right'),
                  cm.borderWidth(4, 'left'),
                  cm.borderColor('primary'),
                  cm.bgColor('primary', 5),
                  cm.display('flex'),
                  cm.gap(3),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                  aria-hidden="true"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  info
                </span>
                <div>
                  <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                    {t(body.callout.titleKey, {}, { defaultValue: body.callout.titleDefault })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('mt', 1),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(body.callout.bodyKey, {}, { defaultValue: body.callout.bodyDefault })}
                  </p>
                </div>
              </aside>
            )}

            {body.steps.map((step) => (
              <section
                key={step.id}
                id={step.id}
                className={cm.cn(cm.scrollMargin(24, 'top'), cm.stack(3))}
              >
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('semibold'),
                    cm.sp('pb', 2),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant'),
                  )}
                >
                  {t(step.headingKey, {}, { defaultValue: step.headingDefault })}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(step.bodyKey, {}, { defaultValue: step.bodyDefault })}
                </p>
                {step.bullets && step.bullets.length > 0 && (
                  <ol
                    className={cm.cn(
                      cm.listStyle('decimal'),
                      cm.listStyle('outside'),
                      cm.sp('ml', 5),
                      cm.spaceBetween(2),
                      cm.textColor('on-surface-variant'),
                      cm.when({ part: 'marker' }).textColor('primary'),
                      cm.when({ part: 'marker' }).fontWeight('semibold'),
                    )}
                  >
                    {step.bullets.map((b) => (
                      <li key={b.key}>{t(b.key, {}, { defaultValue: b.text })}</li>
                    ))}
                  </ol>
                )}
                {step.code && (
                  <pre
                    className={cm.cn(
                      cm.sp('p', 4),
                      cm.bgColor('secondary'),
                      cm.textColor('on-secondary'),
                      cm.cornerRadius('lg'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 13 }),
                      cm.lineHeight('relaxed'),
                      cm.overflow('auto', 'x'),
                    )}
                  >
                    {step.code}
                  </pre>
                )}
                {step.flow && (
                  <div
                    className={cm.cn(
                      cm.sp('p', 6),
                      cm.bgColor('surface-container-lowest'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.cornerRadius('lg'),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                        cm.w('full'),
                        cm.maxW('md'),
                        cm.justifyContent('between'),
                      )}
                    >
                      <div
                        className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'xs' }))}
                      >
                        <span
                          className={cm.cn(
                            cm.w(12),
                            cm.h(12),
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.cornerRadius('default'),
                            cm.bgColor('surface-container'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant'),
                          )}
                          aria-hidden="true"
                        >
                          <span className="material-symbols-outlined">desktop_windows</span>
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontFamily('mono'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t(step.flow.fromKey, {}, { defaultValue: step.flow.fromDefault })}
                        </span>
                      </div>
                      <div
                        className={cm.cn(
                          cm.flex({ direction: 'col', align: 'center' }),
                          cm.flexFactor(1),
                          cm.minW({ px: 96 }),
                          cm.position('relative'),
                          cm.h(10),
                        )}
                        aria-hidden="true"
                      >
                        <span
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.offset('top', '1/2'),
                            cm.offset('left', 0),
                            cm.offset('right', 0),
                            cm.h('px'),
                            cm.bgColor('primary', 50),
                          )}
                        />
                        <span
                          className={cm.cn(
                            cm.bgColor('surface-container-lowest'),
                            cm.sp('px', 2),
                            cm.zIndex(10),
                            cm.textSize({ px: 10 }),
                            cm.fontFamily('mono'),
                            cm.textColor('primary'),
                            cm.position('relative'),
                            cm.offset('top', '1/2'),
                            cm.translateY('-1/2'),
                          )}
                        >
                          {t(step.flow.actionKey, {}, { defaultValue: step.flow.actionDefault })}
                        </span>
                      </div>
                      <div
                        className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'xs' }))}
                      >
                        <span
                          className={cm.cn(
                            cm.w(12),
                            cm.h(12),
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.cornerRadius('default'),
                            cm.bgColor('primary', 10),
                            cm.borderWidth(),
                            cm.borderColor('primary'),
                            cm.textColor('primary'),
                          )}
                          aria-hidden="true"
                        >
                          <span className="material-symbols-outlined">api</span>
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontFamily('mono'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t(
                            step.flow.toKey,
                            { appName: APP_NAME },
                            { defaultValue: step.flow.toDefault },
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            ))}
          </div>
        )
      })()}
    </div>
  )
}
