/**
 * Flashcard surface — large 3D-flipping card, serif Source Serif 4 content,
 * front/back labels in caps, hint text, optional tag pills.
 *
 * Translated from team-chat's ChatBody.tsx (focus surface) + GRE / Anki
 * conventions in the brand DESIGN.md.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface FlashcardSurfaceProps {
  front: string
  back: string
  flipped: boolean
  onFlip: () => void
  cardIndex: number
  totalCards: number
  tags?: string[]
}

export function FlashcardSurface({
  front,
  back,
  flipped,
  onFlip,
  cardIndex,
  totalCards,
  tags,
}: FlashcardSurfaceProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const content = flipped ? back : front

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.3 }),
            cm.textColor('on-surface-variant'),
          )}
        >
          {flipped
            ? t('common.back', {}, { defaultValue: 'Back' })
            : t('flashcardSurface.frontLabel', {}, { defaultValue: 'Front' })}
        </span>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.letterSpacing('wider'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'flashcardSurface.position',
            { current: cardIndex + 1, total: totalCards },
            { defaultValue: '{{current}} / {{total}}' },
          )}
        </span>
      </div>

      <button
        type="button"
        onClick={onFlip}
        className={cm.cn(
          cm.sp('p', 12),
          'group',
          cm.position('relative'),
          cm.w('full'),
          cm.textAlign('center'),
          cm.cursor('pointer'),
          cm.userSelect('none'),
          cm.cornerRadius({ rem: 1.5 }),
          cm.shadow('md'),
          cm.when({ on: 'hover' }).shadow('lg'),
          cm.transition('all'),
          cm.duration(300),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          flipped
            ? cm.cn(
                cm.gradientDirection('br'),
                cm.gradientFrom('surface-container-low'),
                cm.gradientTo('surface-container'),
              )
            : cm.bgColor('surface'),
        )}
        style={{ minHeight: '320px' }}
        data-mol-id="flashcard-surface"
      >
        {/* Decorative accent bar */}
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 0),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.h(1),
            cm.w(24),
            cm.cornerRadius('full', 'bottom'),
            flipped ? cm.bgColor('tertiary') : cm.bgColor('primary'),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'lg' }),
            cm.h('full'),
            cm.minH({ px: 260 }),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.lineHeight('snug'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface'),
              cm.whiteSpace('pre-wrap'),
            )}
            style={{ fontFamily: 'var(--mol-font-serif)' }}
          >
            {content}
          </p>
          {!flipped && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.opacity(80),
                cm.when({ group: 'hover' }).opacity(100),
                cm.transition('opacity'),
              )}
            >
              <kbd
                className={cm.cn(
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-low'),
                  cm.sp('px', 1.5),
                  cm.sp('py', 0.5),
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                )}
              >
                Space
              </kbd>
              {t('flashcardSurface.flipHint', {}, { defaultValue: 'or tap to reveal' })}
            </p>
          )}
        </div>
      </button>

      {tags && tags.length > 0 && (
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
          {tags.map((tag) => (
            <span
              key={tag}
              className={cm.cn(
                cm.cornerRadius('full'),
                cm.bgColor('primary-container', 40),
                cm.textColor('on-primary-container'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize({ px: 11 }),
                cm.fontWeight('semibold'),
              )}
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
