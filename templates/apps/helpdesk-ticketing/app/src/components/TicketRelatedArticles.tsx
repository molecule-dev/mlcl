import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function TicketRelatedArticles({
  articles,
}: {
  articles: Array<{ id: string; title: string; excerpt: string }>
}) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.stack(4),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('3xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
      )}
    >
      <h3
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.flex({ align: 'center', gap: 2 }),
          cm.textColor('on-surface'),
        )}
      >
        <span
          className={cm.cn(cm.textPrimary, cm.iconGlyphFont, cm.textSize({ px: 20 }))}
          data-icon="lightbulb"
        >
          lightbulb
        </span>
        {t('ticketRelatedArticles.heading', {}, { defaultValue: 'Related Articles' })}
      </h3>
      <div className={cm.stack(3)}>
        {articles.length === 0 ? (
          <div className={cm.cn(cm.sp('p', 3), cm.textSize('xs'), cm.textColor('outline'))}>
            {t('ticketRelatedArticles.empty', {}, { defaultValue: 'No related articles.' })}
          </div>
        ) : (
          articles.map((article) => (
            <Link
              key={article.id}
              className={cm.cn(
                cm.sp('p', 3),
                'group',
                cm.display('block'),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('all'),
              )}
              data-mol-id={`kb-link-${article.id}`}
              to={`/knowledge-base/${article.id}`}
            >
              <div
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.when({ group: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {article.title}
              </div>
              <div
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize({ px: 10 }),
                  cm.textColor('outline'),
                  cm.lineClamp(1),
                )}
              >
                {article.excerpt}
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  )
}

export default TicketRelatedArticles
export { TicketRelatedArticles }
