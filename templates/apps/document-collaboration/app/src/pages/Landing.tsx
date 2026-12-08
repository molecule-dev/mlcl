import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { loadContent } from '../config.js'

const FEATURES = [
  {
    key: 'realtime',
    icon: 'edit_note',
    defaultTitle: 'Real-time co-writing',
    defaultBody:
      'See cursors and selections from every collaborator. No saving, no collisions, no lost paragraphs.',
  },
  {
    key: 'comments',
    icon: 'forum',
    defaultTitle: 'Threads in the margin',
    defaultBody:
      'Resolve, reopen, or @mention. Inline conversations live where the prose actually lives.',
  },
  {
    key: 'history',
    icon: 'history',
    defaultTitle: 'A history you can trust',
    defaultBody:
      'Every revision saved, named, and diffed. Restore, branch, or just rest knowing nothing is gone.',
  },
  {
    key: 'sharing',
    icon: 'group',
    defaultTitle: 'Permissions that respect drafts',
    defaultBody:
      'Public, restricted, or private — fine-grained roles for editors, commenters, and viewers.',
  },
] as const

/* Social-proof wordmarks — grayscale publication names, mixed serif/sans
   per the design's logo band. */
const PROOF = [
  {
    key: 'editorial',
    defaultLabel: 'The Chronicle',
    get className() {
      return getClassMap().cn(getClassMap().fontFamily('serif'), getClassMap().fontWeight('bold'))
    },
  },
  {
    key: 'authors',
    defaultLabel: 'Atelier Press',
    get className() {
      return getClassMap().cn(
        getClassMap().fontFamily('sans'),
        getClassMap().fontWeight('bold'),
        getClassMap().letterSpacing('tight'),
      )
    },
  },
  {
    key: 'agencies',
    defaultLabel: 'Novella',
    get className() {
      return getClassMap().cn(
        getClassMap().fontFamily('serif'),
        getClassMap().italic,
        getClassMap().fontWeight('bold'),
      )
    },
  },
  {
    key: 'newsrooms',
    defaultLabel: 'Folio',
    get className() {
      return getClassMap().cn(
        getClassMap().fontFamily('sans'),
        getClassMap().fontWeight('bold'),
        getClassMap().textTransform('uppercase'),
      )
    },
  },
  {
    key: 'quarterly',
    defaultLabel: 'Quarterly',
    get className() {
      return getClassMap().cn(getClassMap().fontFamily('serif'), getClassMap().fontWeight('bold'))
    },
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface', 90),
          cm.backdropBlur(),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('mx', 'auto'),
          )}
        >
          <BrandWordmark />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.display('inline-flex'),
                    cm.minH({ px: 36 }),
                    cm.alignItems('center'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Log in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Start writing' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — centered, live-badge + gradient headline. */}
        <section className={cm.cn(cm.sp('pt', 24), cm.sp('pb', 16), cm.sp('px', 6))}>
          <div className={cm.cn(cm.maxW('4xl'), cm.sp('mx', 'auto'), cm.textAlign('center'))}>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.sp('mb', 8),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('full'),
                cm.bgColor('primary-light'),
                cm.textColor('primary-dark'),
              )}
            >
              <span
                className={cm.cn(cm.position('relative'), cm.display('flex'), cm.h(2), cm.w(2))}
                aria-hidden="true"
              >
                <span
                  className={cm.cn(
                    cm.animation('ping'),
                    cm.position('absolute'),
                    cm.display('inline-flex'),
                    cm.h('full'),
                    cm.w('full'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.opacity(75),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.position('relative'),
                    cm.display('inline-flex'),
                    cm.cornerRadius('full'),
                    cm.h(2),
                    cm.w(2),
                    cm.bgColor('primary'),
                  )}
                />
              </span>
              {t('landing.eyebrow', {}, { defaultValue: 'Used by 50k+ writers' })}
            </span>
            <h1
              className={cm.cn(
                cm.sp('mt', 8),
                cm.fontWeight('extrabold'),
                cm.sp('mb', 6),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('7xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.maxW('4xl'),
                cm.sp('mx', 'auto'),
                cm.lineHeight('tight'),
              )}
            >
              {t('landing.heroTitle', {}, { defaultValue: 'Think together,' })}{' '}
              <span
                className={cm.cn(
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('accent-cyan'),
                  cm.bgClip('text'),
                  cm.textColor('transparent'),
                )}
              >
                {t('landing.heroTitleAccent', {}, { defaultValue: 'write forever' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.sp('mb', 10),
                cm.textSize('xl'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                {},
                {
                  defaultValue:
                    'A thoughtful, collaborative workspace designed for literary precision. Write, edit, and refine in real-time without losing focus.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('medium'),
                  cm.textSize('lg'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 25),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Start writing free' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('medium'),
                  cm.textSize('lg'),
                  cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
                  play_circle
                </span>
                {t('landing.watchDemo', {}, { defaultValue: 'Watch demo' })}
              </Link>
            </div>
          </div>
        </section>

        {/* Editor preview — a live manuscript with collaborator cursors. */}
        <section className={cm.cn(cm.sp('px', 6), cm.sp('pb', 24))}>
          <div
            className={cm.cn(cm.position('relative'), cm.maxW({ px: 900 }), cm.sp('mx', 'auto'))}
          >
            <div
              className={cm.cn(
                cm.sp('pt', 12),
                cm.sp('px', 8),
                cm.when({ from: 'md' }).sp('p', 16),
                cm.when({ from: 'md' }).sp('pt', 12),
                cm.position('relative'),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.overflow('hidden'),
                cm.minH({ px: 500 }),
              )}
            >
              {/* Mac window dots */}
              <div
                className={cm.cn(
                  cm.flex({ gap: 2 }),
                  cm.position('absolute'),
                  cm.offset('top', 4),
                  cm.offset('left', 4),
                )}
                aria-hidden="true"
              >
                <span
                  className={cm.cn(
                    cm.w(3),
                    cm.h(3),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-high'),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.w(3),
                    cm.h(3),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-high'),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.w(3),
                    cm.h(3),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-high'),
                  )}
                />
              </div>
              <div
                className={cm.cn(
                  cm.fontFamily('editor'),
                  cm.position('relative'),
                  cm.textSize('lg'),
                  cm.when({ from: 'md' }).textSize('xl'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface'),
                )}
              >
                <h2
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 8),
                    cm.when({ from: 'md' }).textSize('4xl'),
                  )}
                >
                  {t(
                    'landing.preview.docTitle',
                    {},
                    { defaultValue: 'The Nature of Collaboration' },
                  )}
                </h2>
                <div className={cm.stack(6)}>
                  <p>
                    {t(
                      'landing.preview.p1a',
                      {},
                      {
                        defaultValue:
                          'When we write together, we are not merely appending words to a document. We are interweaving thoughts, blending distinct voices into a unified narrative. ',
                      },
                    )}
                    <span className={cm.position('relative')}>
                      {t(
                        'landing.preview.p1Cursor',
                        {},
                        { defaultValue: 'The process requires both solitude for deep reflection' },
                      )}
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('right', -1),
                          cm.offset('top', -1),
                          cm.w(0.5),
                          cm.h(6),
                          cm.bgColor('primary'),
                          cm.animation('pulse'),
                        )}
                      />
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('medium'),
                          cm.position('absolute'),
                          cm.offset('top', -7),
                          cm.offset('right', -2),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.sp('px', 1.5),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                          cm.shadow('sm'),
                        )}
                      >
                        {t('landing.preview.editor1', {}, { defaultValue: 'Sarah' })}
                      </span>
                    </span>
                    {t(
                      'landing.preview.p1b',
                      {},
                      { defaultValue: ' and communion for refinement.' },
                    )}
                  </p>
                  <p>
                    {t(
                      'landing.preview.p2a',
                      {},
                      {
                        defaultValue:
                          'Consider the architecture of a great essay. It stands on the foundation of iterative drafts. ',
                      },
                    )}
                    <span className={cm.position('relative')}>
                      <span
                        className={cm.cn(
                          cm.bgColor('accent-cyan', 10),
                          cm.borderWidth(undefined, 'bottom'),
                          cm.borderColor('accent-cyan', undefined, 60),
                        )}
                      >
                        {t(
                          'landing.preview.p2Highlight',
                          {},
                          { defaultValue: 'Every marginal note, every structural shift' },
                        )}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('left', -0.5),
                          cm.offset('top', -1),
                          cm.w(0.5),
                          cm.h(6),
                          cm.bgColor('accent-cyan'),
                        )}
                      />
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('medium'),
                          cm.position('absolute'),
                          cm.offset('top', -7),
                          cm.offset('left', -1),
                          cm.bgColor('accent-cyan'),
                          cm.textColor('on-primary'),
                          cm.sp('px', 1.5),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                          cm.shadow('sm'),
                        )}
                      >
                        {t('landing.preview.editor2', {}, { defaultValue: 'Marcus' })}
                      </span>
                    </span>
                    {t(
                      'landing.preview.p2b',
                      {},
                      { defaultValue: ', contributes to the clarity of the final piece.' },
                    )}
                  </p>
                </div>
              </div>
              {/* Comment pin */}
              <aside
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.position('absolute'),
                  cm.offset('top', 36),
                  cm.offset('right', 4),
                  cm.when({ from: 'md' }).offset('right', 8),
                  cm.when({ from: 'lg' }).offset('right', 14),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.w(48),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mb', 2))}>
                  <span
                    className={cm.cn(
                      cm.w(6),
                      cm.h(6),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.roundedFull,
                      cm.bgColor('primary-light'),
                      cm.textColor('primary-dark'),
                    )}
                    aria-hidden="true"
                  >
                    S
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                    {t('landing.preview.editor1', {}, { defaultValue: 'Sarah' })}
                  </span>
                </div>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'landing.preview.commentBody',
                    {},
                    {
                      defaultValue:
                        'Perhaps we could expand on this metaphor in the next paragraph?',
                    },
                  )}
                </p>
              </aside>
            </div>
          </div>
        </section>

        {/* Social proof — grayscale publication wordmarks. */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface-container-low'),
            cm.sp('py', 10),
            cm.sp('mb', 24),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('px', 6),
              cm.sp('mx', 'auto'),
              cm.textAlign('center'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.sp('mb', 6),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('landing.proofHeading', {}, { defaultValue: 'Trusted by editorial teams at' })}
            </p>
            <div
              className={cm.cn(
                cm.flex({ wrap: 'wrap', justify: 'center', gap: 'lg' }),
                cm.when({ from: 'md' }).gap(16),
                cm.opacity(50),
                cm.grayscale(),
              )}
            >
              {PROOF.map((p) => (
                <span
                  key={p.key}
                  className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), p.className)}
                >
                  {t(`landing.proof.${p.key}`, {}, { defaultValue: p.defaultLabel })}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <div
            className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.sp('mx', 'auto'))}
          >
            <div className={cm.cn(cm.maxW('2xl'), cm.sp('mx', 'auto'), cm.textAlign('center'))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('extrabold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.featuresEyebrow', {}, { defaultValue: 'What you get' })}
              </p>
              <h2
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.featuresHeading',
                  {},
                  { defaultValue: 'A studio for the long-form draft.' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                )}
                style={{ fontFamily: 'Charter, Georgia, serif' }}
              >
                {t(
                  'landing.featuresSubtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} is built around the manuscript — not the meeting, not the inbox.',
                  },
                )}
              </p>
            </div>

            <div className={cm.cn(cm.sp('mt', 12), cm.grid({ cols: 4, gap: 'md' }))}>
              {FEATURES.map((f) => (
                <div
                  key={f.key}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.ring(1),
                    cm.ringColor('outline-variant'),
                    cm.transition('transform'),
                    cm.when({ on: 'hover' }).translateY(-1),
                    cm.when({ on: 'hover' }).shadow('lg'),
                  )}
                >
                  {/* Tile is a separate flex box — see contract-management Landing:
                      sizing/centering on the glyph span loses to the icon class's
                      display:inline-block (loads after utilities). */}
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(12),
                      cm.w(12),
                      cm.flexShrink(0),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('xl'),
                      cm.bgColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary'))}
                      style={{ fontSize: '1.5rem' }}
                    >
                      {f.icon}
                    </span>
                  </span>
                  <h3
                    className={cm.cn(cm.sp('mt', 4), cm.textSize('lg'), cm.fontWeight('extrabold'))}
                  >
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.textSize('sm'),
                      cm.lineHeight('relaxed'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(cm.borderWidth(undefined, 'top'), cm.borderColor('outline-variant'))}
        >
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.sp('mx', 'auto'),
              cm.textAlign('center'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'Open the page. Let the cursor begin.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
              )}
              style={{ fontFamily: 'Charter, Georgia, serif' }}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Free for solo writers. Studio plans for teams of editors, ghostwriters, and reviewers.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.sp('mt', 8),
                cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 25),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.ctaPrimary', {}, { defaultValue: 'Open a studio' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface-container-low'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 8),
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
            cm.sp('mx', 'auto'),
          )}
        >
          <p className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.textSize('sm'))}>
            <BrandWordmark as="span" size="sm" footer />
            <span className={cm.textColor('on-surface-variant')}>
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '\u00a9 {{year}} {{app}}. Think together, write forever.' },
              )}
            </span>
          </p>
          <nav className={cm.cn(cm.flex({ gap: 'md', align: 'center' }), cm.textSize('sm'))}>
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.textDecoration('underline'),
                cm.underlineOffset(4),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
          </nav>
        </div>
      </footer>
    </div>
  )
}

export default Landing
