import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface EmptyStateProps {
  /** Material symbol glyph for the centred badge. */
  icon: string
  /** Heading copy. */
  title: string
  /** Supporting body copy. */
  description: string
  /** Optional CTA slot — typically a `<Link>` button. */
  action?: ReactNode
}

/**
 * Branded empty state — large dreamy gradient halo around a glyph, heading
 * + body, optional CTA. Used wherever a list page has nothing to show.
 */
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'md' }),
        cm.sp('p', 12),
        cm.textCenter,
        cm.cornerRadius('3xl'),
        cm.borderWidth(),
        cm.borderStyle('dashed'),
        cm.borderColor('outline-variant', undefined, 30),
        cm.bgColor('surface-container-lowest', 50),
      )}
    >
      <span
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.h(20),
          cm.w(20),
          cm.cornerRadius('full'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary', 20),
          cm.gradientTo('secondary', 20),
          cm.textColor('primary'),
        )}
        aria-hidden="true"
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'))}>{icon}</span>
      </span>
      <h2
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.textSize('xl'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
        )}
      >
        {title}
      </h2>
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('md'))}>
        {description}
      </p>
      {action ?? (
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant', 70),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {t('emptyState.hint', {}, { defaultValue: 'Type a prompt above to begin' })}
        </span>
      )}
    </div>
  )
}
