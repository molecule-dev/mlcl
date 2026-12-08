import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { DesignCanvasLayout } from '../components/DesignCanvasLayout.js'

const SECTIONS = [
  { id: 'colors', label: 'Color tokens', icon: 'palette' },
  { id: 'typography', label: 'Typography', icon: 'title' },
  { id: 'components', label: 'Components', icon: 'extension' },
  { id: 'effects', label: 'Effects', icon: 'auto_fix_high' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

interface DesignToken {
  id: string
  section: SectionId | string
  name: string
  value: string
  role?: string | null
}

export function Library() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [active, setActive] = useState<SectionId>('colors')
  const [tokens, setTokens] = useState<DesignToken[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const load = () => {
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    http
      .get('/api/design_tokens')
      .then((resp) => {
        if (cancelled) return
        const data = ((resp as { data?: unknown }).data ?? []) as DesignToken[]
        setTokens(data)
      })
      .catch(() => {
        if (!cancelled)
          setLoadError(
            t('library.loadFailed', {}, { defaultValue: 'Could not load design tokens.' })!,
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }

  useEffect(() => {
    const cleanup = load()
    return cleanup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const filtered = useMemo(() => tokens.filter((tok) => tok.section === active), [tokens, active])

  const counts = useMemo(() => {
    const c: Record<string, number> = { colors: 0, typography: 0, components: 0, effects: 0 }
    for (const t of tokens) c[t.section] = (c[t.section] ?? 0) + 1
    return c
  }, [tokens])

  return (
    <DesignCanvasLayout
      eyebrow={t(
        'library.eyebrow',
        { appName: APP_NAME },
        { defaultValue: 'Workspace · {{appName}} Design System' },
      )}
      title={t('nav.library', {}, { defaultValue: 'Library' })}
    >
      <div className={cm.cn(cm.grid({ cols: 12, gap: 'lg' }))}>
        <aside
          className={cm.cn(
            cm.columnSpan(3),
            cm.stack(1),
            cm.position('sticky'),
            cm.offset('top', 24),
            cm.alignSelf('start'),
          )}
        >
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActive(s.id)}
              data-mol-id={`library-section-${s.id}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                active === s.id
                  ? cm.cn(
                      cm.bgColor('primary-fixed', 40),
                      cm.textColor('on-primary-container'),
                      cm.borderWidth(4, 'left'),
                      cm.borderColor('primary'),
                      cm.cornerRadius('lg', 'right'),
                    )
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container', 60),
                      cm.cornerRadius('lg'),
                      cm.transition('colors'),
                    ),
              )}
            >
              <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                {s.icon}
              </span>
              {t(`library.section.${s.id}`, {}, { defaultValue: s.label })}
            </button>
          ))}

          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.stack(2),
              cm.sp('mt', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('library.systemMeta', {}, { defaultValue: 'System health' })}
            </span>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'library.systemSummary',
                {
                  tokens: counts.colors + counts.typography,
                  components: counts.components,
                  effects: counts.effects,
                },
                {
                  defaultValue:
                    '{{tokens}} tokens · {{components}} components · {{effects}} effects',
                },
              )}
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'library.systemSubtext',
                {},
                { defaultValue: 'Synced from design_tokens · v3.2.0' },
              )}
            </p>
          </div>
        </aside>

        <section
          className={cm.cn(cm.columnSpan(9), cm.stack(6))}
          data-mol-id="library-section-content"
        >
          {loading ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('library.loading', {}, { defaultValue: 'Loading design tokens…' })}
            </p>
          ) : loadError ? (
            <div
              data-mol-id="library-error"
              className={cm.cn(
                cm.sp('p', 5),
                cm.stack(3),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('error', undefined, 40),
                cm.textColor('on-surface'),
              )}
            >
              <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>{loadError}</p>
              <button
                type="button"
                onClick={load}
                data-mol-id="library-retry"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.w('fit'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                )}
              >
                {t('common.retry', {}, { defaultValue: 'Retry' })}
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('library.empty', {}, { defaultValue: 'No tokens in this section yet.' })}
            </p>
          ) : active === 'colors' ? (
            <div className={cm.cn(cm.grid({ cols: 3, gap: 'lg' }))}>
              {filtered.map((token) => (
                <article
                  key={token.id}
                  data-mol-id={`library-token-${token.id}`}
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.stack(3),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('all'),
                  )}
                >
                  <div
                    className={cm.cn(cm.h(20), cm.cornerRadius('xl'), cm.shadow('sm'))}
                    style={{ backgroundColor: token.value }}
                  ></div>
                  <div className={cm.stack(1)}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {token.name}
                    </span>
                    <span
                      className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      style={{ fontFamily: 'JetBrains Mono, monospace' }}
                    >
                      {token.value.toUpperCase()}
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {token.role}
                  </span>
                </article>
              ))}
            </div>
          ) : active === 'typography' ? (
            <div className={cm.cn(cm.stack(4))}>
              {filtered.map((token) => (
                <article
                  key={token.id}
                  data-mol-id={`library-token-${token.id}`}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.flex({ align: 'center', justify: 'between', gap: 'lg' }),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                >
                  <div className={cm.stack(2)}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('primary'),
                      )}
                    >
                      {token.name}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                      style={{
                        fontSize: `${Math.min(parseInt(token.value, 10), 40)}px`,
                      }}
                    >
                      {token.role ?? token.name}
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                    style={{ fontFamily: 'JetBrains Mono, monospace' }}
                  >
                    {token.value}px
                  </span>
                </article>
              ))}
            </div>
          ) : active === 'components' ? (
            <div className={cm.cn(cm.grid({ cols: 2, gap: 'lg' }))}>
              {filtered.map((c) => (
                <article
                  key={c.id}
                  data-mol-id={`library-token-${c.id}`}
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('all'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(11),
                      cm.h(11),
                      cm.roundedFull,
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('secondary'),
                      cm.textColor('white'),
                      cm.shadow('md'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      extension
                    </span>
                  </span>
                  <div className={cm.cn(cm.flex1, cm.stack(1))}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {c.role}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {c.name}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className={cm.cn(cm.grid({ cols: 2, gap: 'lg' }))}>
              {filtered.map((effect) => (
                <article
                  key={effect.id}
                  data-mol-id={`library-token-${effect.id}`}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.stack(4),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h(16),
                      cm.cornerRadius('xl'),
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('secondary'),
                    )}
                    style={{
                      boxShadow: effect.value.includes('rgba') ? effect.value : undefined,
                      filter: effect.value.includes('blur') ? effect.value : undefined,
                    }}
                  ></div>
                  <div className={cm.stack(1)}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {effect.name}
                    </span>
                    <span
                      className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      style={{ fontFamily: 'JetBrains Mono, monospace' }}
                    >
                      {effect.value}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </DesignCanvasLayout>
  )
}

export default Library
