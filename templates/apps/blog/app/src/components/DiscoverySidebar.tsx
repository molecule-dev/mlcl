import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function DiscoverySidebar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)

  const handleSubscribe = () => {
    setFeedback(null)
    const trimmed = email.trim()
    if (!trimmed) {
      navigate('/signup')
      return
    }
    const at = trimmed.indexOf('@')
    const dot = trimmed.lastIndexOf('.')
    const validEmail =
      trimmed.length <= 254 &&
      !/\s/.test(trimmed) &&
      at > 0 &&
      trimmed.indexOf('@', at + 1) === -1 &&
      dot > at + 1 &&
      dot < trimmed.length - 1 &&
      trimmed[at + 1] !== '.' &&
      !trimmed.includes('..', at + 1)
    if (!validEmail) {
      setFeedback(
        t('discoverySidebar.invalidEmail', {}, { defaultValue: 'Enter a valid email address.' }),
      )
      return
    }
    // Never create accounts with a hardcoded password — route to signup so the
    // reader sets their own credentials.
    navigate(`/signup?email=${encodeURIComponent(trimmed)}`)
  }

  const handleTagClick = (tag: string) => () => {
    navigate(`/tags?tag=${encodeURIComponent(tag)}`)
  }
  return (
    <aside className={cm.fv74483ad6}>
      <div className={cm.fva6a0dfd5}>
        <h4
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 6),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.2 }),
            cm.textColor('on-surface'),
          )}
        >
          {t('discoverySidebar.tagsHeading', {}, { defaultValue: 'Discover more of what matters' })}
        </h4>
        <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'sm' }), cm.sp('mb', 10))}>
          <button
            type="button"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
            onClick={handleTagClick('programming')}
          >
            {t('discoverySidebar.programming', {}, { defaultValue: 'Programming' })}
          </button>
          <button
            type="button"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
            onClick={handleTagClick('data-science')}
          >
            {t('discoverySidebar.dataScience', {}, { defaultValue: 'Data Science' })}
          </button>
          <button
            type="button"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
            onClick={handleTagClick('technology')}
          >
            {t('discoverySidebar.technology', {}, { defaultValue: 'Technology' })}
          </button>
          <button
            type="button"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
            onClick={handleTagClick('self-improvement')}
          >
            {t('discoverySidebar.selfImprovement', {}, { defaultValue: 'Self Improvement' })}
          </button>
          <button
            type="button"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
            onClick={handleTagClick('writing')}
          >
            {t('discoverySidebar.writing', {}, { defaultValue: 'Writing' })}
          </button>
          <button
            type="button"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
            onClick={handleTagClick('relationships')}
          >
            {t('discoverySidebar.relationships', {}, { defaultValue: 'Relationships' })}
          </button>
          <button
            type="button"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
            onClick={handleTagClick('machine-learning')}
          >
            {t('discoverySidebar.machineLearning', {}, { defaultValue: 'Machine Learning' })}
          </button>
          <button
            type="button"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
            onClick={handleTagClick('politics')}
          >
            {t('discoverySidebar.politics', {}, { defaultValue: 'Politics' })}
          </button>
        </div>
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
          )}
        >
          <h4
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xl'),
              cm.sp('mb', 4),
              cm.fontFamily('headline'),
            )}
          >
            {t(
              'discoverySidebar.newsletterTitle',
              {},
              { defaultValue: 'The Archivist Newsletter' },
            )}
          </h4>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mb', 6),
              cm.fontFamily('body'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'discoverySidebar.newsletterDescription',
              {},
              {
                defaultValue:
                  'Our weekly curation of the most profound stories and unconventional wisdom.',
              },
            )}
          </p>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <input
              aria-label={t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.surface,
                cm.borderStyle('none'),
                cm.cornerRadius('default'),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor('primary'),
              )}
              placeholder={t(
                'discoverySidebar.emailPlaceholder',
                {},
                { defaultValue: 'Your email' },
              )}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button
              type="button"
              className={cm.cn(
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.bgColor('on-surface'),
                cm.textColor('surface'),
                cm.cornerRadius('default'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
              onClick={() => handleSubscribe()}
            >
              {t('discoverySidebar.subscribe', {}, { defaultValue: 'Subscribe' })}
            </button>
            {feedback ? (
              <p
                role="status"
                aria-live="polite"
                className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
              >
                {feedback}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </aside>
  )
}

export default DiscoverySidebar
export { DiscoverySidebar }
