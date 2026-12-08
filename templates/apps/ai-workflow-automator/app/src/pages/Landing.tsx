/**
 * Landing — public marketing home for Dendrite. Hero with workflow canvas
 * (bezier-connected node cards on a dot grid), features triad, sample
 * templates, pricing teaser, footer. Light Stitch design via .landing-scope.
 */
import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { SafeLink } from '../components/SafeLink.js'
import { WorkflowStatusBadge } from '../components/WorkflowStatusBadge.js'
import { loadContent } from '../config.js'

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      data-mol-id="page-landing"
      // .landing-scope pins the Stitch LIGHT palette inside this wrapper so
      // the landing matches the design regardless of the app's dark default
      // (see the .landing-scope block in index.css).
      className={cm.cn(
        'landing-scope',
        cm.minH('screen'),
        cm.bgColor('white'),
        cm.textColor('slate-800'),
        cm.fontFamily('body'),
        cm.antialiased,
      )}
    >
      {/* Top nav */}
      <header
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.w('full'),
          cm.zIndex(50),
          cm.bgColor('white', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('slate-200'),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.justifyContent('between'),
            cm.alignItems('center'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(8))}>
            <SafeLink
              to="/"
              className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.textColor('violet-700'),
                )}
                aria-hidden="true"
              >
                hub
              </span>
              <span
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('black'),
                  cm.letterSpacing('tighter'),
                  cm.textColor('violet-700'),
                )}
              >
                {t('landing.brand', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
              </span>
            </SafeLink>
            <nav
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
                cm.alignItems('center'),
                cm.gap(6),
              )}
            >
              <a
                href="#features"
                className={cm.cn(
                  cm.textColor('violet-600'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('violet-600'),
                  cm.sp('pb', 1),
                )}
              >
                {t('nav.features', {}, { defaultValue: 'Platform' })}
              </a>
              <a
                href="#templates"
                className={cm.cn(
                  cm.textColor('slate-600'),
                  cm.when({ on: 'hover' }).textColor('violet-500'),
                  cm.transition('colors'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('lg'),
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.when({ on: 'hover' }).bgColor('slate-50'),
                )}
              >
                {t('nav.templates', {}, { defaultValue: 'Workflows' })}
              </a>
              <a
                href="#pricing"
                className={cm.cn(
                  cm.textColor('slate-600'),
                  cm.when({ on: 'hover' }).textColor('violet-500'),
                  cm.transition('colors'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('lg'),
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.when({ on: 'hover' }).bgColor('slate-50'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </a>
            </nav>
          </div>
          <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(4))}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="landing-dashboard"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('white'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('violet-600'),
                  cm.gradientTo('indigo-600'),
                  cm.when({ on: 'hover' }).gradientFrom('violet-500'),
                  cm.when({ on: 'hover' }).gradientTo('indigo-500'),
                  cm.cornerRadius('lg'),
                  cm.shadow('md'),
                  cm.shadowColor('violet-500', 20),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  data-mol-id="landing-signin"
                  className={cm.cn(
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('slate-700'),
                    cm.when({ on: 'hover' }).textColor('violet-600'),
                    cm.when({ on: 'hover' }).bgColor('violet-50'),
                    cm.cornerRadius('lg'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Log In' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-signup"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('white'),
                    cm.gradientDirection('r'),
                    cm.gradientFrom('violet-600'),
                    cm.gradientTo('indigo-600'),
                    cm.when({ on: 'hover' }).gradientFrom('violet-500'),
                    cm.when({ on: 'hover' }).gradientTo('indigo-500'),
                    cm.cornerRadius('lg'),
                    cm.shadow('md'),
                    cm.shadowColor('violet-500', 20),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                  )}
                >
                  {t('common.startFree', {}, { defaultValue: 'Get Started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section
        className={cm.cn(
          cm.sp('pt', 32),
          cm.sp('pb', 20),
          cm.sp('px', 6),
          cm.when({ from: 'lg' }).sp('pt', 40),
          cm.when({ from: 'lg' }).sp('pb', 32),
          cm.overflow('hidden'),
          cm.position('relative'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.bgColor('violet-50', 50),
            cm.zIndex(-10),
            cm.appStyle('fade-bottom-mask'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.display('grid'),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.gap(12),
            cm.when({ from: 'lg' }).gap(8),
            cm.alignItems('center'),
            cm.position('relative'),
          )}
        >
          <div className={cm.maxW('2xl')}>
            {/* Announcement badge */}
            <div
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.bgColor('violet-100'),
                cm.textColor('violet-700'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.sp('mb', 6),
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
                    cm.bgColor('violet-400'),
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
                    cm.bgColor('violet-500'),
                  )}
                />
              </span>
              {t(
                'landing.hero.eyebrow',
                { appName: APP_NAME },
                { defaultValue: '{{appName}} AI v2.0 is live' },
              )}
            </div>

            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'lg' }).textSize('6xl'),
                cm.when({ from: 'xl' }).textSize({ px: 64 }),
                cm.fontWeight('bold'),
                cm.textColor('slate-900'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.letterSpacing('tight'),
                cm.sp('mb', 6),
              )}
              data-mol-id="landing-headline"
            >
              {t('landing.hero.headline', {}, { defaultValue: 'Intelligence in ' })}
              <span
                className={cm.cn(
                  cm.textColor('transparent'),
                  cm.bgClip('text'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('violet-600'),
                  cm.gradientTo('cyan-500'),
                )}
              >
                {t('landing.hero.headlineAccent', {}, { defaultValue: 'motion' })}
              </span>
            </h1>

            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.textColor('slate-600'),
                cm.sp('mb', 8),
                cm.lineHeight('relaxed'),
                cm.maxW('lg'),
              )}
            >
              {t(
                'landing.hero.body',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Build AI-powered workflows in minutes, not weeks. Automate complex logic visually with precision and ease.',
                },
              )}
            </p>

            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.gap(4),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-cta-primary"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('base'),
                  cm.fontWeight('semibold'),
                  cm.textColor('white'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('violet-600'),
                  cm.gradientTo('indigo-600'),
                  cm.when({ on: 'hover' }).gradientFrom('violet-500'),
                  cm.when({ on: 'hover' }).gradientTo('indigo-500'),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.shadowColor('violet-500', 25),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                )}
              >
                {t('landing.hero.primaryCta', {}, { defaultValue: 'Start Building Free' })}
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.sp('ml', 2), cm.textSize('xl'))}
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </Link>
              <a
                href="#templates"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('base'),
                  cm.fontWeight('semibold'),
                  cm.textColor('slate-700'),
                  cm.bgColor('white'),
                  cm.borderWidth(),
                  cm.borderColor('slate-200'),
                  cm.when({ on: 'hover' }).bgColor('slate-50'),
                  cm.cornerRadius('xl'),
                  cm.shadow('sm'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.sp('mr', 2),
                    cm.textSize('xl'),
                    cm.textColor('slate-400'),
                  )}
                  aria-hidden="true"
                >
                  play_circle
                </span>
                {t('common.browseTemplates', {}, { defaultValue: 'View Demo' })}
              </a>
            </div>

            <div
              className={cm.cn(
                cm.sp('mt', 10),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(6),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('slate-500'),
              )}
            >
              <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1))}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('base'),
                    cm.textColor('green-500'),
                  )}
                  aria-hidden="true"
                >
                  check_circle
                </span>
                {t('landing.hero.proof.free', {}, { defaultValue: 'Free for 1k runs/mo' })}
              </span>
              <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1))}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('base'),
                    cm.textColor('green-500'),
                  )}
                  aria-hidden="true"
                >
                  check_circle
                </span>
                {t('landing.hero.proof.soc2', {}, { defaultValue: 'SOC 2 Type II' })}
              </span>
              <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1))}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('base'),
                    cm.textColor('green-500'),
                  )}
                  aria-hidden="true"
                >
                  check_circle
                </span>
                {t('landing.hero.proof.ai', {}, { defaultValue: 'AI nodes built-in' })}
              </span>
            </div>
          </div>

          {/* Demo canvas — dot grid with bezier-connected node cards */}
          <div className={cm.cn(cm.position('relative'), cm.when({ from: 'lg' }).sp('ml', 10))}>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.h({ px: 400 }),
                cm.when({ from: 'lg' }).h({ px: 500 }),
                cm.bgColor('white'),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.borderWidth(),
                cm.borderColor('slate-100'),
                cm.overflow('hidden'),
                'workflow-grid',
              )}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 4),
                  cm.offset('right', 4),
                  cm.zIndex(10),
                )}
              >
                <WorkflowStatusBadge status="running" size="sm" />
              </div>

              {/* Bezier connections */}
              <svg
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.w('full'),
                  cm.h('full'),
                  cm.zIndex(1),
                )}
                aria-hidden="true"
              >
                <path className={'bezier-line'} d="M 120 150 C 200 150, 150 250, 250 250" />
                <path
                  className={'bezier-line-animated'}
                  d="M 120 150 C 200 150, 150 250, 250 250"
                />
                <path className={'bezier-line'} d="M 350 250 C 420 250, 400 150, 480 150" />
                <path
                  className={'bezier-line-animated'}
                  d="M 350 250 C 420 250, 400 150, 480 150"
                  style={{ animationDelay: '0.5s' }}
                />
              </svg>

              {/* Trigger node */}
              <div
                data-mol-id="landing-demo-trigger"
                className={[
                  cm.position('absolute'),
                  cm.offset('left', { px: 20 }),
                  cm.offset('top', { px: 140 }),
                  cm.bgColor('white'),
                  cm.borderWidth(),
                  cm.borderColor('slate-200'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 4),
                  cm.shadow('sm'),
                  cm.w(44),
                  cm.zIndex(10),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(2),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                ].join(' ')}
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('left', 0),
                    cm.offset('top', 0),
                    cm.offset('bottom', 0),
                    cm.w(1),
                    cm.bgColor('violet-500'),
                  )}
                  aria-hidden="true"
                />
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.textColor('slate-700'),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('violet-500'),
                      cm.textSize('lg'),
                    )}
                    aria-hidden="true"
                  >
                    webhook
                  </span>
                  {t('landing.demo.trigger.title', {}, { defaultValue: 'Inbound webhook' })}
                </div>
                <div className={cm.cn(cm.textSize('xs'), cm.textColor('slate-500'))}>
                  {t('landing.demo.trigger.subtitle', {}, { defaultValue: 'POST /forms/contact' })}
                </div>
              </div>

              {/* Condition node */}
              <div
                data-mol-id="landing-demo-condition"
                className={[
                  cm.position('absolute'),
                  cm.offset('left', { px: 190 }),
                  cm.offset('top', { px: 250 }),
                  cm.bgColor('white'),
                  cm.borderWidth(),
                  cm.borderColor('slate-200'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 4),
                  cm.shadow('sm'),
                  cm.w(44),
                  cm.zIndex(10),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(2),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                ].join(' ')}
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('left', 0),
                    cm.offset('top', 0),
                    cm.offset('bottom', 0),
                    cm.w(1),
                    cm.bgColor('cyan-500'),
                  )}
                  aria-hidden="true"
                />
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.textColor('slate-700'),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('cyan-500'), cm.textSize('lg'))}
                    aria-hidden="true"
                  >
                    psychology
                  </span>
                  {t('landing.demo.condition.title', {}, { defaultValue: 'Score ≥ medium?' })}
                </div>
                <div className={cm.cn(cm.textSize('xs'), cm.textColor('slate-500'))}>
                  {t(
                    'landing.demo.condition.subtitle',
                    {},
                    { defaultValue: 'AI intent classifier' },
                  )}
                </div>
              </div>

              {/* Action node */}
              <div
                data-mol-id="landing-demo-action"
                className={[
                  cm.position('absolute'),
                  cm.offset('left', { px: 380 }),
                  cm.offset('top', { px: 120 }),
                  cm.bgColor('white'),
                  cm.borderWidth(),
                  cm.borderColor('slate-200'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 4),
                  cm.shadow('sm'),
                  cm.w(44),
                  cm.zIndex(10),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(2),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                ].join(' ')}
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('left', 0),
                    cm.offset('top', 0),
                    cm.offset('bottom', 0),
                    cm.w(1),
                    cm.bgColor('green-500'),
                  )}
                  aria-hidden="true"
                />
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.textColor('slate-700'),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('green-500'),
                      cm.textSize('lg'),
                    )}
                    aria-hidden="true"
                  >
                    forum
                  </span>
                  {t('landing.demo.action.title', {}, { defaultValue: 'Notify the rep' })}
                </div>
                <div className={cm.cn(cm.textSize('xs'), cm.textColor('slate-500'))}>
                  {t(
                    'landing.demo.action.subtitle',
                    {},
                    { defaultValue: 'Round-robin · territory' },
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features triad */}
      <section
        id="features"
        className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 20))}
      >
        <div
          className={cm.cn(
            cm.textAlign('center'),
            cm.maxW('2xl'),
            cm.sp('mx', 'auto'),
            cm.sp('mb', 12),
          )}
        >
          <div
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 2),
              cm.textColor('violet-600'),
            )}
          >
            {t('common.howItWorks', {}, { defaultValue: 'How it works' })}
          </div>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('slate-900'),
            )}
          >
            {t(
              'landing.features.heading',
              {},
              { defaultValue: 'Three node types. Infinite shapes.' },
            )}
          </h2>
          <p className={cm.cn(cm.textSize('base'), cm.sp('mt', 3), cm.textColor('slate-600'))}>
            {t(
              'landing.features.body',
              {},
              {
                defaultValue:
                  'Triggers fire. Conditions branch. Actions ship the work. Compose them visually, version them like code.',
              },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(6),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
          )}
        >
          {[
            {
              id: 'triggers',
              icon: 'webhook',
              titleKey: 'landing.features.triggers.title',
              titleDefault: 'Triggers',
              bodyKey: 'landing.features.triggers.body',
              bodyDefault:
                'Webhooks, cron, polling, or events from any connected app. Fan in or out — your call.',
              color: 'var(--color-node-trigger)',
            },
            {
              id: 'conditions',
              icon: 'rule',
              titleKey: 'landing.features.conditions.title',
              titleDefault: 'Conditions',
              bodyKey: 'landing.features.conditions.body',
              bodyDefault:
                'Boolean logic, expression DSL, or natural-language conditions powered by AI bonds.',
              color: 'var(--color-node-condition)',
            },
            {
              id: 'actions',
              icon: 'rocket_launch',
              titleKey: 'landing.features.actions.title',
              titleDefault: 'Actions',
              bodyKey: 'landing.features.actions.body',
              bodyDefault:
                'HTTP, queues, message channels, or any signed integration. Multi-step actions with rollback.',
              color: 'var(--color-node-action)',
            },
          ].map((f) => (
            <div
              key={f.id}
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('white'),
                cm.shadow('sm'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).translateY(-1),
                cm.when({ on: 'hover' }).shadow('lg'),
              )}
              style={{
                border: '1px solid var(--color-panel-border)',
                borderTop: `4px solid ${f.color}`,
              }}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('xl'),
                  cm.sp('mb', 4),
                )}
                style={{
                  width: 56,
                  height: 56,
                  background: `color-mix(in srgb, ${f.color} 12%, transparent)`,
                }}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                  style={{ color: f.color, fontVariationSettings: "'FILL' 1" }}
                >
                  {f.icon}
                </span>
              </div>
              <h3
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.sp('mb', 2),
                  cm.textColor('slate-900'),
                )}
              >
                {t(f.titleKey, {}, { defaultValue: f.titleDefault })}
              </h3>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('slate-600'))}>
                {t(f.bodyKey, {}, { defaultValue: f.bodyDefault })}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Templates teaser */}
      <section
        id="templates"
        className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 20))}
      >
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(8),
            cm.when({ from: 'lg' }).gridTemplate([{ fr: 1 }, { fr: 1.5 }]),
            cm.alignItems('center'),
          )}
        >
          <div>
            <div
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 2),
                cm.textColor('violet-600'),
              )}
            >
              {t('landing.templates.eyebrow', {}, { defaultValue: 'Start in seconds' })}
            </div>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 3),
                cm.textColor('slate-900'),
              )}
            >
              {t('landing.templates.heading', {}, { defaultValue: 'A library of vetted recipes.' })}
            </h2>
            <p className={cm.cn(cm.textSize('base'), cm.sp('mb', 6), cm.textColor('slate-600'))}>
              {t(
                'landing.templates.body',
                {},
                {
                  defaultValue:
                    'Pre-wired workflows for every team — sales, support, dev-ops, finance. Install with one click; tweak anything.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('violet-600'),
                cm.when({ on: 'hover' }).textColor('violet-500'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('landing.templates.cta', {}, { defaultValue: 'Sign up to browse templates →' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(4),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
            )}
          >
            {[
              {
                titleKey: 'landing.templates.examples.sales',
                catKey: 'landing.templates.cat.sales',
                titleDefault: 'Inbound lead routing',
                catDefault: 'Sales',
              },
              {
                titleKey: 'landing.templates.examples.finance',
                catKey: 'landing.templates.cat.finance',
                titleDefault: 'Receipt aggregation',
                catDefault: 'Finance',
              },
              {
                titleKey: 'landing.templates.examples.oncall',
                catKey: 'landing.templates.cat.oncall',
                titleDefault: 'On-call escalation',
                catDefault: 'On-call',
              },
              {
                titleKey: 'landing.templates.examples.analytics',
                catKey: 'landing.templates.cat.analytics',
                titleDefault: 'Daily metrics digest',
                catDefault: 'Analytics',
              },
            ].map((tpl) => (
              <Link
                key={tpl.titleKey}
                to="/signup"
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('white'),
                  cm.shadow('sm'),
                  cm.display('block'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('md'),
                )}
                style={{ border: '1px solid var(--color-panel-border)' }}
              >
                <div
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.sp('mb', 1),
                    cm.textColor('cyan-700'),
                  )}
                >
                  {t(tpl.catKey, {}, { defaultValue: tpl.catDefault })}
                </div>
                <h4
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 3),
                    cm.textColor('slate-900'),
                  )}
                >
                  {t(tpl.titleKey, {}, { defaultValue: tpl.titleDefault })}
                </h4>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.textSize('xs'),
                    cm.textColor('slate-500'),
                  )}
                >
                  <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1))}>
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>account_tree</span>
                    {t('landing.templates.signupHint', {}, { defaultValue: 'Sign up to install' })}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing teaser */}
      <section
        id="pricing"
        className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 20))}
      >
        <div
          className={cm.cn(
            cm.textAlign('center'),
            cm.maxW('2xl'),
            cm.sp('mx', 'auto'),
            cm.sp('mb', 10),
          )}
        >
          <div
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 2),
              cm.textColor('violet-600'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </div>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('slate-900'),
            )}
          >
            {t('landing.pricing.heading', {}, { defaultValue: 'Pay for runs, not seats.' })}
          </h2>
        </div>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(4),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.maxW('5xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          {[
            {
              id: 'starter',
              nameKey: 'landing.pricing.starter.name',
              nameDefault: 'Starter',
              priceKey: 'landing.pricing.starter.price',
              priceDefault: '$0',
              descKey: 'landing.pricing.starter.desc',
              descDefault: '1k runs · 5 workflows',
              highlight: false,
            },
            {
              id: 'team',
              nameKey: 'landing.pricing.team.name',
              nameDefault: 'Team',
              priceKey: 'landing.pricing.team.price',
              priceDefault: '$49',
              descKey: 'landing.pricing.team.desc',
              descDefault: '50k runs · 50 workflows · AI nodes',
              highlight: true,
            },
            {
              id: 'scale',
              nameKey: 'landing.pricing.scale.name',
              nameDefault: 'Scale',
              priceKey: 'landing.pricing.scale.price',
              priceDefault: '$249',
              descKey: 'landing.pricing.scale.desc',
              descDefault: '1M runs · unlimited workflows · SSO + audit',
              highlight: false,
            },
          ].map((tier) => (
            <div
              key={tier.id}
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('white'),
                cm.shadow('sm'),
              )}
              style={{
                border: tier.highlight
                  ? '2px solid var(--color-accent-violet)'
                  : '1px solid var(--color-panel-border)',
                boxShadow: tier.highlight
                  ? '0 16px 40px color-mix(in srgb, var(--color-accent-violet) 18%, transparent)'
                  : undefined,
              }}
            >
              {tier.highlight && (
                <span
                  className={cm.cn(
                    cm.display('inline-block'),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.sp('mb', 3),
                    cm.bgColor('violet-100'),
                    cm.textColor('violet-700'),
                  )}
                >
                  {t('status.mostPopular', {}, { defaultValue: 'Most popular' })}
                </span>
              )}
              <h3
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('slate-900'),
                )}
              >
                {t(tier.nameKey, {}, { defaultValue: tier.nameDefault })}
              </h3>
              <div
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.sp('mt', 2),
                  cm.textColor('slate-900'),
                )}
              >
                {t(tier.priceKey, {}, { defaultValue: tier.priceDefault })}
                <span
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('slate-500'),
                  )}
                >
                  /mo
                </span>
              </div>
              <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('slate-600'))}>
                {t(tier.descKey, {}, { defaultValue: tier.descDefault })}
              </p>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.display('block'),
                  cm.textAlign('center'),
                  cm.sp('mt', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('lg'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                )}
                style={{
                  background: tier.highlight
                    ? 'linear-gradient(to right, var(--color-node-trigger), #4f46e5)'
                    : 'var(--color-surface-hover)',
                  color: tier.highlight ? 'white' : 'var(--color-panel-text)',
                }}
              >
                {tier.id === 'scale'
                  ? t('landing.pricing.contact', {}, { defaultValue: 'Talk to sales' })
                  : t('common.startFree', {}, { defaultValue: 'Start free' })}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.sp('py', 12),
          cm.sp('px', 6),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('slate-200'),
          cm.bgColor('slate-50'),
          cm.sp('mt', 20),
          cm.textSize('sm'),
        )}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'))}>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(5),
              cm.gap(8),
              cm.sp('mb', 12),
            )}
          >
            <div
              className={cm.cn(
                cm.columnSpan(2),
                cm.when({ from: 'md' }).columnSpan(1),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(4),
              )}
            >
              <BrandWordmark as="span" footer />
              <p className={cm.cn(cm.textColor('slate-500'), cm.lineHeight('relaxed'))}>
                {t(
                  'landing.footer.tagline',
                  {},
                  { defaultValue: 'Automating the world\u2019s most complex workflows with AI.' },
                )}
              </p>
            </div>
            <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(3))}>
              <h4
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textColor('slate-900'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.footer.product', {}, { defaultValue: 'Product' })}
              </h4>
              <a
                href="#features"
                className={cm.cn(
                  cm.textColor('violet-600'),
                  cm.fontWeight('medium'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('nav.features', {}, { defaultValue: 'Features' })}
              </a>
              <a
                href="#templates"
                className={cm.cn(
                  cm.textColor('slate-500'),
                  cm.when({ on: 'hover' }).textColor('violet-500'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('nav.templates', {}, { defaultValue: 'Workflows' })}
              </a>
              <a
                href="#pricing"
                className={cm.cn(
                  cm.textColor('slate-500'),
                  cm.when({ on: 'hover' }).textColor('violet-500'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </a>
            </div>
            <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(3))}>
              <h4
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textColor('slate-900'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.footer.company', {}, { defaultValue: 'Company' })}
              </h4>
              <SafeLink
                to="/about"
                className={cm.cn(
                  cm.textColor('slate-500'),
                  cm.when({ on: 'hover' }).textColor('violet-500'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About' })}
              </SafeLink>
            </div>
            <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(3))}>
              <h4
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textColor('slate-900'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.footer.support', {}, { defaultValue: 'Support' })}
              </h4>
              <SafeLink
                to="/help"
                className={cm.cn(
                  cm.textColor('slate-500'),
                  cm.when({ on: 'hover' }).textColor('violet-500'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('landing.footer.help', {}, { defaultValue: 'Help Center' })}
              </SafeLink>
            </div>
            <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(3))}>
              <h4
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textColor('slate-900'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.footer.legal', {}, { defaultValue: 'Legal' })}
              </h4>
              <LegalModalLinks
                linkClassName={cm.cn(
                  cm.textColor('slate-500'),
                  cm.when({ on: 'hover' }).textColor('violet-500'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
                appName={APP_NAME}
                loadContent={loadContent}
                privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy Policy' })}
                termsLabel={t('nav.terms', {}, { defaultValue: 'Terms of Service' })}
              />
            </div>
          </div>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.justifyContent('between'),
              cm.alignItems('center'),
              cm.sp('pt', 8),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('slate-200'),
              cm.gap(4),
            )}
          >
            <p className={cm.textColor('slate-500')}>
              {t(
                'common.copyrightBuiltWithMolecule',
                { year: new Date().getFullYear(), app: `${APP_NAME} AI` },
                { defaultValue: '© {{year}} {{app}}. All rights reserved.' },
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
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(4),
                cm.textColor('slate-500'),
              )}
            >
              <span className={'material-symbols-outlined'} aria-hidden="true">
                share
              </span>
              <span className={'material-symbols-outlined'} aria-hidden="true">
                forum
              </span>
              <span className={'material-symbols-outlined'} aria-hidden="true">
                mail
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
