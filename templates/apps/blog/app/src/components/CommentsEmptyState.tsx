import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function CommentsEmptyState() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.textCenter,
        cm.sp('px', 6),
        cm.sp('mt', 20),
        cm.sp('py', 20),
        cm.bgColor('surface-container-low', 30),
        cm.cornerRadius('3xl'),
        cm.borderWidth(2),
        cm.borderStyle('dashed'),
        cm.borderColor('outline-variant', undefined, 20),
        cm.display('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.roundedFull,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('mb', 6),
          cm.bgColor('surface-container-highest'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('4xl'),
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant', 40),
          )}
          data-icon="verified_user"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          verified_user
        </span>
      </div>
      <h3
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.sp('mb', 2),
          cm.fontFamily('Newsreader'),
          cm.textColor('on-surface'),
        )}
      >
        {t('commentsEmptyState.heading', {}, { defaultValue: 'No Comments Yet' })}
      </h3>
      <p className={cm.cn(cm.maxW('sm'), cm.mxAuto, cm.textColor('on-surface-variant'))}>
        {t(
          'commentsEmptyState.description',
          {},
          { defaultValue: 'There are no comments to show right now.' },
        )}
      </p>
    </section>
  )
}

export default CommentsEmptyState
export { CommentsEmptyState }
