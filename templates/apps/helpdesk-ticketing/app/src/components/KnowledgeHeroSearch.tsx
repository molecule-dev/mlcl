import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function KnowledgeHeroSearch({
  search,
  onSearchChange,
}: {
  search: string
  onSearchChange: (v: string) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section className={cm.cn(cm.textCenter, cm.maxW('2xl'), cm.mxAuto)} data-mol-id="search-hero">
      <h2
        className={cm.cn(
          cm.textSize('4xl'),
          cm.sp('mb', 6),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
        )}
        data-mol-id="hero-title"
      >
        {t('knowledgeHeroSearch.heading', {}, { defaultValue: 'How can we help you today?' })}
      </h2>
      <div className={cm.cn(cm.position('relative'), 'group')} data-mol-id="search-input-group">
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.position('absolute'),
            cm.inset(0, 'y'),
            cm.offset('left', 5),
            cm.pointerEvents('none'),
            cm.textColor('outline'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="search">
            search
          </span>
        </div>
        <input
          className={cm.cn(
            cm.w('full'),
            cm.sp('pr', 6),
            cm.sp('py', 5),
            cm.textSize('lg'),
            cm.sp('pl', 14),
            cm.bgColor('surface-container-lowest'),
            cm.borderStyle('none'),
            cm.cornerRadius('2xl'),
            cm.shadow('xl'),
            cm.shadowColor('slate-200', 50),
            cm.when({ dark: true }).shadow('none'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary', 20),
            cm.transition('all'),
          )}
          data-mol-id="search-input"
          placeholder={t(
            'knowledgeHeroSearch.searchPlaceholder',
            {},
            { defaultValue: 'Search articles, guides, or troubleshooting...' },
          )}
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>
    </section>
  )
}
export default KnowledgeHeroSearch
export { KnowledgeHeroSearch }
