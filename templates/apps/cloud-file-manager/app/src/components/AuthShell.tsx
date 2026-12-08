import type { ReactNode } from 'react'

import { AuthShellCardColumn, AuthShellPanel } from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { NimbusBrandMark } from './NimbusBrandMark.js'

/**
 * Split-panel auth shell — left brand panel with floating glass cards
 * (catalog §13.3 + §13.4 decoration recipes), right form column on a
 * surface-container-low canvas.
 *
 * Used by Login / Signup / ForgotPassword / ResetPassword. The form column
 * accepts arbitrary children so each page controls its heading, fields,
 * submit copy and footer link without repeating the surrounding chrome.
 */
export interface AuthShellProps {
  /** Heading rendered above the form (e.g. "Welcome back"). */
  heading: string
  /** Sub-text between the heading and the form. */
  subheading: string
  /** Form + OAuth + footer link content. */
  children: ReactNode
}

export function AuthShell({ heading, subheading, children }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({}),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <AuthShellPanel
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'center' }),
          cm.sp('p', 12),
          cm.w({ percent: 45 }),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('surface-bright'),
          cm.gradientTo('surface-dim'),
        )}
        aria-hidden="true"
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.w({ percent: 50 }),
            cm.h({ percent: 50 }),
            cm.bgColor('primary-fixed'),
            cm.opacity(40),
            cm.blur({ px: 100 }),
            cm.roundedFull,
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.w({ percent: 60 }),
            cm.h({ percent: 60 }),
            cm.bgColor('tertiary-fixed'),
            cm.opacity(30),
            cm.blur({ px: 120 }),
            cm.roundedFull,
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.maxW('lg'),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <NimbusBrandMark size="lg" showTagline />
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w('full'),
              cm.h(96),
              cm.sp('mt', 8),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(64),
                cm.h(40),
                cm.position('absolute'),
                cm.bgColor('surface-container-highest'),
                cm.cornerRadius('2xl'),
                cm.opacity(60),
                cm.rotate(-12),
                cm.translateY(12),
                cm.translateX(-12),
                cm.shadow('lg'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textColor('outline-variant'),
                  cm.textSize('4xl'),
                )}
                aria-hidden="true"
              >
                folder_open
              </span>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(72),
                cm.h(48),
                cm.position('absolute'),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('2xl'),
                cm.opacity(80),
                cm.rotate(6),
                cm.translateY(4),
                cm.translateX(8),
                cm.shadow('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('outline'), cm.textSize('5xl'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                description
              </span>
            </div>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col' }),
                cm.w(80),
                cm.h(56),
                cm.sp('p', 6),
                cm.position('absolute'),
                cm.bgColor('surface-container-lowest', 80),
                cm.backdropBlur('2xl'),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.zIndex(20),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(12),
                  cm.h(12),
                  cm.sp('mb', 6),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary-fixed'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('2xl'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  cloud_sync
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.h(3),
                  cm.sp('mb', 3),
                  cm.roundedFull,
                  cm.w('3/4'),
                  cm.bgColor('surface-variant'),
                )}
              />
              <div
                className={cm.cn(
                  cm.h(3),
                  cm.sp('mb', 6),
                  cm.roundedFull,
                  cm.w('1/2'),
                  cm.bgColor('surface-variant'),
                )}
              />
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('mt', 'auto'),
                )}
              >
                <div
                  className={cm.cn(cm.w(8), cm.h(8), cm.roundedFull, cm.bgColor('surface-variant'))}
                />
                <div
                  className={cm.cn(
                    cm.w(16),
                    cm.h(8),
                    cm.bgColor('primary-container'),
                    cm.cornerRadius('lg'),
                    cm.opacity(30),
                  )}
                />
              </div>
            </div>
          </div>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 12),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'authShell.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} Archive' },
            )}
          </p>
        </div>
      </AuthShellPanel>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.w('full'),
          cm.when({ from: 'lg' }).w({ percent: 55 }),
          cm.bgColor('surface-container-low'),
          cm.overflow('auto', 'y'),
        )}
      >
        <div className={cm.cn(cm.flex({ justify: 'center' }), cm.sp('pt', 8), cm.hiddenFrom('lg'))}>
          <NimbusBrandMark size="sm" showIcon />
        </div>
        <AuthShellCardColumn className={cm.cn(cm.sp('p', 6), cm.flex1)}>
          <div className={cm.cn(cm.flex({ direction: 'col' }), cm.w('full'), cm.maxW({ px: 440 }))}>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.sp('p', 10),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.shadow('xl'),
              )}
            >
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.textCenter)}>
                <h1
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {heading}
                </h1>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {subheading}
                </p>
              </div>
              {children}
            </div>
            <p
              className={cm.cn(
                cm.textCenter,
                cm.sp('mt', 6),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'authShell.footer',
                {},
                { defaultValue: 'Secure cloud storage · End-to-end encrypted' },
              )}
            </p>
          </div>
        </AuthShellCardColumn>
      </div>
    </div>
  )
}
