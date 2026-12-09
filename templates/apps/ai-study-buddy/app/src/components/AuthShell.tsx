import type { ReactNode } from 'react'

import {
  AuthShellCard,
  AuthShellContainer,
  AuthShellDecoration,
} from '@molecule/app-auth-shell-react'
import { getClassMap } from '@molecule/app-ui'

import { Footer } from './Footer.js'

interface AuthShellProps {
  children: ReactNode
  dataMolId?: string
}

/**
 * Branded auth-page shell — soft warm orange + teal glow orbs in the
 * background ("Digital Sanctuary" feel from DESIGN.md), centered card
 * slot, footer at the bottom.
 */
export function AuthShell({ children, dataMolId }: AuthShellProps) {
  const cm = getClassMap()
  return (
    <AuthShellContainer
      layout="column"
      className={cm.cn(
        cm.overflow('hidden', 'x'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <AuthShellDecoration>
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -24),
            cm.offset('right', -24),
            cm.w({ px: 600 }),
            cm.h({ px: 600 }),
            cm.cornerRadius('full'),
            cm.bgColor('secondary-fixed'),
            cm.opacity(30),
            cm.blur({ px: 120 }),
            cm.mixBlend('multiply'),
          )}
        />
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -32),
            cm.offset('left', -24),
            cm.w({ px: 500 }),
            cm.h({ px: 500 }),
            cm.cornerRadius('full'),
            cm.bgColor('primary-fixed'),
            cm.opacity(20),
            cm.blur({ px: 100 }),
            cm.mixBlend('multiply'),
          )}
        />
      </AuthShellDecoration>

      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.flex1,
          cm.sp('p', 6),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <AuthShellCard
          outerClassName={cm.cn(cm.w('full'), cm.maxW({ px: 440 }))}
          surfaceClassName={cm.cn(
            cm.cornerRadius({ rem: 2 }),
            cm.bgColor('surface-container-lowest'),
            'ambient-shadow',
          )}
          dataMolId={dataMolId}
        >
          {children}
        </AuthShellCard>
      </main>
      <Footer />
    </AuthShellContainer>
  )
}
