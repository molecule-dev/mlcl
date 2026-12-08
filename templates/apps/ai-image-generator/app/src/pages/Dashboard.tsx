import { useCallback, useMemo } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AiImageGeneratorLayout } from '../components/AiImageGeneratorLayout.js'
import { AiImageGeneratorTopBar } from '../components/AiImageGeneratorTopBar.js'
import { CreditsHeroCard } from '../components/CreditsHeroCard.js'
import { GenerationCard } from '../components/GenerationCard.js'
import { GenerationStatusPill } from '../components/GenerationStatusPill.js'
import { PromptComposer } from '../components/PromptComposer.js'
import { adaptActivity, adaptGeneration } from '../lib/api-adapters.js'
import { useFetchList, useFetchOne } from '../lib/use-fetch-list.js'

interface KpiPayload {
  generatedToday?: number
  inQueue?: number
  upscaledThisWeek?: number
  sharedCollections?: number
}

interface CreditsPayload {
  balance?: number
  plan?: {
    id?: string
    name?: string
    creditsPerMonth?: number
  } | null
  renewsOn?: string | null
}

const adaptKpis = (raw: KpiPayload) => raw

const adaptCredits = (raw: CreditsPayload) => raw

/**
 * Format an ISO date (YYYY-MM-DD) as "Month Day" for the credits hero.
 * Returns the input unchanged if it's not a valid date string so the UI
 * never crashes on a stray non-ISO value from a future API rev.
 */
function formatRenewsOn(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.valueOf())) return iso
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
}

export function Dashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()

  const generationsState = useFetchList(
    '/api/generations?limit=12',
    useCallback((row: Record<string, unknown>) => adaptGeneration(row), []),
  )
  const activityState = useFetchList(
    '/api/notifications',
    useCallback((row: Record<string, unknown>) => adaptActivity(row), []),
  )
  const kpisState = useFetchOne<KpiPayload, KpiPayload>(
    '/api/credits/kpis',
    useCallback((raw: KpiPayload) => adaptKpis(raw), []),
  )
  const creditsState = useFetchOne<CreditsPayload, CreditsPayload>(
    '/api/credits',
    useCallback((raw: CreditsPayload) => adaptCredits(raw), []),
  )

  const kpis = useMemo(
    () => [
      {
        id: 'today',
        icon: 'auto_awesome',
        labelKey: 'dashboard.kpis.today',
        label: 'Generated today',
        value: kpisState.data?.generatedToday ?? 0,
        accent: 'var(--color-primary)',
      },
      {
        id: 'queue',
        icon: 'schedule',
        labelKey: 'dashboard.kpis.queue',
        label: 'In queue',
        value: kpisState.data?.inQueue ?? 0,
        accent: 'var(--color-secondary)',
      },
      {
        id: 'upscaled',
        icon: 'high_quality',
        labelKey: 'dashboard.kpis.upscaled',
        label: 'Upscaled this week',
        value: kpisState.data?.upscaledThisWeek ?? 0,
        accent: 'var(--color-info)',
      },
      {
        id: 'shared',
        icon: 'share',
        labelKey: 'dashboard.kpis.shared',
        label: 'Shared collections',
        value: kpisState.data?.sharedCollections ?? 0,
        accent: 'var(--color-success)',
      },
    ],
    [kpisState.data],
  )

  const generations = generationsState.data ?? []
  const queue = generations.filter((g) => g.status === 'generating' || g.status === 'queued')

  return (
    <AiImageGeneratorLayout>
      <AiImageGeneratorTopBar
        title={t('dashboard.title', {}, { defaultValue: 'Dreamscape' })}
        subtitle={t(
          'dashboard.subtitle',
          {},
          { defaultValue: 'Today’s prompts, queue and recent renders' },
        )}
        credits={creditsState.data?.balance ?? 0}
      />

      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.sp('p', 8))}>
        <section
          className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
        >
          <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
            <CreditsHeroCard
              credits={creditsState.data?.balance ?? 0}
              total={creditsState.data?.plan?.creditsPerMonth ?? 0}
              plan={creditsState.data?.plan?.name ?? 'Starter'}
              renewsOn={formatRenewsOn(creditsState.data?.renewsOn ?? null)}
            />
          </div>
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(5),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(6),
            )}
          >
            <PromptComposer variant="compact" />
            <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(4))}>
              {kpis.map((kpi) => (
                <article
                  key={kpi.id}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'xs' }),
                    cm.sp('p', 4),
                    cm.accentCard({ tone: 'custom' }),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                  )}
                  style={{ ['--mol-accent' as string]: kpi.accent }}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                      style={{ fontSize: 20 }}
                    >
                      {kpi.icon}
                    </span>
                    <span className={cm.accentCardLabel({ tone: 'custom' })}>
                      {t(kpi.labelKey, {}, { defaultValue: kpi.label })}
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('3xl'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                      cm.fontFamily('mono'),
                    )}
                  >
                    {kpi.value}
                  </span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          <header className={cm.flex({ align: 'center', justify: 'between' })}>
            <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xl'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('dashboard.queue.title', {}, { defaultValue: 'Generation queue' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'dashboard.queue.subtitle',
                  { count: queue.length },
                  { defaultValue: '{{count}} prompts dreaming right now' },
                )}
              </p>
            </div>
            <Link
              to="/generate"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.sp('py', 2),
                cm.sp('my', -2),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('dashboard.queue.cta', {}, { defaultValue: 'Open studio' })}
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                arrow_forward
              </span>
            </Link>
          </header>
          {generationsState.loading ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('dashboard.queue.loading', {}, { defaultValue: 'Loading queue…' })}
            </p>
          ) : generationsState.error ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
              {generationsState.error}
            </p>
          ) : (
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(4),
                cm.when({ from: 'md' }).gridColumns(2),
              )}
            >
              {queue.map((generation) => (
                <article
                  key={generation.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.shadow('sm'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(16),
                      cm.w(16),
                      cm.cornerRadius('xl'),
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary', 30),
                      cm.gradientTo('secondary', 30),
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn('material-symbols-outlined')} style={{ fontSize: 28 }}>
                      auto_awesome
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ direction: 'col', gap: 'xs' }),
                      cm.minW(0),
                      cm.flexFactor(1),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                        cm.lineClamp(2),
                      )}
                    >
                      {generation.prompt}
                    </p>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span>{generation.model}</span>
                      <span>·</span>
                      <span>seed {generation.seed}</span>
                    </div>
                  </div>
                  <GenerationStatusPill status={generation.status} size="sm" />
                </article>
              ))}
              {queue.length === 0 && (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.columnSpan('full'),
                  )}
                >
                  {t(
                    'dashboard.queue.empty',
                    {},
                    { defaultValue: 'Nothing in the queue. Conjure something new.' },
                  )}
                </p>
              )}
            </div>
          )}
        </section>

        <section className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          <header className={cm.flex({ align: 'center', justify: 'between' })}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('dashboard.recent.title', {}, { defaultValue: 'Recent creations' })}
            </h2>
            <Link
              to="/gallery"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.sp('py', 2),
                cm.sp('my', -2),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('dashboard.recent.cta', {}, { defaultValue: 'Open gallery' })}
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                arrow_forward
              </span>
            </Link>
          </header>
          {generationsState.loading ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('dashboard.recent.loading', {}, { defaultValue: 'Loading recent renders…' })}
            </p>
          ) : generations.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'dashboard.recent.empty',
                {},
                { defaultValue: 'No renders yet. Generate something to see it here.' },
              )}
            </p>
          ) : (
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.gap(4),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.when({ from: 'xl' }).gridColumns(4),
              )}
            >
              {generations.slice(0, 8).map((generation) => (
                <GenerationCard key={generation.id} generation={generation} />
              ))}
            </div>
          )}
        </section>

        <section className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xl'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('dashboard.activity.title', {}, { defaultValue: 'Today’s activity' })}
          </h2>
          {activityState.loading ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('nav.loadingActivity', {}, { defaultValue: 'Loading activity…' })}
            </p>
          ) : (activityState.data ?? []).length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'dashboard.activity.empty',
                {},
                { defaultValue: 'No activity yet — your generation events will land here.' },
              )}
            </p>
          ) : (
            <ol
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xs' }),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.divider('y'),
                cm.dividerColor('outline-variant', 10),
              )}
            >
              {(activityState.data ?? []).slice(0, 4).map((event) => (
                <li
                  key={event.id}
                  className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('p', 4))}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(9),
                      cm.w(9),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-container', 40),
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                      {event.type === 'completed'
                        ? 'check_circle'
                        : event.type === 'failed'
                          ? 'error'
                          : event.type === 'upscaled'
                            ? 'high_quality'
                            : event.type === 'shared'
                              ? 'share'
                              : 'schedule'}
                    </span>
                  </span>
                  <div
                    className={cm.cn(cm.flex({ direction: 'col' }), cm.flexFactor(1), cm.minW(0))}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                        cm.lineClamp(1),
                      )}
                    >
                      <span className={cm.fontWeight('bold')}>{event.type}</span> · {event.prompt}
                    </p>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {event.when}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </AiImageGeneratorLayout>
  )
}

export default Dashboard
