import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface VocabWord {
  id: string
  word: string
  pronunciation: string
  translation: string
  example: string
  /** 0..5 mastery level — drives the dot ladder colour. */
  mastery: 0 | 1 | 2 | 3 | 4 | 5
  /** ISO date — when the SRS scheduler wants this word reviewed next. */
  nextReviewIso: string
}

interface VocabReviewCardProps {
  word: VocabWord
  disabled?: boolean
  onPlayAudio?: (word: VocabWord) => void
  onReviewCorrect?: (word: VocabWord) => void
  onReviewWrong?: (word: VocabWord) => void
}

/**
 * Vocab review card — large script-aware word, pronunciation in mono,
 * translation, example sentence, mastery dot ladder (5 dots, primary fill),
 * audio play button, and Got-it / Forgot review CTAs that drive the SRS
 * scheduler. Forgot resets to a 1-day interval; Got it doubles the interval.
 */
export function VocabReviewCard({
  word,
  disabled,
  onPlayAudio,
  onReviewCorrect,
  onReviewWrong,
}: VocabReviewCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const dueDate = new Date(word.nextReviewIso)
  const dueLabel = isNaN(dueDate.getTime())
    ? t('vocabReviewCard.dueUnknown', {}, { defaultValue: 'Review due' })
    : dueDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

  return (
    <article
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('shadow'),
      )}
      data-testid="vocab-card"
      data-vocab-id={word.id}
      data-mastery={word.mastery}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <div className={cm.cn(cm.flex1, cm.minW(0))}>
          <h3
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('headline'),
            )}
          >
            {word.word}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 1),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {word.pronunciation}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onPlayAudio?.(word)}
          aria-label={t('vocabReviewCard.playAudio', {}, { defaultValue: 'Play pronunciation' })}
          className={cm.cn(
            cm.w(11),
            cm.h(11),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.roundedFull,
            cm.bgColor('primary-container', 40),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).bgColor('primary'),
            cm.when({ on: 'hover' }).textColor('on-primary'),
            cm.transition('all'),
            cm.flexShrink(0),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
            volume_up
          </span>
        </button>
      </div>

      <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 2))}>
        {word.translation}
      </p>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.sp('mb', 5),
          cm.italic,
          cm.textColor('on-surface-variant'),
          cm.lineHeight('relaxed'),
        )}
      >
        &ldquo;{word.example}&rdquo;
      </p>

      <div
        className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm', wrap: 'wrap' }))}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <p
            className={cm.cn(
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textSize({ px: 10 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('vocabReviewCard.masteryLabel', {}, { defaultValue: 'Mastery' })}
          </p>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.roundedFull,
                  i < word.mastery
                    ? cm.cn(
                        cm.gradientDirection('r'),
                        cm.gradientFrom('primary'),
                        cm.gradientTo('primary-light'),
                      )
                    : cm.bgColor('surface-container-high'),
                )}
              />
            ))}
          </div>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t('vocabReviewCard.due', { date: dueLabel }, { defaultValue: 'Due {{date}}' })}
          </span>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          <button
            type="button"
            onClick={() => onReviewWrong?.(word)}
            disabled={disabled}
            data-testid="vocab-review-forgot"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('error-container', 30),
              cm.textColor('error'),
              cm.when({ on: 'hover' }).bgColor('error'),
              cm.when({ on: 'hover' }).textColor('on-error'),
              cm.when({ on: 'disabled' }).opacity(50),
              cm.transition('colors'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('vocabReviewCard.forgot', {}, { defaultValue: 'Forgot' })}
          </button>
          <button
            type="button"
            onClick={() => onReviewCorrect?.(word)}
            disabled={disabled}
            data-testid="vocab-review-gotit"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-dark'),
              cm.when({ on: 'disabled' }).opacity(50),
              cm.transition('colors'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('vocabReviewCard.gotIt', {}, { defaultValue: 'Got it' })}
          </button>
        </div>
      </div>
    </article>
  )
}

export default VocabReviewCard
