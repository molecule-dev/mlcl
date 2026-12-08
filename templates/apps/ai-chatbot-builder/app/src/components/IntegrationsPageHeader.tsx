import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Props {
  search: string
  onSearchChange: (v: string) => void
}
function IntegrationsPageHeader({ search, onSearchChange }: Props) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.when({ from: 'md' }).alignItems('end'),
        cm.gap(6),
      )}
      data-mol-id="header-section"
    >
      <div className={cm.maxW('xl')}>
        <h2
          className={cm.cn(
            cm.textSize('4xl'),
            cm.sp('mb', 3),
            cm.fontWeight('extrabold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('integrationsPageHeader.heading', {}, { defaultValue: 'Connect your workflow' })}
        </h2>
        <p className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}>
          {t(
            'integrationsPageHeader.description',
            {},
            {
              defaultValue:
                "Expand your bot's capabilities by integrating with the tools your team already uses. Seamlessly sync data, trigger workflows, and engage users across platforms.",
            },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.w('full'),
          cm.position('relative'),
          cm.when({ from: 'md' }).w(80),
          'group',
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.position('absolute'),
            cm.inset(0, 'y'),
            cm.offset('left', 4),
            cm.pointerEvents('none'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textColor('on-surface-variant'),
              cm.when({ group: 'focus-within' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            search
          </span>
        </div>
        <input
          className={cm.cn(
            cm.w('full'),
            cm.sp('pl', 12),
            cm.sp('pr', 4),
            cm.textSize('sm'),
            cm.bgColor('surface-container-high'),
            cm.borderStyle('none'),
            cm.cornerRadius('2xl'),
            cm.sp('py', 3.5),
            cm.when({ on: 'focus' }).ring(4),
            cm.when({ on: 'focus' }).ringColor('primary', 10),
            cm.transition('all'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 50),
          )}
          placeholder={t(
            'integrationsPageHeader.searchPlaceholder',
            {},
            { defaultValue: 'Search integrations...' },
          )}
          aria-label={t(
            'integrationsPageHeader.searchPlaceholder',
            {},
            { defaultValue: 'Search integrations...' },
          )}
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>
    </section>
  )
}

export default IntegrationsPageHeader
export { IntegrationsPageHeader }
