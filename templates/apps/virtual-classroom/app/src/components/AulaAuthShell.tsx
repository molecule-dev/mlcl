import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Branded auth-page shell — split layout with lavender hero on the left
 * (gradient + decorative orbs + sample classroom card) and a polished
 * card on the right.
 *
 * Translated from §13.3 (Decorated-Card with Brand Panel) — uses Aula
 * gradient + classroom-tile illustration in place of the per-app
 * branded panel content.
 */
export interface AulaAuthShellProps {
  eyebrow?: string
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}

export function AulaAuthShell({ eyebrow, title, subtitle, children, footer }: AulaAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const eyebrowLabel = eyebrow ?? t('aulaAuthShell.eyebrow', {}, { defaultValue: APP_TAGLINE })

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
        cm.flexDirection('col'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 15),
        )}
      >
        <BrandWordmark />
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
          <ThemeToggle />
          <Link
            to="/"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('aulaAuthShell.backHome', {}, { defaultValue: '← Back home' })}
          </Link>
        </div>
      </header>

      <main className={cm.cn(cm.flex1, cm.grid({ cols: 12, gap: 'none' }))}>
        <section
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(6),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.textColor('on-primary'),
            cm.sp('p', 12),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('flex'),
            cm.flexDirection('col'),
            cm.justifyContent('between'),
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
              cm.h(96),
              cm.w(96),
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
              cm.h(96),
              cm.w(96),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.blur('3xl'),
            )}
          ></div>
          <div
            className={cm.cn(cm.stack(4), cm.position('relative'), cm.zIndex(10), cm.maxW('md'))}
          >
            <span
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.alignSelf('start'),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('aulaAuthShell.brandEyebrow', {}, { defaultValue: 'Where learning comes alive' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.1 }),
              )}
            >
              {t(
                'aulaAuthShell.brandTitle',
                {},
                { defaultValue: 'Live classrooms with the warmth of being in the room.' },
              )}
            </h2>
            <p className={cm.cn(cm.textSize('base'), cm.opacity(90), cm.lineHeight('relaxed'))}>
              {t(
                'aulaAuthShell.brandBody',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} brings video, whiteboard, breakouts, chat, and grading into one focused tab — built for instructors who want to teach, not herd tabs.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.position('relative'),
              cm.zIndex(10),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 15),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mb', 4))}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 1 }),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('error', 90),
                  cm.textColor('on-error'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.h(2),
                    cm.w(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface'),
                    cm.animation('pulse'),
                  )}
                  aria-hidden="true"
                ></span>
                {t('aulaAuthShell.sampleLive', {}, { defaultValue: 'Live now' })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.opacity(80),
                  cm.fontWeight('bold'),
                )}
              >
                {t('aulaAuthShell.sampleCourse', {}, { defaultValue: 'Calculus II · MTH 202' })}
              </span>
            </div>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.lineHeight('tight'),
                cm.sp('mb', 3),
              )}
            >
              {t(
                'aulaAuthShell.sampleTitle',
                {},
                { defaultValue: 'Lecture 14 — Vector fields & flux' },
              )}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
              <div className={cm.cn(cm.flex(), cm.spaceBetween(-2, 'horizontal'))}>
                {['Aiyana', 'Kenji', 'Priya', 'Liam'].map((seed, i) => (
                  <img
                    key={seed}
                    alt=""
                    src={`https://picsum.photos/seed/aula-auth-${i}/120/120`}
                    className={cm.cn(
                      cm.h(8),
                      cm.w(8),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface', undefined, 70),
                      cm.objectFit('cover'),
                    )}
                  />
                ))}
              </div>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.opacity(90),
                  cm.fontWeight('bold'),
                )}
              >
                {t('aulaAuthShell.sampleAttending', {}, { defaultValue: '+24 more attending' })}
              </span>
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(6),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('p', 8),
          )}
        >
          <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.stack(6))}>
            <div className={cm.stack(2)}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {eyebrowLabel}
              </span>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('tight'),
                )}
              >
                {title}
              </h1>
              {subtitle ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {subtitle}
                </p>
              ) : null}
            </div>
            <div
              className={cm.cn(
                cm.sp('p', 8),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.shadow('sm'),
              )}
            >
              {children}
            </div>
            {footer}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <LegalModalLinks
                linkClassName={cm.cn(
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                appName={APP_NAME}
                loadContent={loadContent}
                privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
                termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
              />
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}

export default AulaAuthShell
