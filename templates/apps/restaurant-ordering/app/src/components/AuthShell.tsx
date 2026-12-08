import type { ReactNode } from 'react'

import {
  AuthShellCardColumn,
  AuthShellPanel,
  AuthShellSplit,
  AuthShellSplitRow,
} from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { AuthBrandHeader } from './AuthBrandHeader.js'
import { BrandWordmark } from './BrandWordmark.js'
import { Footer } from './Footer.js'

interface AuthShellProps {
  /** The form/content area (Login form, Signup form, etc.). */
  children: ReactNode
  /** Footer link below the card (e.g. signup prompt). */
  footer?: ReactNode
}

/**
 * §13.3 Decorated brand-panel + centered card shell.
 *
 * Composes the shared `@molecule/app-auth-shell-react` split primitives
 * (`AuthShellSplit` / `AuthShellSplitRow` / `AuthShellPanel` /
 * `AuthShellCardColumn`); the bespoke brand-panel content — hearth
 * glyph, decorative orbs, sample revenue card — stays as panel children.
 */
export function AuthShell({ children, footer }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <AuthShellSplit
      className={cm.cn(
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
      )}
    >
      <AuthShellSplitRow
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(2),
        )}
      >
        <AuthShellPanel
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.flexDirection('col'),
            cm.justifyContent('between'),
            cm.sp('p', 12),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientVia('tertiary'),
            cm.gradientTo('primary'),
            cm.textColor('on-primary'),
          )}
        >
          <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
            <BrandWordmark as="span" size="md" invert />
          </div>

          <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('md'))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
                cm.opacity(80),
                cm.sp('mb', 4),
              )}
            >
              {t('authShell.eyebrow', {}, { defaultValue: 'Welcome back to service' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.fontFamily('display'),
              )}
            >
              {t('authShell.heading', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}.' })}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mt', 6),
                cm.textSize('base'),
                cm.opacity(90),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'authShell.subheading',
                {},
                {
                  defaultValue:
                    'A warm, fast point of sale for hospitality teams. Sign in to your kitchen and pick up where you left off.',
                },
              )}
            </p>

            <div
              className={cm.cn(
                cm.sp('mt', 10),
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 20),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('bold'),
                  cm.opacity(80),
                )}
              >
                {t('authShell.sampleLabel', {}, { defaultValue: 'Live, since opening' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.sp('mt', 1),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.tabularNumbers,
                  cm.fontFamily('display'),
                )}
              >
                $5,970
              </p>
              <div
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.flex({ align: 'baseline', gap: 'md', wrap: 'wrap' }),
                )}
              >
                <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.opacity(90))}>
                  12 active · 3 ready
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.opacity(90))}>
                  9/14 tables seated
                </span>
              </div>
            </div>
          </div>

          <p
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.textSize('xs'),
              cm.opacity(70),
            )}
          >
            {t(
              'authShell.tip',
              {},
              { defaultValue: 'Pro tip: keyboard shortcuts work everywhere — press / to search.' },
            )}
          </p>

          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -24),
              cm.offset('bottom', -24),
              cm.w(96),
              cm.h(96),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', 12),
              cm.offset('top', 12),
              cm.w(24),
              cm.h(24),
              cm.cornerRadius('full'),
              cm.bgColor('on-primary', 15),
              cm.blur('xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('left', -16),
              cm.offset('top', '1/2'),
              cm.w(64),
              cm.h(64),
              cm.cornerRadius('full'),
              cm.bgColor('tertiary', 30),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
        </AuthShellPanel>

        <AuthShellCardColumn className={cm.sp('p', 6)}>
          <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xl' }),
                cm.sp('p', 10),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('3xl'),
                cm.shadow('xl'),
                cm.shadowColor('on-surface', 5),
              )}
            >
              <AuthBrandHeader />
              {children}
            </div>
            {footer && <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>{footer}</footer>}
          </div>
        </AuthShellCardColumn>
      </AuthShellSplitRow>
      <Footer />
    </AuthShellSplit>
  )
}
