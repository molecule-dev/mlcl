import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { RecordingCard } from '../components/RecordingCard.js'

const SAMPLE_RECORDINGS = [
  {
    id: 'demo-1',
    title: 'Sprint demo: new comments timeline',
    thumbnail_url: null,
    duration_seconds: 247,
    view_count: 412,
    visibility: 'team' as const,
    status: 'ready' as const,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
    posterEmoji: '🎯',
  },
  {
    id: 'demo-2',
    title: 'Bug repro: focus loop on ResetPassword',
    thumbnail_url: null,
    duration_seconds: 132,
    view_count: 64,
    visibility: 'private' as const,
    status: 'processing' as const,
    created_at: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    posterEmoji: '🐛',
  },
  {
    id: 'demo-3',
    title: 'Onboarding walkthrough — admin tools',
    thumbnail_url: null,
    duration_seconds: 542,
    view_count: 1823,
    visibility: 'public' as const,
    status: 'ready' as const,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    posterEmoji: '🚀',
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.surface,
        cm.minH('screen'),
        cm.textColor('on-surface'),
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
          cm.backdropBlur('md'),
          cm.bgColor('surface', 80),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
        )}
      >
        <BrandWordmark size="lg" />
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 6 }),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
          )}
        >
          <a
            href="#features"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
            )}
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <a
            href="#preview"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
            )}
          >
            {t('landing.nav.preview', {}, { defaultValue: 'Preview' })}
          </a>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          {isAuthenticated ? (
            <Link
              to="/library"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.fontWeight('semibold'),
                cm.cornerRadius('lg'),
                cm.textColor('white'),
                cm.bgColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.shadow('md'),
                cm.shadowColor('primary', 25),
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
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('block'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="landing-nav-cta"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('lg'),
                  cm.textColor('white'),
                  cm.bgColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 25),
                  cm.transition('colors'),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className={cm.cn(cm.stack(16), cm.sp('px', 8), cm.sp('py', 16))}>
        <section
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'xl' }),
            cm.maxW('2xl'),
            cm.sp('mx', 'auto'),
            cm.alignItems('center'),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'md' }).maxW({ px: 1200 }),
          )}
        >
          <div className={cm.stack(6)}>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
                cm.fontFamily('display'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.hero.title',
                {},
                { defaultValue: 'Record once. Share everywhere. Watch the impact.' },
              )}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('lg'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.hero.subtitle',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} captures async screencasts with audio, comments, and viewer analytics — so design reviews, bug reports, and walkthroughs travel further than any meeting could.',
                },
              )}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 3, wrap: 'wrap' }))}>
              <Link
                to="/signup"
                data-mol-id="landing-hero-cta"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.flex({ align: 'center', gap: 2, justify: 'center' }),
                  cm.cornerRadius('xl'),
                  cm.textColor('white'),
                  cm.bgColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 25),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                  aria-hidden="true"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  videocam
                </span>
                {t('landing.hero.primaryCta', {}, { defaultValue: 'Start recording free' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(2),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).borderColor('outline'),
                  cm.transition('colors'),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                {t('landing.hero.secondaryCta', {}, { defaultValue: 'Watch a 60s demo' })}
              </Link>
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.hero.socialProof',
                {},
                { defaultValue: '3.2M recordings shared this month' },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 6 }),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('semibold'),
              )}
            >
              <span className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('success'))}
                >
                  verified
                </span>
                {t('landing.hero.proof.free', {}, { defaultValue: 'Free forever tier' })}
              </span>
              <span className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                {/* cyan-500 was 2.36:1 on white (axe fail); cyan-700 ≈ 4.8:1 */}
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('cyan-700'))}
                >
                  shield
                </span>
                {t('landing.hero.proof.privacy', {}, { defaultValue: 'SOC 2 ready' })}
              </span>
            </div>
          </div>

          {/* Video player mockup — dark frame, REC pill, playback bar with
              time-coded comment pins (the design's hero product shot) */}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.w('full'),
              cm.aspectRatio('video'),
              cm.bgColor({ var: '--color-brand-deep-a' }),
              cm.cornerRadius('2xl'),
              cm.shadow('2xl'),
              cm.overflow('hidden'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
            )}
            aria-hidden="true"
          >
            <img
              alt=""
              src="https://picsum.photos/seed/glint-hero-player/1280/720"
              className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'), cm.opacity(80))}
              loading="eager"
            />
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.position('absolute'),
                cm.offset('top', 4),
                cm.offset('left', 4),
                cm.bgColor('black', 50),
                cm.backdropBlur('md'),
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('white', undefined, 10),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(2.5),
                  cm.h(2.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('red-500'),
                  cm.animation('pulse'),
                  cm.shadow({ x: 0, y: 0, blur: 15, color: { rgb: [239, 68, 68], alpha: 0.4 } }),
                )}
              />
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                )}
              >
                REC 00:47
              </span>
            </div>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.offset('right', 0),
                cm.sp('p', 4),
                cm.gradientDirection('t'),
                cm.gradientFrom('black', 80),
                cm.gradientTo('transparent'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w('full'),
                  cm.h(1.5),
                  cm.bgColor('white', 20),
                  cm.cornerRadius('full'),
                  cm.position('relative'),
                  cm.overflow('visible'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', 0),
                    cm.offset('left', 0),
                    cm.h('full'),
                    cm.w({ percent: 45 }),
                    cm.cornerRadius('full'),
                    cm.gradientDirection('r'),
                    cm.gradientFrom({ var: '--color-brand-gradient-from' }),
                    cm.gradientTo({ var: '--color-brand-gradient-to' }),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.offset('left', { percent: 20 }),
                    cm.w(2.5),
                    cm.h(2.5),
                    cm.cornerRadius('full'),
                    cm.bgColor({ var: '--color-brand-gradient-to' }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--color-brand-deep-a' }),
                    cm.shadow({ x: 0, y: 0, blur: 8, color: { rgb: [6, 182, 212], alpha: 0.6 } }),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.offset('left', { percent: 35 }),
                    cm.w(2.5),
                    cm.h(2.5),
                    cm.cornerRadius('full'),
                    cm.bgColor({ var: '--color-brand-gradient-to' }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--color-brand-deep-a' }),
                    cm.shadow({ x: 0, y: 0, blur: 8, color: { rgb: [6, 182, 212], alpha: 0.6 } }),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.offset('left', { percent: 80 }),
                    cm.w(2.5),
                    cm.h(2.5),
                    cm.cornerRadius('full'),
                    cm.bgColor({ var: '--color-brand-gradient-to' }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--color-brand-deep-a' }),
                    cm.shadow({ x: 0, y: 0, blur: 8, color: { rgb: [6, 182, 212], alpha: 0.6 } }),
                  )}
                />
              </div>
            </div>
          </div>
        </section>

        <section
          id="features"
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.maxW('2xl'),
            cm.sp('mx', 'auto'),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.when({ from: 'md' }).maxW({ px: 1200 }),
          )}
        >
          {[
            {
              icon: 'videocam',
              title: t('landing.feature.capture.title', {}, { defaultValue: 'One-tap capture' }),
              body: t(
                'landing.feature.capture.body',
                {},
                {
                  defaultValue:
                    'Browser, desktop, and mobile recording with mic, cam, and drawing.',
                },
              ),
            },
            {
              icon: 'forum',
              title: t(
                'landing.feature.comments.title',
                {},
                { defaultValue: 'Time-coded comments' },
              ),
              body: t(
                'landing.feature.comments.body',
                {},
                { defaultValue: 'Reviewers leave threaded comments pinned to exact frames.' },
              ),
            },
            {
              icon: 'insights',
              title: t(
                'landing.feature.analytics.title',
                {},
                { defaultValue: 'Engagement analytics' },
              ),
              body: t(
                'landing.feature.analytics.body',
                {},
                {
                  defaultValue:
                    'See who watched, when they dropped off, and where they re-watched.',
                },
              ),
            },
          ].map((feature) => (
            <div
              key={feature.icon}
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(3),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-lowest'),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.transition('transform'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(12),
                  cm.h(12),
                  cm.cornerRadius('xl'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom({ var: '--color-brand-gradient-from' }, 15),
                  cm.gradientTo({ var: '--color-brand-gradient-to' }, 15),
                  cm.textColor({ var: '--color-brand-gradient-from' }),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>{feature.icon}</span>
              </div>
              <h3
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.textColor('on-surface'),
                )}
              >
                {feature.title}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {feature.body}
              </p>
            </div>
          ))}
        </section>

        <section
          id="preview"
          className={cm.cn(
            cm.maxW('2xl'),
            cm.sp('mx', 'auto'),
            cm.when({ from: 'md' }).maxW({ px: 1200 }),
          )}
        >
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 6),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'landing.preview.title',
              { appName: APP_NAME },
              { defaultValue: 'See real {{appName}} clips in action' },
            )}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {SAMPLE_RECORDINGS.map((rec) => (
              <RecordingCard key={rec.id} recording={rec} />
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.maxW('xl'),
            cm.sp('p', 8),
            cm.sp('mx', 'auto'),
            cm.cornerRadius({ rem: 2 }),
            cm.textAlign('center'),
            cm.gradientDirection('br'),
            cm.gradientFrom({ var: '--color-brand-gradient-from' }),
            cm.gradientTo({ var: '--color-brand-gradient-to' }),
            cm.textColor('white'),
            cm.shadow('2xl'),
            cm.shadowColor({ var: '--color-brand-gradient-from' }, 30),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('top', -20),
              cm.offset('right', -20),
              cm.w(72),
              cm.h(72),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
          />
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.letterSpacing('tight'),
              cm.position('relative'),
            )}
          >
            {t(
              'landing.cta.title',
              { appName: APP_NAME },
              { defaultValue: 'Ship better feedback. Start with {{appName}}.' },
            )}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 3),
              cm.opacity(90),
              cm.position('relative'),
            )}
          >
            {t(
              'landing.cta.body',
              {},
              {
                defaultValue:
                  'Free for unlimited 5-minute clips. Upgrade once your team is hooked.',
              },
            )}
          </p>
          <Link
            to="/signup"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.sp('mt', 6),
              cm.fontWeight('bold'),
              cm.display('inline-block'),
              cm.cornerRadius('full'),
              cm.bgColor('surface'),
              cm.textColor({ var: '--color-brand-gradient-from' }),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
              cm.position('relative'),
            )}
          >
            {t('landing.cta.button', {}, { defaultValue: 'Start recording free' })}
          </Link>
        </section>
      </main>

      {/* Footer — the design's slate-50 rounded band: brand, links, © */}
      <footer
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
          cm.cornerRadius('3xl', 'top'),
          cm.sp('mt', 20),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
            cm.sp('px', 8),
            cm.sp('py', 12),
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.textSize('sm'),
          )}
        >
          {/* footer lockup: shared BrandWordmark (footer variant keeps the
              per-page brand-wordmark e2e contract header-scoped) */}
          <BrandWordmark as="span" size="md" footer />
          <nav className={cm.cn(cm.flex({ align: 'center', gap: 4, wrap: 'wrap' }))}>
            <a
              href="#features"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor({ var: '--color-brand-gradient-to' }),
                cm.transition('colors'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor({ var: '--color-brand-gradient-to' }),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor({ var: '--color-brand-gradient-to' }),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link
              to="/signup"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor({ var: '--color-brand-gradient-to' }),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
            </Link>
          </nav>
          <span className={cm.textColor('on-surface-variant')}>
            {t(
              'landing.footer.copy',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}}. Async, made luminous.' },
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
          </span>
        </div>
      </footer>
    </div>
  )
}
