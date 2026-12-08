import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE, BRAND_GRADIENT } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { PublicTopNav } from '../components/PublicTopNav.js'
import { loadContent } from '../config.js'

const FEATURES = [
  {
    key: 'semantic',
    defaultTitle: 'Semantic search, not keyword search',
    defaultBody:
      'Embeddings-powered retrieval understands intent. Ask in plain language; get the relevant chunks even if the words don\u2019t match.',
    icon: 'manage_search',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'cited',
    defaultTitle: 'Every answer cites its sources',
    defaultBody:
      'Inline citation chips link back to the exact paragraph. Hover to preview, click to open. No more hand-checking the AI.',
    icon: 'format_quote',
    // secondary cyan #06b6d4 was 2.42:1 on white (axe serious, needs 3:1 at 24px);
    // secondary-hover is the app's own darker cyan (#0891b2 = 3.68:1)
    get tint() {
      return getClassMap().textColor('secondary-hover')
    },
  },
  {
    key: 'connectors',
    defaultTitle: 'Sync from where work happens',
    defaultBody:
      'Notion, Google Drive, Confluence, Slack, GitHub, web crawlers, plus drag-and-drop uploads. {{appName}} keeps the index fresh.',
    icon: 'cable',
    get tint() {
      return getClassMap().textColor('tertiary')
    },
  },
  {
    key: 'graph',
    defaultTitle: 'See how knowledge connects',
    defaultBody:
      'A live semantic graph shows which docs reinforce each other, which are orphaned, and where the gaps are.',
    icon: 'hub',
    get tint() {
      return getClassMap().textColor('info')
    },
  },
] as const

const TRUST_MARKS = ['Acme Corp', 'Stark Ind.', 'Wayne Tech', 'Cyberdyne', 'Initech']

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <PublicTopNav />

      <main>
        {/* Hero — centered, search demo below the CTAs */}
        <section
          className={cm.cn(
            cm.maxW('4xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.when({ from: 'md' }).sp('pt', 24),
            cm.sp('pb', 20),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.alignItems('center'),
            cm.textAlign('center'),
          )}
        >
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.when({ from: 'lg' }).textSize('6xl'),
              cm.fontWeight('bold'),
              cm.fontFamily('headline'),
              cm.letterSpacing('tighter'),
              cm.textColor('on-surface'),
              cm.sp('mb', 6),
              cm.lineHeight('tight'),
            )}
          >
            {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.sp('mb', 10),
              cm.textColor('on-surface-variant'),
              cm.maxW('2xl'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'landing.heroSubtitle',
              {},
              {
                defaultValue:
                  'Semantic search across your entire organizational archive. Instantly retrieve deeply buried insights with pinpoint accuracy and inline source citations.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', gap: 'md' }),
              cm.flexWrap('wrap'),
              cm.sp('mb', 16),
            )}
          >
            <Link
              to="/signup"
              data-mol-id="cta-start-free-trial"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.cornerRadius('xl'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 20),
              )}
              style={{ background: BRAND_GRADIENT }}
            >
              {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.cornerRadius('xl'),
                cm.bgColor('transparent'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.transition('colors'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </div>

          {/* Search demo panel */}
          <div
            className={cm.cn(
              cm.w('full'),
              cm.maxW('3xl'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius({ px: 24 }),
              cm.sp('p', 6),
              cm.when({ from: 'md' }).sp('p', 8),
              cm.shadow('xl'),
              cm.shadowColor('on-surface', 5),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.textAlign('left'),
              cm.position('relative'),
            )}
            data-mol-id="search-demo"
          >
            {/* Search bar */}
            <div
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.h({ px: 52 }),
                cm.cornerRadius('full'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.sp('px', 6),
                cm.sp('mb', 8),
                cm.shadow('sm'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textColor('on-surface-variant'),
                  cm.sp('mr', 3),
                )}
                aria-hidden="true"
              >
                search
              </span>
              <span
                className={cm.cn(
                  cm.flex1,
                  cm.textSize('sm'),
                  cm.textColor('on-surface'),
                  cm.textTruncate,
                )}
              >
                {t(
                  'landing.demo.query',
                  {},
                  { defaultValue: 'How does the new caching layer affect API latency?' },
                )}
              </span>
              <span
                className={cm.cn(
                  cm.bgColor('surface-container'),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('default'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.sp('ml', 3),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.flexShrink(0),
                )}
              >
                <span>⌘</span>
                <span>K</span>
              </span>
            </div>
            {/* Results */}
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
              {/* Result card 1 */}
              <div
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 5),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 3),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.minW(0))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('on-surface-variant'),
                        cm.textSize('sm'),
                      )}
                      aria-hidden="true"
                    >
                      description
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface-variant'),
                        cm.textTruncate,
                      )}
                    >
                      Architecture_RFC_v2.md
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.bgColor('success-light'),
                      cm.textColor('success-text'),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('default'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('medium'),
                      cm.tabularNumbers,
                      cm.fontFamily('mono'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.flexShrink(0),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(1.5),
                        cm.h(1.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('success'),
                        cm.display('block'),
                      )}
                      aria-hidden="true"
                    />
                    98%
                  </span>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.demo.result1Body',
                    {},
                    {
                      defaultValue:
                        'The introduction of the Redis caching layer reduces median API latency by approximately 45ms for read-heavy endpoints. Write operations incur a slight penalty of 2-3ms for cache invalidation.',
                    },
                  )}
                </p>
                <div className={cm.cn(cm.sp('mt', 3), cm.flex({ gap: 'sm' }))}>
                  <span
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.cornerRadius('md'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface'),
                      cm.bgColor('primary', 10),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(4),
                        cm.h(4),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.textColor('white'),
                        cm.textSize({ px: 10 }),
                      )}
                    >
                      1
                    </span>
                    {t('landing.demo.result1Cite', {}, { defaultValue: 'Section 3.2 Performance' })}
                  </span>
                </div>
              </div>
              {/* Result card 2 */}
              <div
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 5),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.opacity(90),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 3),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.minW(0))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('on-surface-variant'),
                        cm.textSize('sm'),
                      )}
                      aria-hidden="true"
                    >
                      chat
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface-variant'),
                        cm.textTruncate,
                      )}
                    >
                      Slack: #engineering-general
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.bgColor('warning-light'),
                      cm.textColor('warning-text'),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('default'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('medium'),
                      cm.tabularNumbers,
                      cm.fontFamily('mono'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.flexShrink(0),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(1.5),
                        cm.h(1.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('warning'),
                        cm.display('block'),
                      )}
                      aria-hidden="true"
                    />
                    82%
                  </span>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.demo.result2Body',
                    {},
                    {
                      defaultValue:
                        'Sarah Jenkins: Noticing some latency spikes on the user profile endpoint after the deployment. Mike T: Yeah, the caching layer isn\u2019t warming up fast enough. Let\u2019s adjust the TTL.',
                    },
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Trust bar */}
        <section
          className={cm.cn(
            cm.maxW('4xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pb', 20),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.alignItems('center'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.sp('mb', 8),
              cm.textAlign('center'),
            )}
          >
            {t(
              'landing.trust.heading',
              { count: '200' },
              { defaultValue: 'Trusted by {{count}}+ engineering and research teams' },
            )}
          </p>
          <div className={cm.cn(cm.flex({ justify: 'center', wrap: 'wrap', gap: 'xl' }))}>
            {TRUST_MARKS.map((mark) => (
              <span
                key={mark}
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {mark}
              </span>
            ))}
          </div>
        </section>

        {/* Dialogue with the archive — chat + citations split */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('pb', 20))}>
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.sp('mb', 12),
              cm.textAlign('center'),
            )}
          >
            {t('landing.dialogue.heading', {}, { defaultValue: 'Dialogue with the Archive' })}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.alignItems('start'),
            )}
          >
            {/* Chat interface */}
            <div
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(7),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.sp('p', 6),
                cm.shadow('lg'),
                cm.shadowColor('on-surface', 5),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.display('flex'),
                cm.flexDirection('col'),
              )}
              data-mol-id="chat-demo"
            >
              <div className={cm.cn(cm.flex1, cm.flex({ direction: 'col', gap: 'lg' }))}>
                {/* User message */}
                <div className={cm.cn(cm.flex({ justify: 'end' }))}>
                  <div
                    className={cm.cn(
                      cm.bgColor('surface-container-lowest'),
                      cm.sp('px', 5),
                      cm.sp('py', 4),
                      cm.cornerRadius('xl'),
                      cm.cornerRadius('sm', 'top-right'),
                      cm.shadow('sm'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 15),
                      cm.maxW({ percent: 85 }),
                    )}
                  >
                    <p className={cm.cn(cm.textSize('sm'))}>
                      {t(
                        'landing.chat.question',
                        {},
                        {
                          defaultValue:
                            'Summarize the Q3 product roadmap decisions regarding the mobile app redesign.',
                        },
                      )}
                    </p>
                  </div>
                </div>
                {/* Assistant response */}
                <div className={cm.cn(cm.flex({ justify: 'start' }))}>
                  <div
                    className={cm.cn(
                      cm.bgColor('primary-fixed', 20),
                      cm.sp('px', 5),
                      cm.sp('py', 4),
                      cm.cornerRadius('xl'),
                      cm.cornerRadius('sm', 'top-left'),
                      cm.shadow('sm'),
                      cm.maxW({ percent: 90 }),
                    )}
                  >
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('mb', 3))}>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('primary'),
                          cm.textSize('sm'),
                        )}
                        aria-hidden="true"
                      >
                        auto_awesome
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('medium'),
                          cm.textColor('primary'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                      >
                        {t(
                          'landing.chat.brandLabel',
                          { app: APP_NAME },
                          { defaultValue: '{{app}}' },
                        )}
                      </span>
                    </div>
                    <p
                      className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'), cm.sp('mb', 3))}
                    >
                      {t(
                        'landing.chat.answer1',
                        {},
                        {
                          defaultValue:
                            'Based on the Q3 planning documents and related slack discussions, the mobile app redesign will focus primarily on the navigation structure and offline capabilities.',
                        },
                      )}
                    </p>
                    <p className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}>
                      {t(
                        'landing.chat.answer2Lead',
                        {},
                        {
                          defaultValue:
                            'The team decided to deprioritize the dark mode implementation',
                        },
                      )}
                      <span
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(1),
                          cm.sp('px', 1.5),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('md'),
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface'),
                          cm.bgColor('primary', 10),
                          cm.sp('mx', 1),
                          cm.verticalAlign('middle'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.w(3),
                            cm.h(3),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary'),
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.justifyContent('center'),
                            cm.textColor('white'),
                            cm.textSize({ px: 8 }),
                          )}
                        >
                          1
                        </span>
                      </span>
                      {t(
                        'landing.chat.answer2Middle',
                        {},
                        { defaultValue: 'in favor of stabilizing the offline sync engine' },
                      )}
                      <span
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(1),
                          cm.sp('px', 1.5),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('md'),
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface'),
                          cm.bgColor('primary', 10),
                          cm.sp('mx', 1),
                          cm.verticalAlign('middle'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.w(3),
                            cm.h(3),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary'),
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.justifyContent('center'),
                            cm.textColor('white'),
                            cm.textSize({ px: 8 }),
                          )}
                        >
                          2
                        </span>
                      </span>
                      {t(
                        'landing.chat.answer2Tail',
                        {},
                        { defaultValue: 'which was deemed critical for enterprise users.' },
                      )}
                    </p>
                  </div>
                </div>
              </div>
              {/* Input area */}
              <div
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 2),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.display('flex'),
                  cm.alignItems('center'),
                )}
              >
                <input
                  type="text"
                  placeholder={t(
                    'landing.chat.placeholder',
                    {},
                    { defaultValue: 'Follow up question...' },
                  )}
                  className={cm.cn(
                    cm.flex1,
                    cm.textSize('sm'),
                    cm.bgColor('transparent'),
                    cm.borderStyle('none'),
                    cm.outline('none'),
                    cm.sp('p', 3),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                  )}
                  aria-label={t(
                    'landing.chat.placeholder',
                    {},
                    { defaultValue: 'Follow up question...' },
                  )}
                />
                <span
                  role="img"
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-variant'),
                    cm.transition('colors'),
                  )}
                  aria-label={t('landing.chat.send', {}, { defaultValue: 'Send' })}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    send
                  </span>
                </span>
              </div>
            </div>

            {/* Citation panel */}
            <div
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(5),
                cm.bgColor('surface-container'),
                cm.cornerRadius('xl'),
                cm.sp('p', 6),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
              )}
              data-mol-id="citation-demo"
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('mb', 6),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.sp('pb', 4),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textColor('on-surface-variant'),
                    cm.textSize('sm'),
                  )}
                  aria-hidden="true"
                >
                  library_books
                </span>
                <h3 className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                  {t('landing.citations.heading', {}, { defaultValue: 'Source Citations' })}
                </h3>
              </div>
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xl' }))}>
                {/* Source 1 */}
                <div className={cm.cn(cm.position('relative'), cm.sp('pl', 6))}>
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', 2),
                      cm.offset('top', 2),
                      cm.offset('bottom', 0),
                      cm.w('px'),
                      cm.bgColor('outline-variant', 40),
                    )}
                    aria-hidden="true"
                  />
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', 0),
                      cm.offset('top', 0),
                      cm.w(4),
                      cm.h(4),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('white'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.zIndex(10),
                    )}
                  >
                    1
                  </div>
                  <div
                    className={cm.cn(
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('lg'),
                      cm.sp('p', 4),
                      cm.shadow('sm'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 15),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('mb', 2),
                        cm.gap(2),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        Q3_Planning_Minutes.pdf
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.tabularNumbers,
                          cm.textColor('success-text'),
                          cm.bgColor('success-light'),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                          cm.flexShrink(0),
                        )}
                      >
                        {t(
                          'landing.citations.relevance',
                          { score: '0.94' },
                          { defaultValue: 'Relevance: {{score}}' },
                        )}
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.bgColor({ var: '--color-code-block' }),
                        cm.textColor({ var: '--color-code-text' }),
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.sp('p', 3),
                        cm.cornerRadius('md'),
                        cm.sp('mt', 2),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {t(
                        'landing.citations.source1Quote',
                        {},
                        {
                          defaultValue:
                            '"Vote: Unanimous agreement to push Dark Mode to Q4. Engineering resources (2 FTEs) to be reallocated to the SQLite sync issues identified in last month\'s post-mortem."',
                        },
                      )}
                    </div>
                  </div>
                </div>
                {/* Source 2 */}
                <div className={cm.cn(cm.position('relative'), cm.sp('pl', 6))}>
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', 2),
                      cm.offset('top', 2),
                      cm.offset('bottom', 0),
                      cm.w('px'),
                      cm.bgColor('outline-variant', 40),
                    )}
                    aria-hidden="true"
                  />
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', 0),
                      cm.offset('top', 0),
                      cm.w(4),
                      cm.h(4),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('white'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.zIndex(10),
                    )}
                  >
                    2
                  </div>
                  <div
                    className={cm.cn(
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('lg'),
                      cm.sp('p', 4),
                      cm.shadow('sm'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 15),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('mb', 2),
                        cm.gap(2),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        Jira: ENT-4092
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.tabularNumbers,
                          cm.textColor('success-text'),
                          cm.bgColor('success-light'),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                          cm.flexShrink(0),
                        )}
                      >
                        {t(
                          'landing.citations.relevance',
                          { score: '0.88' },
                          { defaultValue: 'Relevance: {{score}}' },
                        )}
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.bgColor({ var: '--color-code-block' }),
                        cm.textColor({ var: '--color-code-text' }),
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.sp('p', 3),
                        cm.cornerRadius('md'),
                        cm.sp('mt', 2),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      <span className={cm.textColor('primary-fixed-dim')}>
                        {t(
                          'landing.citations.source2Status',
                          {},
                          { defaultValue: 'Status: IN PROGRESS' },
                        )}
                      </span>
                      <br />
                      {/* Inherits --color-code-text (#d4d0f0) — #57546b
                          (text-on-surface-variant) on the #1e1b2e code block was
                          2.30:1, axe serious; code-text on it = 11.25:1. */}
                      <span>
                        {t('landing.citations.source2Label', {}, { defaultValue: 'Description:' })}
                      </span>{' '}
                      {t(
                        'landing.citations.source2Quote',
                        {},
                        {
                          defaultValue:
                            'Refactor offline sync engine for mobile clients. Blocking enterprise rollout. Priority: CRITICAL.',
                        },
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature grid (app-specific — kept; the design covers the demo surfaces) */}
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
            {t('landing.featuresHeading', {}, { defaultValue: 'Knowledge that explains itself' })}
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
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.when({ on: 'hover' }).shadowColor('primary', 10),
                  cm.transition('all'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.display('inline-flex'),
                    cm.bgColor('surface'),
                    cm.cornerRadius('xl'),
                    cm.shadow('sm'),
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
                  {t(
                    `landing.feature.${f.key}.body`,
                    { appName: APP_NAME },
                    { defaultValue: f.defaultBody },
                  )}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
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
              {t('landing.ctaHeading', {}, { defaultValue: 'Stop searching. Start recalling.' })}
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
                    '14-day trial. No credit card. Connects to Notion, Drive, Confluence, Slack, and GitHub in under 5 minutes.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.shadow('md'),
                cm.shadowColor('primary', 30),
              )}
              style={{ background: BRAND_GRADIENT }}
            >
              {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer — light tonal surface, columns */}
      <footer
        className={cm.cn(cm.sp('py', 12), cm.bgColor('surface-container'), cm.w('full'))}
        data-mol-id="landing-footer"
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.grid({ gap: 'xl' }),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          <div
            className={cm.cn(
              cm.columnSpan(2),
              cm.when({ from: 'md' }).columnSpan(2),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(2),
            )}
          >
            <BrandWordmark as="span" size="sm" footer />
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}' },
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
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              to="/#features"
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              to="/about"
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.alignItems('start'))}>
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t(
                'landing.footer.privacyPolicy',
                {},
                { defaultValue: 'Privacy Policy' },
              )}
              termsLabel={t(
                'landing.footer.termsOfService',
                {},
                { defaultValue: 'Terms of Service' },
              )}
            />
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
export { Landing as LandingPage }
