import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function EmbedPageHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.sp('mb', 8), cm.flex({ justify: 'between', align: 'end' }))}>
      <div>
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.fontFamily('headline'),
            cm.textSize({ rem: 2.5 }),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.lineHeight('none'),
          )}
        >
          {t('embedPageHeader.title', {}, { defaultValue: 'Embed Configuration' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.maxW('2xl'), cm.textColor('on-surface-variant'))}>
          {t(
            'embedPageHeader.description',
            {},
            {
              defaultValue:
                'Configure and preview how this 3D model will appear when embedded on external sites.',
            },
          )}
        </p>
      </div>
    </div>
  )
}

export default EmbedPageHeader
export { EmbedPageHeader }
