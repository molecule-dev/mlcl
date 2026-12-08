import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { PennantHeroCard } from '../components/PennantHeroCard.js'
import { ScoreboardTicker, type TickerGame } from '../components/ScoreboardTicker.js'

const FEATURES = [
  {
    key: 'standings',
    defaultTitle: 'Live standings',
    defaultBody:
      'Real-time win-loss-draw standings, points, win-pct, and the playoff line — refreshed at every whistle.',
    icon: 'leaderboard',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'scoreboard',
    defaultTitle: 'Scoreboard ticker',
    defaultBody:
      'A broadcast-grade scoreboard pinned to the top of every page so you never miss a goal.',
    icon: 'sports_score',
    get tint() {
      return getClassMap().textColor('accent')
    },
  },
  {
    key: 'rosters',
    defaultTitle: 'Rosters and stats',
    defaultBody:
      'Click any team to dive into the roster, season totals, hot/cold streaks, and head-to-head splits.',
    icon: 'shield',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
  {
    key: 'alerts',
    defaultTitle: 'Score & trade alerts',
    defaultBody:
      'Push notifications for score updates, trade alerts, injury reports, and league announcements.',
    icon: 'notifications_active',
    get tint() {
      return getClassMap().textColor('live')
    },
  },
] as const

const SAMPLE_GAMES: TickerGame[] = [
  {
    id: 'demo-1',
    status: 'in_progress',
    home_abbr: 'ATL',
    away_abbr: 'BOS',
    home_score: 3,
    away_score: 2,
    clock: 'Q3 4:21',
  },
  {
    id: 'demo-2',
    status: 'final',
    home_abbr: 'CHI',
    away_abbr: 'DAL',
    home_score: 4,
    away_score: 1,
    clock: 'FINAL',
  },
  { id: 'demo-3', status: 'scheduled', home_abbr: 'PHX', away_abbr: 'SEA', clock: '7:30 PM' },
  {
    id: 'demo-4',
    status: 'in_progress',
    home_abbr: 'NYC',
    away_abbr: 'LAC',
    home_score: 1,
    away_score: 1,
    clock: 'Q2 0:48',
  },
  { id: 'demo-5', status: 'scheduled', home_abbr: 'MIA', away_abbr: 'TOR', clock: '8:15 PM' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const year = new Date().getFullYear()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.flexWrap('wrap'),
            cm.columnGap(4),
            cm.rowGap(2),
            cm.mxAuto,
          )}
        >
          <Link
            to="/"
            data-mol-id="nav-brand"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.minW(0),
              cm.whiteSpace('nowrap'),
              cm.flexShrink(0),
            )}
          >
            <BrandWordmark
              as="span"
              size="lg"
              tagline={t('landing.brandTagline', {}, { defaultValue: 'Chase the standing' })}
            />
          </Link>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.minW(0),
              cm.whiteSpace('nowrap'),
            )}
          >
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-dashboard-cta"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).brightness(110),
                  cm.transition('all'),
                )}
              >
                <span
                  className={cm.cn(cm.display('hidden'), cm.when({ from: 'sm' }).display('inline'))}
                >
                  {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
                </span>
                <span className={cm.cn(cm.hiddenFrom('sm'))}>
                  {t('common.dashboard', {}, { defaultValue: 'Dashboard' })}
                </span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  data-mol-id="nav-signin"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).brightness(110),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="nav-signup-cta"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).brightness(110),
                    cm.transition('all'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Join the league' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — copy + tilted live-ticker scoreboard card */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('pt', 16),
              cm.sp('pb', 24),
              cm.when({ from: 'md' }).sp('pt', 20),
              cm.when({ from: 'lg' }).sp('pt', 24),
              cm.when({ from: 'lg' }).sp('pb', 32),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(2),
                cm.gap(16),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.maxW('2xl'))}>
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.sp('mb', 6),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.w(2),
                      cm.h(2),
                      cm.cornerRadius('full'),
                      cm.bgColor('accent'),
                      cm.animation('pulse'),
                    )}
                  />
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                    {t('landing.seasonLive', {}, { defaultValue: 'Season 2026 is live' })}
                  </span>
                </div>
                <h1
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.textSize('5xl'),
                    cm.when({ from: 'lg' }).textSize('6xl'),
                    cm.when({ from: 'xl' }).textSize('7xl'),
                    cm.fontWeight('black'),
                    cm.letterSpacing('tighter'),
                    cm.lineHeight({ ratio: 1.05 }),
                  )}
                >
                  {t('landing.heroTitle', {}, { defaultValue: 'Chase the standing —' })}
                  <br />
                  <span className={cm.textColor('primary')}>
                    {t('landing.heroTitleAccent', {}, { defaultValue: 'every game,' })}
                  </span>
                  <br />
                  {t('landing.heroTitleRest', {}, { defaultValue: 'every stat.' })}
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.sp('mb', 10),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    { app: APP_NAME },
                    {
                      defaultValue:
                        '{{app}} ties standings, schedules, and statistical leaders into one broadcast-quality dashboard. Live scores. Real records. No clutter.',
                    },
                  )}
                </p>
                <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                  <Link
                    to="/signup"
                    data-mol-id="landing-hero-cta"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('lg'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.when({ on: 'hover' }).brightness(110),
                      cm.transition('all'),
                    )}
                  >
                    {t('landing.heroCta', {}, { defaultValue: 'Start your league' })}
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </Link>
                  <Link
                    to="/matches"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(2),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                    )}
                  >
                    <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                      play_circle
                    </span>
                    {t('landing.heroCtaSecondary', {}, { defaultValue: 'Watch demo' })}
                  </Link>
                </div>
                <dl
                  className={cm.cn(
                    cm.sp('mt', 12),
                    cm.display('grid'),
                    cm.gridColumns(3),
                    cm.gap(6),
                    cm.maxW('lg'),
                  )}
                >
                  {[
                    {
                      k: 'teams',
                      v: '32',
                      l: t('landing.statTeams', {}, { defaultValue: 'Teams tracked' }),
                    },
                    {
                      k: 'games',
                      v: '1.2k',
                      l: t('landing.statGames', {}, { defaultValue: 'Games this season' }),
                    },
                    {
                      k: 'fans',
                      v: '54k',
                      l: t('landing.statFans', {}, { defaultValue: 'Fans following' }),
                    },
                  ].map((s) => (
                    <div key={s.k}>
                      <dt
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.fontWeight('black'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {s.l}
                      </dt>
                      <dd
                        className={cm.cn(
                          cm.textSize('3xl'),
                          cm.fontWeight('bold'),
                          cm.tabularNumbers,
                          cm.textColor('primary'),
                        )}
                        style={{ fontFamily: 'var(--font-family-mono)' }}
                      >
                        {s.v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Tilted live-ticker scoreboard (design hero visual) — wraps the
                  real ScoreboardTicker games in a broadcast frame. */}
              <div className={cm.cn(cm.position('relative'))}>
                <div
                  aria-hidden="true"
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.cornerRadius('full'),
                    cm.blur('3xl'),
                    cm.opacity(50),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary-light'),
                    cm.gradientTo('transparent'),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.w('full'),
                    cm.maxW('md'),
                    cm.sp('ml', 'auto'),
                    cm.cornerRadius('xl'),
                    cm.overflow('hidden'),
                    cm.shadow('2xl'),
                    cm.bgColor('navy'),
                    cm.borderWidth(),
                    'border-navy-light',
                    cm.rotate(-2),
                    cm.when({ on: 'hover' }).rotate(0),
                    cm.transition('transform'),
                    cm.duration(500),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('px', 6),
                      cm.sp('py', 4),
                      cm.borderWidth(undefined, 'bottom'),
                      'border-navy-light',
                      cm.bgColor('scoreboard'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('slate-400'),
                      )}
                    >
                      {t('landing.liveTicker', {}, { defaultValue: 'Live Ticker' })}
                    </span>
                    <div className={cm.cn(cm.flex({ gap: 'xs' }))} aria-hidden="true">
                      <span
                        className={cm.cn(
                          cm.w(2.5),
                          cm.h(2.5),
                          cm.cornerRadius('full'),
                          cm.bgColor('slate-700'),
                        )}
                      />
                      <span
                        className={cm.cn(
                          cm.w(2.5),
                          cm.h(2.5),
                          cm.cornerRadius('full'),
                          cm.bgColor('slate-700'),
                        )}
                      />
                      <span
                        className={cm.cn(
                          cm.w(2.5),
                          cm.h(2.5),
                          cm.cornerRadius('full'),
                          cm.bgColor('slate-700'),
                        )}
                      />
                    </div>
                  </div>
                  <div className={cm.sp('p', 4)}>
                    <ScoreboardTicker games={SAMPLE_GAMES} />
                  </div>
                </div>
              </div>
            </div>

            {/* Standings snapshot — app content the design lacks; kept */}
            <div className={cm.cn(cm.sp('mt', 20))}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.28 }),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 3),
                )}
              >
                {t('landing.standingsLabel', {}, { defaultValue: 'Standings snapshot' })}
              </p>
              <PennantHeroCard
                leaderName="Atlas United"
                record="18-4-2"
                points={56}
                gamesAhead="+5"
                formString="W-W-L-W-W-W-D-W-W-L"
                trend={[2, 5, 8, 9, 12, 14, 18, 22, 25, 30, 34, 39, 41, 47, 50, 53, 56]}
              />
            </div>
          </div>
        </section>

        {/* Features — design has no grid section; kept (app content) */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textCenter,
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'A front-row seat to every standing' },
            )}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                  cm.transition('all'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.display('inline-flex'),
                    cm.bgColor('surface'),
                    cm.cornerRadius('lg'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    f.tint,
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                    cm.fontWeight('bold'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA band — design has no equivalent; kept (app content) */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 16),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 4),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'Stop refreshing third-party scoreboards' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 8),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Your league. Your standings. Your favorite team — pinned to the top. Two minutes to set up, free for the season.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-cta-band-button"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('bold'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.when({ on: 'hover' }).brightness(110),
                cm.transition('all'),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start your league' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer — design's dark broadcast slab (mode-independent). */}
      <footer
        className={cm.cn(
          cm.bgColor('navy'),
          cm.borderWidth(undefined, 'top'),
          'border-navy-light',
          cm.sp('py', 12),
          cm.sp('px', 6),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).justifyContent('between'),
            cm.when({ from: 'md' }).alignItems('start'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
              cm.when({ from: 'md' }).alignItems('start'),
            )}
          >
            {/* footer lockup: shared BrandWordmark (footer variant keeps the
                per-page brand-wordmark e2e contract header-scoped) */}
            <BrandWordmark as="span" size="md" invert footer />
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('slate-400'),
              )}
            >
              {t(
                'landing.copyright',
                { year, app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}. Chase the standing.' },
              )}
              {' — Built with '}
              <a
                href="https://molecule.dev"
                target="_blank"
                rel="noopener noreferrer"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.fontWeight('medium'),
                )}
              >
                Molecule.dev
              </a>
            </p>
          </div>
          <nav
            className={cm.cn(
              cm.flex({ wrap: 'wrap', align: 'center', gap: 'md' }),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
            )}
          >
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textColor('slate-400'),
                cm.when({ on: 'hover' }).textColor('accent'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.textColor('slate-400'),
                cm.when({ on: 'hover' }).textColor('accent'),
              )}
            >
              {t('landing.privacyLink', {}, { defaultValue: 'Privacy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.textColor('slate-400'),
                cm.when({ on: 'hover' }).textColor('accent'),
              )}
            >
              {t('landing.termsLink', {}, { defaultValue: 'Terms' })}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
