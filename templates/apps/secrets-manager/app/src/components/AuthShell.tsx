import {
  AuthShellCard,
  AuthShellContainer,
  AuthShellDecoration,
} from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ArcanumBrandMark } from './ArcanumBrandMark.js'

/**
 * Arcanum-branded auth shell — centered card on the dark Arcanum
 * surface with emerald/violet glow accents, brand mark on top, and a
 * meta-footer (version + SSO) below the card.
 */
interface AuthShellProps {
  heading: string
  tagline?: string
  children: React.ReactNode
  footer?: React.ReactNode
}

export function AuthShell({ heading, tagline, children, footer }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <AuthShellContainer
      className={cm.cn(
        cm.fontFamily('body'),
        cm.antialiased,
        cm.when({ part: 'selection' }).bgColor('primary', 30),
        cm.when({ part: 'selection' }).textColor('white'),
      )}
    >
      <AuthShellDecoration>
        <div className={cm.cn('glow-emerald')} aria-hidden="true" />
        <div className={cm.cn('glow-violet')} aria-hidden="true" />
      </AuthShellDecoration>

      <main
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.w('full'),
          cm.maxW({ px: 440 }),
          cm.sp('p', 6),
        )}
        data-mol-id="auth-shell"
      >
        <AuthShellCard
          outerClassName={cm.cn(cm.w('full'))}
          surfaceClassName={cm.cn(
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('border'),
            cm.bgColor('surface'),
            cm.shadow('2xl'),
            cm.backdropBlur('sm'),
          )}
          className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.sp('p', 10))}
        >
          <header
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
              cm.textAlign('center'),
            )}
          >
            <div className={cm.cn(cm.sp('mb', 3))}>
              <ArcanumBrandMark size="lg" />
            </div>
            <h1
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('xl'),
                cm.fontWeight('semibold'),
                'text-text',
              )}
            >
              {heading}
            </h1>
            {tagline ? (
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  cm.letterSpacing('wide'),
                  'text-muted',
                )}
              >
                {tagline}
              </p>
            ) : null}
          </header>

          {children}

          {footer ? (
            <div
              className={cm.cn(
                cm.sp('pt', 1),
                cm.textAlign('center'),
                cm.textSize('sm'),
                'text-muted',
              )}
            >
              {footer}
            </div>
          ) : null}
        </AuthShellCard>

        <div
          className={cm.cn(
            cm.sp('mt', 8),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(3),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            'text-muted/60',
          )}
        >
          <span>v1.0.0</span>
          <span
            aria-hidden="true"
            className={cm.cn(cm.h(1), cm.w(1), cm.cornerRadius('full'), cm.bgColor('border'))}
          />
          <span>
            {t('authShell.zeroKnowledge', {}, { defaultValue: 'Zero-knowledge encryption' })}
          </span>
          <span
            aria-hidden="true"
            className={cm.cn(cm.h(1), cm.w(1), cm.cornerRadius('full'), cm.bgColor('border'))}
          />
          <span>{t('authShell.ssoSupported', {}, { defaultValue: 'SSO + Passkey' })}</span>
        </div>
      </main>
    </AuthShellContainer>
  )
}
