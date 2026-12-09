import {
  AuthShellCard,
  AuthShellContainer,
  AuthShellDecoration,
} from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CommandHint } from './CommandHint.js'
import { QuarryBrandMark } from './QuarryBrandMark.js'

/**
 * Quarry-branded auth shell — centered card on the dark Quarry surface
 * with green/cyan glow accents and a meta-footer below the card.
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
        'grid-bg',
      )}
    >
      <AuthShellDecoration>
        <div className={cm.cn('glow-green')} aria-hidden="true" />
        <div className={cm.cn('glow-cyan')} aria-hidden="true" />
      </AuthShellDecoration>

      <main
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.w('full'),
          cm.maxW({ px: 420 }),
          cm.sp('p', 6),
        )}
        data-mol-id="auth-shell"
      >
        <AuthShellCard
          outerClassName={cm.cn(cm.w('full'))}
          surfaceClassName={cm.cn(
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('border'),
            cm.bgColor('surface'),
            cm.shadow('2xl'),
            cm.backdropBlur('sm'),
          )}
          className={cm.cn(cm.flex({ direction: 'col', gap: 'xl' }), cm.sp('p', 10))}
        >
          <header
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
              cm.textAlign('center'),
            )}
          >
            <div className={cm.cn(cm.sp('mb', 4))}>
              <QuarryBrandMark size="lg" />
            </div>
            <h1
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontFamily('headline'),
                cm.fontWeight('semibold'),
                'text-text',
              )}
            >
              {heading}
            </h1>
            {tagline ? (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontFamily('mono'),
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
                cm.sp('pt', 2),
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
            cm.textSize({ px: 10 }),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            'text-muted/50',
          )}
        >
          <span>v1.0.4</span>
          <span
            aria-hidden="true"
            className={cm.cn(cm.h(1), cm.w(1), cm.cornerRadius('full'), cm.bgColor('border'))}
          />
          <span>{t('authShell.ssoSupported', {}, { defaultValue: 'SSO supported' })}</span>
          <span
            aria-hidden="true"
            className={cm.cn(cm.h(1), cm.w(1), cm.cornerRadius('full'), cm.bgColor('border'))}
          />
          <CommandHint size="xs">⌘K</CommandHint>
          <span>{t('authShell.commands', {}, { defaultValue: 'Commands' })}</span>
        </div>
      </main>
    </AuthShellContainer>
  )
}
