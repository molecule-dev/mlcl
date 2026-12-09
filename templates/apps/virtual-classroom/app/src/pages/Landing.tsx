import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { CourseTileCard } from '../components/CourseTileCard.js'
import { LiveClassHeroCard } from '../components/LiveClassHeroCard.js'

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.bgColor('surface-container-lowest', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 20),
        )}
      >
        <BrandWordmark withTagline />
        <nav className={cm.cn(cm.flex({ align: 'center', gap: 6 }))}>
          <a
            href="#features"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
            )}
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <a
            href="#schools"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
            )}
          >
            {t('landing.navSchools', {}, { defaultValue: 'For schools' })}
          </a>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              data-mol-id="nav-go-to-dashboard"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.transition('colors'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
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
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary'),
                  cm.textColor('on-secondary'),
                  cm.when({ on: 'hover' }).bgColor('secondary-dark'),
                  cm.transition('colors'),
                  cm.shadow('sm'),
                )}
              >
                {t('landing.navStart', {}, { defaultValue: 'Open a classroom' })}
              </Link>
            </>
          )}
        </nav>
      </header>

      <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('top', -40),
            cm.offset('right', -32),
            cm.h({ rem: 36 }),
            cm.w({ rem: 36 }),
            cm.cornerRadius('full'),
            cm.bgColor('primary', 20),
            cm.blur('3xl'),
          )}
        ></div>
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('bottom', -40),
            cm.offset('left', -32),
            cm.h({ rem: 36 }),
            cm.w({ rem: 36 }),
            cm.cornerRadius('full'),
            cm.bgColor('secondary', 15),
            cm.blur('3xl'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.sp('px', 8),
            cm.sp('py', 16),
            cm.maxW('full'),
            cm.position('relative'),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          <div className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }), cm.alignItems('center'))}>
            <div
              className={cm.cn(
                cm.columnSpan(12),
                cm.when({ from: 'lg' }).columnSpan(6),
                cm.stack(6),
              )}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.alignSelf('start'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.h(1.5),
                    cm.w(1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.animation('pulse'),
                  )}
                  aria-hidden="true"
                ></span>
                {t(
                  'landing.eyebrow',
                  {},
                  { defaultValue: 'Live · whiteboard · breakouts · grading' },
                )}
              </span>
              <h1
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  '[font-family:var(--font-headline)]',
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight({ ratio: 1.1 }),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.heroLine1', {}, { defaultValue: 'Where every classroom' })}{' '}
                {t('landing.heroLine2', {}, { defaultValue: 'feels in the room.' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                  cm.maxW('xl'),
                )}
              >
                {t(
                  'landing.heroBody',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} brings live video, whiteboard, breakouts, chat, and assignments into one warm, scholarly home. Built for instructors who want fewer tabs and more attention.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.flexWrap('wrap'))}>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 2 }),
                    cm.fontWeight('bold'),
                    cm.sp('px', 8),
                    cm.sp('py', 3.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('secondary'),
                    cm.textColor('on-secondary'),
                    cm.when({ on: 'hover' }).bgColor('secondary-dark'),
                    cm.transition('colors'),
                    cm.shadow('md'),
                  )}
                >
                  {t('landing.ctaPrimary', {}, { defaultValue: 'Start a free term' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 2 }),
                    cm.fontWeight('semibold'),
                    cm.sp('px', 6),
                    cm.sp('py', 3.5),
                    cm.cornerRadius('full'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('primary', 10),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                    play_circle
                  </span>
                  {t('landing.ctaSecondary', {}, { defaultValue: 'Watch a class tour' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 4 }),
                  cm.sp('pt', 4),
                  cm.flexWrap('wrap'),
                )}
              >
                <div
                  className={cm.cn(cm.flex({ align: 'center' }), cm.spaceBetween(-2, 'horizontal'))}
                >
                  {['Aiyana', 'Kenji', 'Priya', 'Liam'].map((seed, i) => (
                    <img
                      key={seed}
                      alt=""
                      src={`https://picsum.photos/seed/aula-landing-${i}/120/120`}
                      className={cm.cn(
                        cm.h(9),
                        cm.w(9),
                        cm.cornerRadius('full'),
                        cm.borderWidth(2),
                        cm.borderColor('surface'),
                        cm.objectFit('cover'),
                      )}
                    />
                  ))}
                </div>
                <div className={cm.cn(cm.stack(0))}>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      'landing.socialProofTitle',
                      {},
                      { defaultValue: '14,200+ classes hosted this term' },
                    )}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'landing.socialProofBody',
                      {},
                      {
                        defaultValue:
                          'Used by 380 schools, bootcamps, and corporate trainers worldwide.',
                      },
                    )}
                  </p>
                </div>
              </div>
            </div>
            <div className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(6))}>
              <LiveClassHeroCard
                courseTitle={t(
                  'landing.demoCourse',
                  {},
                  { defaultValue: 'World Literature · LIT 240' },
                )}
                classTitle={t(
                  'landing.demoTitle',
                  {},
                  { defaultValue: 'Magical realism — Borges & Murakami' },
                )}
                instructor={t('landing.demoInstructor', {}, { defaultValue: 'Prof. Imani Davies' })}
                participantCount={28}
                isLive
              />
            </div>
          </div>
        </div>
      </section>

      <section
        id="features"
        className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
      >
        <div className={cm.cn(cm.stack(2), cm.sp('mb', 10))}>
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('landing.featuresEyebrow', {}, { defaultValue: 'Built for live' })}
          </span>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
              cm.textColor('on-surface'),
              cm.maxW('2xl'),
            )}
          >
            {t(
              'landing.featuresTitle',
              {},
              { defaultValue: 'Everything a class needs, in one focused tab.' },
            )}
          </h2>
        </div>
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {[
            {
              icon: 'video_call',
              title: t('landing.feat1Title', {}, { defaultValue: 'Cinematic video grid' }),
              body: t(
                'landing.feat1Body',
                {},
                {
                  defaultValue:
                    'Auto-laid spotlight + gallery, active-speaker accents, and a draggable picture-in-picture for instructors.',
                },
              ),
              tone: cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container')),
            },
            {
              icon: 'edit_square',
              title: t('landing.feat2Title', {}, { defaultValue: 'Whiteboard that thinks aloud' }),
              body: t(
                'landing.feat2Body',
                {},
                {
                  defaultValue:
                    'Infinite canvas, laser pointer, eight-swatch palette, and persistent sessions per course.',
                },
              ),
              tone: cm.cn(cm.bgColor('secondary', 15), cm.textColor('secondary-dark')),
            },
            {
              icon: 'meeting_room',
              title: t('landing.feat3Title', {}, { defaultValue: 'Breakouts in two clicks' }),
              body: t(
                'landing.feat3Body',
                {},
                {
                  defaultValue:
                    'Auto-shuffle students into rooms, broadcast announcements, and pull everyone back with a tap.',
                },
              ),
              tone: cm.cn(cm.bgColor('tertiary-container'), cm.textColor('on-tertiary-container')),
            },
            {
              icon: 'assignment',
              title: t('landing.feat4Title', {}, { defaultValue: 'Assignments + gradebook' }),
              body: t(
                'landing.feat4Body',
                {},
                {
                  defaultValue:
                    'Rubrics, file submissions, inline feedback, and a calm gradebook that keeps the parents informed.',
                },
              ),
              tone: cm.cn(cm.bgColor('success', 15), cm.textColor('success')),
            },
            {
              icon: 'forum',
              title: t('landing.feat5Title', {}, { defaultValue: 'Chat with class context' }),
              body: t(
                'landing.feat5Body',
                {},
                {
                  defaultValue:
                    'Threaded chat per class, pinned summaries, and instructor-only side channels for whisper coaching.',
                },
              ),
              tone: cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container')),
            },
            {
              icon: 'shield_person',
              title: t('landing.feat6Title', {}, { defaultValue: 'Safe by default' }),
              body: t(
                'landing.feat6Body',
                {},
                {
                  defaultValue:
                    'SSO with district directories, age-appropriate moderation, and audit logs for every classroom.',
                },
              ),
              tone: cm.cn(cm.bgColor('secondary', 15), cm.textColor('secondary-dark')),
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(3),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.transition('shadow'),
              )}
            >
              <div
                className={cm.cn(
                  cm.h(11),
                  cm.w(11),
                  cm.cornerRadius('xl'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  feat.tone,
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}>
                  {feat.icon}
                </span>
              </div>
              <h3
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {feat.title}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {feat.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="schools"
        className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
      >
        <div className={cm.cn(cm.stack(2), cm.sp('mb', 8))}>
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('landing.previewEyebrow', {}, { defaultValue: 'Tour the catalogue' })}
          </span>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'landing.previewTitle',
              {},
              { defaultValue: 'Courses your students will actually open.' },
            )}
          </h2>
        </div>
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          <CourseTileCard
            id="prev-1"
            title={t('landing.previewCourse1', {}, { defaultValue: 'Modern Macroeconomics' })}
            code="ECN 312"
            instructor={t('landing.previewInstructor1', {}, { defaultValue: 'Dr. Idris Halloway' })}
            level="INTERMEDIATE"
            imageSeed="aula-prev-1"
            progressPercent={72}
            lessonsRemaining={3}
          />
          <CourseTileCard
            id="prev-2"
            title={t('landing.previewCourse2', {}, { defaultValue: 'Studio Painting II' })}
            code="ART 220"
            instructor={t('landing.previewInstructor2', {}, { defaultValue: 'Prof. Lila Marin' })}
            level="ADVANCED"
            imageSeed="aula-prev-2"
            progressPercent={45}
            lessonsRemaining={6}
          />
          <CourseTileCard
            id="prev-3"
            title={t('landing.previewCourse3', {}, { defaultValue: 'Intro to Data Ethics' })}
            code="CSC 140"
            instructor={t('landing.previewInstructor3', {}, { defaultValue: 'Dr. Naomi Wren' })}
            level="BEGINNER"
            imageSeed="aula-prev-3"
            progressPercent={20}
            lessonsRemaining={10}
            enrolled={false}
          />
        </div>
      </section>

      <section
        className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius({ rem: 2 }),
            cm.sp('p', 12),
            cm.textColor('on-primary'),
            cm.shadow('xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientVia('primary-dark'),
            cm.gradientTo('tertiary'),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -32),
              cm.offset('top', -32),
              cm.h(80),
              cm.w(80),
              cm.cornerRadius('full'),
              cm.bgColor('secondary', 40),
              cm.blur('3xl'),
            )}
          ></div>
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('left', -32),
              cm.offset('bottom', -32),
              cm.h(80),
              cm.w(80),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
          ></div>
          <div
            className={cm.cn(
              cm.flex({ justify: 'between', align: 'center', gap: 8 }),
              cm.position('relative'),
              cm.zIndex(10),
              cm.flexWrap('wrap'),
            )}
          >
            <div className={cm.cn(cm.maxW('xl'), cm.stack(4))}>
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                )}
              >
                {t(
                  'landing.ctaTitle',
                  {},
                  { defaultValue: 'Open your first classroom in under three minutes.' },
                )}
              </h2>
              <p className={cm.cn(cm.textSize('base'), cm.opacity(90), cm.lineHeight('relaxed'))}>
                {t(
                  'landing.ctaBody',
                  {},
                  {
                    defaultValue:
                      "We'll spin up a sample course, invite a co-teacher, and show you how to flip a class into breakouts before the bell rings.",
                  },
                )}
              </p>
            </div>
            <Link
              to="/signup"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.fontWeight('bold'),
                cm.sp('py', 4),
                cm.sp('px', 7),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.textSize('sm'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
                cm.transition('transform'),
              )}
            >
              {t('landing.ctaButton', {}, { defaultValue: 'Create your school' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                arrow_forward
              </span>
            </Link>
          </div>
        </div>
      </section>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-low'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 8),
            cm.sp('py', 12),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.gap(10),
          )}
        >
          <div className={cm.cn(cm.stack(3))}>
            <BrandWordmark as="span" footer />
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.maxW('xs'),
              )}
            >
              {t(
                'landing.footerCopy',
                { year: new Date().getFullYear(), appName: APP_NAME },
                { defaultValue: '© {{year}} {{appName}}. Made with care for educators.' },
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
          <div className={cm.cn(cm.stack(3))}>
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.legalHeading', {}, { defaultValue: 'Legal' })}
            </h3>
            <nav className={cm.cn(cm.stack(2))}>
              <Link
                to="/privacy"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.footer.privacy', {}, { defaultValue: 'Privacy Policy' })}
              </Link>
              <Link
                to="/terms"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.footer.terms', {}, { defaultValue: 'Terms of Service' })}
              </Link>
            </nav>
          </div>
          <div className={cm.cn(cm.stack(3))}>
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.supportHeading', {}, { defaultValue: 'Support' })}
            </h3>
            <nav className={cm.cn(cm.stack(2))}>
              <Link
                to="/about"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
              </Link>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
              <a
                href="mailto:hello@aula.school"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.contact', {}, { defaultValue: 'Contact' })}
              </a>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
