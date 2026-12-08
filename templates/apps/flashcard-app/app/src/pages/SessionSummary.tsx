import { Link, useParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function SessionSummary() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { deckId = '' } = useParams<{ deckId: string }>()

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 16),
        cm.maxW('2xl'),
        cm.mxAuto,
        cm.textCenter,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
          cm.fontWeight('medium'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
        )}
      >
        {t('sessionSummary.label', {}, { defaultValue: 'Session complete' })}
      </p>
      <h1
        className={cm.cn(cm.textSize('5xl'), cm.fontWeight('bold'))}
        style={{ color: 'var(--mol-color-primary)' }}
      >
        {t('sessionSummary.heading', {}, { defaultValue: 'Well done.' })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('lg'),
          cm.textColor('on-surface-variant'),
          cm.maxW('2xl'),
          cm.mxAuto,
        )}
      >
        {t(
          'sessionSummary.body',
          {},
          {
            defaultValue:
              'Memory rewards consistency, not heroic effort. The 14 minutes you spent today are worth more than 4 hours next week.',
          },
        )}
      </p>
      <div className={cm.flex({ align: 'center', gap: 'sm', justify: 'center' })}>
        <Link
          to="/dashboard"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.cornerRadius('md'),
          )}
        >
          {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
        </Link>
        <Link
          to={`/decks/${deckId}`}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('md'),
          )}
        >
          {t('sessionSummary.deckLink', {}, { defaultValue: 'Back to deck' })}
        </Link>
      </div>
    </div>
  )
}
