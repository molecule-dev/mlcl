import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { CommandPaletteCard, type PaletteResult } from '../components/CommandPaletteCard.js'
import { KbdBadge } from '../components/KbdBadge.js'
import { type SnippetItem, SnippetRow } from '../components/SnippetRow.js'

const PALETTE_RESULTS: ReadonlyArray<PaletteResult> = [
  {
    id: 'r1',
    icon: 'terminal',
    preview: 'git init && git add . && git commit -m "initial commit"',
    category: 'code',
    shortcut: '↵',
    iconColor: 'var(--color-primary)',
  },
  {
    id: 'r2',
    icon: 'link',
    preview: 'https://github.com/yank/cli-tool',
    category: 'url',
    shortcut: '⌘2',
  },
  { id: 'r3', icon: 'lock', preview: '••••••••••••••••', category: 'credential', shortcut: '⌘3' },
  {
    id: 'r4',
    icon: 'push_pin',
    preview: 'tail -f /var/log/system.log | grep ERROR',
    category: 'code',
    shortcut: '⌘4',
  },
]

const SHOWCASE_SNIPPETS: ReadonlyArray<SnippetItem> = [
  {
    id: 's1',
    preview: 'npm install -D tailwindcss postcss autoprefixer',
    category: 'code',
    sourceIcon: 'terminal',
    sourceLabel: 'iTerm2',
    timestamp: '2m ago',
  },
  {
    id: 's2',
    preview: 'const debounce = (func, wait) => { let timeout; ...',
    category: 'code',
    sourceIcon: 'terminal',
    sourceLabel: 'VS Code',
    timestamp: '1h ago',
  },
  {
    id: 's3',
    preview: 'https://figma.com/file/12345/yank-design-system',
    category: 'url',
    sourceIcon: 'design_services',
    sourceLabel: 'Figma',
    timestamp: '3h ago',
    pinned: true,
  },
  {
    id: 's4',
    preview: '"The quick brown fox jumps over the lazy dog"',
    category: 'text',
    sourceIcon: 'description',
    sourceLabel: 'Notion',
    timestamp: 'Yesterday',
  },
  {
    id: 's5',
    preview: '••••••••••••••••••••••••••••',
    category: 'credential',
    sourceIcon: 'web',
    sourceLabel: 'Chrome',
    timestamp: 'Yesterday',
    encrypted: true,
  },
]

const FEATURE_CARDS = [
  {
    key: 'searchEverywhere',
    icon: 'search',
    defaultTitle: 'Search every snippet',
    defaultBody:
      'Full-text + fuzzy across every clip you have ever copied. Sub-millisecond on 100k+ snippets.',
  },
  {
    key: 'crossDevice',
    icon: 'devices',
    defaultTitle: 'Sync across devices',
    defaultBody:
      'macOS, Windows, Linux, iOS, Android, web. End-to-end encrypted in transit and at rest.',
  },
  {
    key: 'paletteFirst',
    icon: 'keyboard_command_key',
    defaultTitle: 'Command-palette first',
    defaultBody:
      'Open the palette anywhere with ⌘K. Pick a clip with arrow keys. Paste with Enter. Hands stay on the keyboard.',
  },
  {
    key: 'encrypted',
    icon: 'lock',
    defaultTitle: 'Encrypted by default',
    defaultBody:
      'Mark anything as a credential and it is AES-encrypted, hidden from previews, and unlocked only on demand.',
  },
] as const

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
      {/* Top nav */}
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.h(16),
          )}
        >
          <BrandWordmark />
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <a
              href="#features"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.minH({ px: 36 }),
                cm.sp('px', 1),
                cm.sp('pb', 1),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.borderWidth(2, 'bottom'),
                cm.transition('colors'),
              )}
              style={{ color: 'var(--color-primary)', borderColor: 'var(--color-primary)' }}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
            <a
              href="#workflow"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.minH({ px: 36 }),
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.cornerRadius('default'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('landing.navWorkflow', {}, { defaultValue: 'Workflow' })}
            </a>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.minH({ px: 36 }),
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.cornerRadius('default'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            {isAuthenticated ? (
              <Link
                to="/clips"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('md'),
                  cm.textColor('white'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                )}
                style={{ background: 'var(--color-primary)' }}
              >
                <span>{t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}</span>
                <KbdBadge>⌘K</KbdBadge>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('inline-block'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.cornerRadius('md'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('md'),
                    cm.textColor('white'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  )}
                  style={{ background: 'var(--color-primary)' }}
                >
                  <span>
                    {t('landing.getYank', { app: APP_NAME }, { defaultValue: 'Get {{app}}' })}
                  </span>
                  <KbdBadge>⌘K</KbdBadge>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <header className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.zIndex(-10),
            cm.pointerEvents('none'),
          )}
          style={{
            backgroundImage:
              'radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--color-primary) 15%, transparent), transparent 60%),' +
              'radial-gradient(ellipse at 80% 50%, color-mix(in srgb, var(--color-secondary) 8%, transparent), transparent 50%)',
          }}
        />
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pt', 24),
            cm.sp('pb', 16),
            cm.textCenter,
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontFamily('mono'),
            )}
            style={{ color: 'var(--color-primary)' }}
          >
            {t('landing.eyebrow', {}, { defaultValue: 'Clipboard manager · v2.1' })}
          </p>
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.letterSpacing('tighter'),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('7xl'),
              cm.textColor('on-surface'),
              cm.sp('mb', 6),
            )}
          >
            {t('landing.heroLeading', {}, { defaultValue: 'Copy once,' })}{' '}
            <span style={{ color: 'var(--color-primary)' }}>
              {t('landing.heroTrailing', {}, { defaultValue: 'find forever.' })}
            </span>
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.sp('mb', 10),
              cm.textColor('on-surface-variant'),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'landing.heroBody',
              { tagline: APP_TAGLINE },
              {
                defaultValue:
                  'A clipboard manager built for keyboard-first workflows. Access every snippet you have ever copied across every device.',
              },
            )}
          </p>

          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.when({ from: 'sm' }).flexDirection('row'),
              cm.when({ from: 'sm' }).justifyContent('center'),
            )}
          >
            <Link
              to="/signup"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                cm.sp('px', 6),
                cm.sp('py', 4),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.w('full'),
                cm.when({ from: 'sm' }).w('auto'),
                cm.cornerRadius('lg'),
                cm.textColor('white'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                'group',
              )}
              style={{
                background: 'var(--color-primary)',
                boxShadow:
                  '0 8px 24px -8px color-mix(in srgb, var(--color-primary) 50%, transparent)',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                download
              </span>
              <span>{t('landing.heroCtaPrimary', {}, { defaultValue: 'Download for macOS' })}</span>
              <KbdBadge>⌘⇧V</KbdBadge>
            </Link>
            <Link
              to="/signup"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                cm.sp('px', 6),
                cm.sp('py', 4),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.w('full'),
                cm.when({ from: 'sm' }).w('auto'),
                cm.cornerRadius('lg'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                window
              </span>
              <span>{t('landing.heroCtaSecondary', {}, { defaultValue: 'Get for Windows' })}</span>
              <KbdBadge>⊞⇧V</KbdBadge>
            </Link>
            <Link
              to="/clips"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                cm.sp('px', 4),
                cm.sp('py', 4),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.w('full'),
                cm.when({ from: 'sm' }).w('auto'),
                cm.cornerRadius('lg'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('landing.heroCtaTertiary', {}, { defaultValue: 'Try in browser' })}
            </Link>
          </div>
        </div>

        {/* Command palette mockup */}
        <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('pb', 24))}>
          <CommandPaletteCard query="git init" results={PALETTE_RESULTS} activeIndex={0} />
        </div>
      </header>

      {/* Dense list showcase */}
      <section
        id="workflow"
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'y'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}>
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.denseHeading',
                {},
                { defaultValue: 'Insanely dense, ridiculously fast.' },
              )}
            </h2>
            <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.denseSubheading',
                {},
                { defaultValue: 'No grid views. No wasted space. Just your snippets.' },
              )}
            </p>
          </div>

          <div
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.overflow('hidden'),
              cm.bgColor('surface'),
              cm.display('flex'),
            )}
            style={{ boxShadow: '0 12px 32px -12px rgba(91,106,191,0.18)' }}
          >
            {/* Sidebar (Stitch design: collection switcher + category dots) */}
            <div
              className={cm.cn(
                cm.w(64),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(undefined, 'right'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.flexShrink(0),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
                cm.flexDirection('col'),
              )}
            >
              <div className={cm.cn(cm.stack(1), cm.sp('p', 3))}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.gap(2),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.bgColor('surface-container-high'),
                    cm.cornerRadius('default'),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    inbox
                  </span>
                  {t('landing.allClips', {}, { defaultValue: 'All Snippets' })}
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.gap(2),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.cornerRadius('default'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    star
                  </span>
                  {t('landing.favorites', {}, { defaultValue: 'Favorites' })}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.sp('mt', 2),
                )}
              >
                {t('landing.sidebarCategories', {}, { defaultValue: 'Categories' })}
              </div>
              <div className={cm.cn(cm.stack(1), cm.sp('p', 3))}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.gap(2),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.cornerRadius('default'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.w(2), cm.h(2), cm.cornerRadius('full'))}
                    style={{ background: 'var(--color-cat-code-fg)' }}
                  />
                  {t('landing.sidebarCode', {}, { defaultValue: 'Code' })}
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.gap(2),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.cornerRadius('default'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.w(2), cm.h(2), cm.cornerRadius('full'))}
                    style={{ background: 'var(--color-cat-url-fg)' }}
                  />
                  {t('landing.sidebarLinks', {}, { defaultValue: 'Links' })}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.sp('mt', 6),
                  cm.sp('p', 3),
                  cm.textSize('xs'),
                  cm.sp('mt', 'auto'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                  cm.sp('px', 6),
                )}
              >
                {t('landing.demoItemCount', {}, { defaultValue: '1,284 items' })}
              </div>
            </div>
            {/* Main list */}
            <div
              className={cm.cn(
                cm.flex1,
                cm.stack(0.5),
                cm.sp('p', 2),
                cm.bgColor('surface-container-low'),
                cm.minW(0),
              )}
            >
              {SHOWCASE_SNIPPETS.map((s) => (
                <SnippetRow key={s.id} snippet={s} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Feature cards */}
      <section
        id="features"
        className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}
      >
        <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontFamily('mono'),
            )}
            style={{ color: 'var(--color-primary)' }}
          >
            {t('landing.featuresEyebrow', {}, { defaultValue: 'Built for power users' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'Everything a copy-paste-heavy workflow needs.' },
            )}
          </h2>
        </div>
        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(4),
          )}
        >
          {FEATURE_CARDS.map((card) => (
            <div
              key={card.key}
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.sp('p', 6),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.transition('all'),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                style={{ color: 'var(--color-primary)' }}
              >
                {card.icon}
              </span>
              <h3
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(`landing.feature.${card.key}.title`, {}, { defaultValue: card.defaultTitle })}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(`landing.feature.${card.key}.body`, {}, { defaultValue: card.defaultBody })}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section
        id="pricing"
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('4xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.textCenter,
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('landing.ctaHeading', {}, { defaultValue: 'Stop hunting for that one snippet.' })}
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
              { defaultValue: 'Free for personal use. Pro at $15/mo. Team at $49/mo.' },
            )}
          </p>
          <Link
            to="/signup"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
              cm.sp('px', 8),
              cm.sp('py', 4),
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.display('inline-flex'),
              cm.cornerRadius('lg'),
              cm.textColor('white'),
              cm.transition('all'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            )}
            style={{
              background: 'var(--color-primary)',
              boxShadow:
                '0 12px 24px -8px color-mix(in srgb, var(--color-primary) 50%, transparent)',
            }}
          >
            <span>{t('landing.ctaButton', {}, { defaultValue: 'Start yanking — free' })}</span>
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>

      <footer
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.w('full'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('py', 12),
            cm.sp('px', 6),
            cm.flex({ direction: 'col', justify: 'between', align: 'center' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.gap(6),
          )}
        >
          <div
            className={cm.cn(
              cm.stack(2),
              cm.alignItems('center'),
              cm.when({ from: 'md' }).alignItems('start'),
            )}
          >
            <BrandWordmark as="span" size="sm" footer />
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.footerTagline',
                { year: new Date().getFullYear(), app: APP_NAME },
                {
                  defaultValue: '© {{year}} {{app}}. Fast, keyboard-forward clipboard management.',
                },
              )}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <Link
              to="/privacy"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.opacity(80),
                cm.when({ on: 'hover' }).opacity(100),
                cm.transition('opacity'),
              )}
            >
              {t('landing.footerPrivacy', {}, { defaultValue: 'Privacy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.opacity(80),
                cm.when({ on: 'hover' }).opacity(100),
                cm.transition('opacity'),
              )}
            >
              {t('landing.footerTerms', {}, { defaultValue: 'Terms' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.opacity(80),
                cm.when({ on: 'hover' }).opacity(100),
                cm.transition('opacity'),
              )}
            >
              {t('landing.footerAbout', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.opacity(80),
                cm.when({ on: 'hover' }).opacity(100),
                cm.transition('opacity'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
export { Landing as LandingPage }
