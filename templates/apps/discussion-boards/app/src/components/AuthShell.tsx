/**
 * Auth split-panel shell — brand panel left (gradient + decorative orbs +
 * sample thread row teaser), centered card right. Used by Login, Signup,
 * ForgotPassword, and ResetPassword.
 *
 * Translated from catalog §13.3 (Decorated-Card with Brand Panel) +
 * §13.4 (corner orbs / mesh-gradient / sample-card overlay) and the
 * polished crm/helpdesk treatment.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { AuthShellCardColumn } from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

interface AuthShellProps {
  eyebrow: string
  eyebrowKey?: string
  defaultEyebrow?: string
  heading: string
  headingKey?: string
  defaultHeading?: string
  subheading?: string
  subheadingKey?: string
  defaultSubheading?: string
  brandHighlights?: Array<{ icon: string; label: string; labelKey?: string; defaultLabel?: string }>
  children: ReactNode
  footer?: ReactNode
}

const DEFAULT_HIGHLIGHTS = [
  {
    icon: 'shield',
    label: 'Considered moderation',
    labelKey: 'landing.values.moderation.title',
    defaultLabel: 'Considered moderation',
  },
  {
    icon: 'menu_book',
    label: 'Markdown that ages',
    labelKey: 'landing.values.markdown.title',
    defaultLabel: 'Markdown that ages',
  },
  {
    icon: 'military_tech',
    label: 'Reputation that compounds',
    labelKey: 'landing.values.reputation.title',
    defaultLabel: 'Reputation that compounds',
  },
]

export function AuthShell({
  eyebrow,
  eyebrowKey,
  defaultEyebrow,
  heading,
  headingKey,
  defaultHeading,
  subheading,
  subheadingKey,
  defaultSubheading,
  brandHighlights = DEFAULT_HIGHLIGHTS,
  children,
  footer,
}: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const resolvedEyebrow = eyebrowKey
    ? t(eyebrowKey, {}, { defaultValue: defaultEyebrow ?? eyebrow })
    : eyebrow
  const resolvedHeading = headingKey
    ? t(headingKey, {}, { defaultValue: defaultHeading ?? heading })
    : heading
  const resolvedSubheading = subheading
    ? subheadingKey
      ? t(subheadingKey, {}, { defaultValue: defaultSubheading ?? subheading })
      : subheading
    : undefined
  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.minH('screen'),
        cm.w('full'),
        cm.bgColor('background'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.position('absolute'),
          cm.inset(0, 'x'),
          cm.offset('top', 0),
          cm.zIndex(30),
        )}
      >
        <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <BrandWordmark as="span" />
        </Link>
        <ThemeToggle />
      </header>
      <div
        className={cm.cn(
          cm.grid({ cols: 1 }),
          cm.when({ from: 'lg' }).gridColumns(2),
          cm.minH('screen'),
        )}
      >
        <aside
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'center' }),
            cm.sp('p', 12),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.textColor('white'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientVia('primary-dark'),
            cm.gradientTo({ var: '--color-hero-gradient-end' }),
          )}
        >
          <div
            aria-hidden
            className={cm.cn(
              cm.roundedFull,
              cm.w(64),
              cm.h(64),
              cm.position('absolute'),
              cm.offset('right', -20),
              cm.offset('top', -20),
              cm.bgColor('secondary', 30),
              cm.blur('3xl'),
            )}
          />
          <div
            aria-hidden
            className={cm.cn(
              cm.roundedFull,
              cm.w(64),
              cm.h(64),
              cm.position('absolute'),
              cm.offset('left', -24),
              cm.offset('bottom', -24),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.maxW('md'),
              cm.sp('mx', 'auto'),
              cm.stack(8),
            )}
          >
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.alignSelf('start'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.3 }),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
              )}
            >
              {APP_TAGLINE}
            </span>
            <div className={cm.stack(3)}>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.lineHeight({ ratio: 1.05 }),
                )}
              >
                {t(
                  'authShell.brandPanel.title',
                  { appName: APP_NAME },
                  {
                    defaultValue: 'Bring your community to {{appName}}.',
                  },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('white', 85),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'authShell.brandPanel.body',
                  {},
                  {
                    defaultValue:
                      'A threaded discussion space for considered conversation — reputation that compounds, moderation that respects dissent, markdown that ages.',
                  },
                )}
              </p>
            </div>
            <ul className={cm.stack(3)}>
              {brandHighlights.map((h) => (
                <li
                  key={h.label}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.textSize('sm'),
                    cm.textColor('white', 90),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.w(8),
                      cm.h(8),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.roundedFull,
                      cm.bgColor('surface', 15),
                      cm.backdropBlur('md'),
                      cm.textColor('white'),
                      cm.borderWidth(),
                      cm.borderColor('surface', undefined, 20),
                    )}
                    aria-hidden
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>{h.icon}</span>
                  </span>
                  {h.labelKey
                    ? t(h.labelKey, {}, { defaultValue: h.defaultLabel ?? h.label })
                    : h.label}
                </li>
              ))}
            </ul>
            <div
              className={cm.cn(
                cm.sp('p', 5),
                cm.stack(3),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 20),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.fontWeight('bold'),
                    cm.roundedFull,
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                    cm.sp('py', 0.5),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.bgColor('amber-300', 30),
                    cm.textColor('amber-100'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden>
                    push_pin
                  </span>
                  {t('threadRow.status.pinned', {}, { defaultValue: 'Pinned' })}
                </span>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.fontWeight('bold'),
                    cm.roundedFull,
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                    cm.sp('py', 0.5),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.bgColor('red-300', 25),
                    cm.textColor('red-100'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden>
                    local_fire_department
                  </span>
                  {t('threadRow.status.hot', {}, { defaultValue: 'Hot' })}
                </span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.lineHeight('snug'),
                )}
              >
                {t(
                  'authShell.sampleThread.title',
                  {},
                  {
                    defaultValue: 'Is "the obstacle is the way" actually Stoic? — A close reading',
                  },
                )}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('white', 75))}>
                {t(
                  'authShell.sampleThread.meta',
                  {},
                  { defaultValue: '@helena.k · 218 replies · 22.4k views · 12m ago' },
                )}
              </p>
            </div>
          </div>
        </aside>
        <AuthShellCardColumn
          as="main"
          className={cm.cn(
            cm.sp('p', 6),
            cm.minH('screen'),
            cm.when({ from: 'lg' }).minH(0),
            cm.when({ from: 'lg' }).sp('py', 16),
            cm.bgColor('background'),
          )}
        >
          <div className={cm.cn(cm.stack(6), cm.w('full'), cm.maxW('md'))}>
            <div className={cm.stack(2)}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.3 }),
                  cm.textColor('primary'),
                )}
              >
                {resolvedEyebrow}
              </span>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {resolvedHeading}
              </h1>
              {resolvedSubheading && (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {resolvedSubheading}
                </p>
              )}
            </div>
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(5),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.shadow('md'),
                cm.shadowColor('primary', 5),
              )}
            >
              {children}
            </div>
            {footer && (
              <div
                className={cm.cn(
                  cm.textCenter,
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {footer}
              </div>
            )}
          </div>
        </AuthShellCardColumn>
      </div>
    </div>
  )
}

export default AuthShell
