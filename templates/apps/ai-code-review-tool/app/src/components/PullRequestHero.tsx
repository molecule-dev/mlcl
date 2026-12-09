import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface PullRequestHeroProps {
  prCount: number
  reposConnected: number
  avgScore: number
  uptimePct: number
  /** Sample diff snippet rendered into the right-hand terminal panel. */
  sampleRepo?: string
  sampleBranch?: string
}

/**
 * Dark dev-tools gradient hero — terminal-style background with a
 * "review preview" diff block, +/- syntax-highlighted lines, scanline
 * dotted grid overlay, decorative blurred orbs.
 *
 * Translated from api-documentation's EndpointPlaygroundHero pattern
 * (dev-tools cluster idiom) — recoloured to Refract's violet/cyan
 * palette and wired to PR-review semantics (additions, deletions,
 * AI score).
 */
export function PullRequestHero({
  prCount,
  reposConnected,
  avgScore,
  uptimePct,
  sampleRepo = 'frontend-core',
  sampleBranch = 'feat/oauth-rotation',
}: PullRequestHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const stats: { key: string; label: string; value: string; color: string }[] = [
    {
      key: 'prs',
      label: t('pullRequestHero.prsLabel', {}, { defaultValue: 'PRs' }),
      value: String(prCount),
      color: cm.textColor('violet-300'),
    },
    {
      key: 'repos',
      label: t('pullRequestHero.reposLabel', {}, { defaultValue: 'Repos' }),
      value: String(reposConnected),
      color: cm.textColor('cyan-300'),
    },
    {
      key: 'score',
      label: t('pullRequestHero.scoreLabel', {}, { defaultValue: 'Avg score' }),
      value: avgScore.toFixed(1),
      color: cm.textColor('emerald-300'),
    },
    {
      key: 'uptime',
      label: t('pullRequestHero.uptimeLabel', {}, { defaultValue: 'Uptime' }),
      value: `${uptimePct.toFixed(1)}%`,
      color: cm.textColor('cyan-300'),
    },
  ]

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow('2xl'),
        cm.shadowColor('on-surface', 10),
      )}
      style={{ backgroundColor: 'var(--color-ink-panel-bright)', minHeight: '420px' }}
    >
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 35%, rgba(124, 58, 237, 0.34) 0%, transparent 38%),' +
            'radial-gradient(circle at 75% 65%, rgba(6, 182, 212, 0.28) 0%, transparent 35%),' +
            'linear-gradient(135deg, var(--color-ink-panel-bright) 0%, var(--color-ink-deep) 100%)',
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.opacity(15))}
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(167, 139, 250, 0.65) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('violet-500', 25),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('cyan-400', 30),
          cm.blur('2xl'),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('p', 8),
          cm.when({ from: 'lg' }).sp('p', 10),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
          cm.alignItems('center'),
          cm.minH({ px: 420 }),
        )}
      >
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span
              className={cm.cn(cm.position('relative'), cm.display('flex'), cm.h(3), cm.w(3))}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.display('inline-flex'),
                  cm.h('full'),
                  cm.w('full'),
                  cm.cornerRadius('full'),
                  cm.bgColor('cyan-400'),
                  cm.opacity(75),
                  cm.animation('ping'),
                )}
              />
              <span
                className={cm.cn(
                  cm.position('relative'),
                  cm.display('inline-flex'),
                  cm.cornerRadius('full'),
                  cm.h(3),
                  cm.w(3),
                  cm.bgColor('cyan-400'),
                )}
              />
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('cyan-300'),
                cm.fontFamily('mono'),
              )}
            >
              {t(
                'pullRequestHero.live',
                { pct: uptimePct.toFixed(2) },
                { defaultValue: 'AI agent online · {{pct}}% uptime' },
              )}
            </span>
          </div>

          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('violet-300', 90),
              cm.sp('mt', 4),
              cm.sp('mb', 2),
              cm.fontFamily('mono'),
            )}
          >
            {t(
              'pullRequestHero.eyebrow',
              { appName: APP_NAME },
              { defaultValue: '{{appName}} · pull request review · v3.2' },
            )}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
            )}
          >
            {t('pullRequestHero.headline', {}, { defaultValue: 'Code in a new light' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.when({ from: 'md' }).textSize('base'),
              cm.textColor('white', 85),
              cm.sp('mt', 3),
              cm.maxW('xl'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'pullRequestHero.subline',
              { count: prCount },
              {
                defaultValue:
                  "{{count}} pull requests reviewed this week. AI catches the bugs you don't want production catching first.",
              },
            )}
          </p>

          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }), cm.sp('mt', 6))}
          >
            <Link
              to="/repos"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.bgColor('violet-600'),
                cm.textColor('white'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('violet-500'),
                cm.transition('colors'),
                cm.shadow('lg'),
                cm.shadowColor('violet-500', 30),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                add_link
              </span>
              {t('pullRequestHero.connectRepoCta', {}, { defaultValue: 'Connect repository' })}
            </Link>
            <Link
              to="/history"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 20),
                cm.when({ on: 'hover' }).bgColor('surface', 10),
                cm.transition('colors'),
              )}
            >
              {t('pullRequestHero.browseHistoryCta', {}, { defaultValue: 'Browse review history' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>

          <div className={cm.cn(cm.grid({ cols: 4, gap: 'md' }), cm.sp('mt', 6), cm.maxW('xl'))}>
            {stats.map((stat) => (
              <div
                key={stat.key}
                className={cm.cn(
                  cm.bgColor('surface', 10),
                  cm.backdropBlur('md'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 3),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('white', 60),
                    cm.fontFamily('mono'),
                  )}
                >
                  {stat.label}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.sp('mt', 1),
                    cm.fontFamily('mono'),
                    stat.color,
                  )}
                >
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.shadow('2xl'),
              cm.shadowColor('black', 40),
              cm.overflow('hidden'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 10),
            )}
            style={{ backgroundColor: 'var(--color-ink-deep)' }}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('surface', undefined, 10),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(3),
                  cm.h(3),
                  cm.cornerRadius('full'),
                  cm.bgColor('red-400', 70),
                )}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.w(3),
                  cm.h(3),
                  cm.cornerRadius('full'),
                  cm.bgColor('amber-400', 70),
                )}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.w(3),
                  cm.h(3),
                  cm.cornerRadius('full'),
                  cm.bgColor('emerald-400', 70),
                )}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.sp('ml', 3),
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                  cm.textColor('white', 50),
                )}
              >
                {sampleRepo} · {sampleBranch}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.fontFamily('mono'),
                cm.textSize({ px: 12 }),
                cm.lineHeight('relaxed'),
                cm.spaceBetween(1.5, 'vertical'),
              )}
            >
              <p className={cm.cn(cm.textColor('white', 70))}>
                @@ -42,6 +42,8 @@ src/auth/oauth.ts
              </p>
              <p className={cm.cn(cm.textColor('white', 85))}>
                <span
                  className={cm.cn(
                    cm.textColor('white', 60),
                    cm.sp('mr', 3),
                    cm.userSelect('none'),
                  )}
                >
                  42
                </span>
                export function rotateToken(user: User) &#123;
              </p>
              <p
                className={cm.cn(
                  cm.bgColor('red-500', 15),
                  cm.borderWidth(2, 'left'),
                  cm.borderColor('red-400'),
                  cm.sp('mx', -4),
                  cm.sp('px', 4),
                )}
              >
                <span
                  className={cm.cn(cm.textColor('red-400'), cm.sp('mr', 3), cm.userSelect('none'))}
                >
                  43
                </span>
                <span className={cm.cn(cm.textColor('red-300'))}>
                  - const fresh = sql`SELECT … `
                </span>
              </p>
              <p
                className={cm.cn(
                  cm.bgColor('emerald-500', 15),
                  cm.borderWidth(2, 'left'),
                  cm.borderColor('emerald-400'),
                  cm.sp('mx', -4),
                  cm.sp('px', 4),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textColor('emerald-400'),
                    cm.sp('mr', 3),
                    cm.userSelect('none'),
                  )}
                >
                  43
                </span>
                <span className={cm.cn(cm.textColor('emerald-300'))}>
                  + const fresh = await users.rotate(user.id)
                </span>
              </p>
              <p className={cm.cn(cm.textColor('white', 85))}>
                <span
                  className={cm.cn(
                    cm.textColor('white', 60),
                    cm.sp('mr', 3),
                    cm.userSelect('none'),
                  )}
                >
                  44
                </span>
                return signJwt(fresh)
              </p>
              <div
                className={cm.cn(
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('surface', undefined, 10),
                  cm.sp('my', 2),
                )}
              />
              <div className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(2))}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textColor('violet-300'),
                    cm.textSize({ px: 14 }),
                    cm.sp('mt', 0.5),
                  )}
                  aria-hidden="true"
                >
                  auto_awesome
                </span>
                <p className={cm.cn(cm.textColor('violet-200', 90))}>
                  {t(
                    'pullRequestHero.aiNote',
                    {},
                    {
                      defaultValue:
                        'AI: parameterised query closes a SQLi vector seen in audit log #2199.',
                    },
                  )}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.textSize({ px: 11 }),
                  cm.sp('mt', 2),
                )}
              >
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                    cm.bgColor('emerald-500', 20),
                    cm.textColor('emerald-300'),
                    cm.fontWeight('bold'),
                  )}
                >
                  +24
                </span>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                    cm.bgColor('red-500', 20),
                    cm.textColor('red-300'),
                    cm.fontWeight('bold'),
                  )}
                >
                  -18
                </span>
                <span className={cm.cn(cm.sp('ml', 'auto'), cm.textColor('white', 60))}>
                  score{' '}
                  <span className={cm.cn(cm.textColor('emerald-300'), cm.fontWeight('bold'))}>
                    9.1
                  </span>{' '}
                  / 10
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
