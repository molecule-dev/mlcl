import type { ReactNode } from 'react'

import { AuthShellContainer, AuthShellDecoration } from '@molecule/app-auth-shell-react'
import { getClassMap } from '@molecule/app-ui'

import { Footer } from './Footer.js'

interface AuthShellProps {
  children: ReactNode
}

/**
 * Shared layout for every auth screen — ambient gradient backdrop,
 * centered card column, app footer pinned to the bottom.
 *
 * Pattern translated from ai-chatbot-builder's LoginCard glass-card
 * shell + the §13.0 anatomy in POLISHED-PATTERN-CATALOG.md.
 */
export function AuthShell({ children }: AuthShellProps) {
  const cm = getClassMap()

  return (
    <AuthShellContainer
      layout="column"
      className={cm.cn(cm.bgColor('surface'), cm.textColor('on-surface'))}
    >
      <AuthShellDecoration>
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -40),
            cm.offset('left', -40),
            cm.w({ px: 800 }),
            cm.h({ px: 800 }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary', 15),
            cm.gradientTo('tertiary', 10),
            cm.cornerRadius('full'),
            cm.blur({ px: 120 }),
            cm.pointerEvents('none'),
          )}
        />
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -40),
            cm.offset('right', -40),
            cm.w({ px: 600 }),
            cm.h({ px: 600 }),
            cm.gradientDirection('tr'),
            cm.gradientFrom('tertiary', 10),
            cm.gradientTo('primary', 10),
            cm.cornerRadius('full'),
            cm.blur({ px: 120 }),
            cm.pointerEvents('none'),
          )}
        />
      </AuthShellDecoration>

      <main
        className={cm.cn(
          cm.flex1,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('p', 6),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }))}>{children}</div>
      </main>

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <Footer />
      </div>
    </AuthShellContainer>
  )
}
