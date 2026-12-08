/**
 * Sparq wordmark — typographic logo with the signature "q" rendered in
 * the accent gold to evoke a lightning-bolt spark. Used in branded auth pages,
 * marketing chrome, and inline on landing/footer.
 *
 * Translated from lms/LoginBranding.tsx (rounded-square mark + heading
 * pair). The mark slot here renders an inline SVG spark instead of a
 * material icon so the brand stays distinctive.
 */
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export type SparqLogoProps = {
  size?: 'sm' | 'md' | 'lg'
  variant?: 'onSurface' | 'onPrimary'
}

const SIZE_TO_TEXT = {
  get sm() {
    return getClassMap().textSize('xl')
  },
  get md() {
    return getClassMap().textSize('2xl')
  },
  get lg() {
    return getClassMap().textSize({ rem: 2 })
  },
} as const

const SIZE_TO_MARK = {
  get sm() {
    return getClassMap().cn(getClassMap().w(8), getClassMap().h(8))
  },
  get md() {
    return getClassMap().cn(getClassMap().w(10), getClassMap().h(10))
  },
  get lg() {
    return getClassMap().cn(getClassMap().w(12), getClassMap().h(12))
  },
} as const

export function SparqLogo({ size = 'md', variant = 'onSurface' }: SparqLogoProps) {
  const cm = getClassMap()
  const onPrimary = variant === 'onPrimary'

  return (
    <span className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
      <span
        className={cm.cn(
          SIZE_TO_MARK[size],
          cm.flex({ align: 'center', justify: 'center' }),
          onPrimary
            ? cm.cn(
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 30),
              )
            : cm.cn(
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('tertiary'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 30),
              ),
          cm.cornerRadius('2xl'),
          cm.rotate(-6),
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={cm.cn(cm.w('1/2'), cm.h('1/2'), cm.rotate(6))}
        >
          <path
            d="M13 2 L4 14 L11 14 L9 22 L20 9 L13 9 Z"
            fill="var(--quiz-logo-bolt)"
            stroke="var(--quiz-logo-bolt-stroke)"
            strokeWidth="0.5"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span
        className={cm.cn(
          cm.fontWeight('bold'),
          SIZE_TO_TEXT[size],
          cm.letterSpacing('tight'),
          onPrimary ? cm.textColor('white') : cm.textColor('on-surface'),
        )}
      >
        {APP_NAME.slice(0, -1)}
        <span className={cm.cn(cm.textColor('warning'))}>{APP_NAME.slice(-1)}</span>
      </span>
    </span>
  )
}

export default SparqLogo
