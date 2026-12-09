/**
 * Editorial list row for the Surveys index — title + meta line, status
 * pill, response/NPS counts, hover lift. Designed to stack vertically
 * on the Surveys page and on SurveyDetail's "related surveys" list.
 *
 * Translated from blog/ArticleListItem + crm/ActivityRow editorial
 * patterns, palette aligned with DESIGN.md "Response Table" + "Question
 * Block" radii.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { StatusVariant } from './StatusPill.js'
import { StatusPill } from './StatusPill.js'

export interface SurveyListItemData {
  id: string
  title: string
  /** One-line description shown under the title. */
  description?: string
  /** "Updated 2h ago" / "Created Jan 12". */
  meta: string
  status: StatusVariant
  /** Total responses captured. */
  responses: number
  /** Optional NPS score (-100..100). */
  nps?: number
  /** Optional completion rate as a 0-100 number. */
  completionRate?: number
}

interface SurveyListItemProps extends SurveyListItemData {
  active?: boolean
}

function SurveyListItem({
  id,
  title,
  description,
  meta,
  status,
  responses,
  nps,
  completionRate,
  active = false,
}: SurveyListItemProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <Link
      to={`/surveys/${id}`}
      aria-current={active ? 'page' : undefined}
      className={cm.cn(
        cm.flex({ align: 'start', justify: 'between', gap: 4 }),
        cm.sp('p', 5),
        cm.cornerRadius('xl'),
        cm.bgColor('surface'),
        cm.borderWidth(),
        cm.borderColor({ var: '--color-border' }),
        cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.duration(200),
        cm.shadow('sm'),
        active && cm.borderColor('primary'),
      )}
    >
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }), cm.flex1, cm.minW(0))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
          <StatusPill variant={status} />
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {meta}
          </span>
        </div>
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {title}
        </h3>
        {description && (
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
          >
            {description}
          </p>
        )}
      </div>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'end', gap: 2 }),
          cm.flexShrink(0),
          cm.textAlign('right'),
        )}
      >
        <div className={cm.cn(cm.flex({ direction: 'col' }))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('surveyListItem.responses', {}, { defaultValue: 'Responses' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.tabularNumbers,
            )}
          >
            {responses.toLocaleString()}
          </span>
        </div>
        {nps !== undefined && (
          <span
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('surveyListItem.nps', { nps }, { defaultValue: 'NPS {{nps}}' })}
          </span>
        )}
        {completionRate !== undefined && (
          <span
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'surveyListItem.completion',
              { rate: completionRate },
              { defaultValue: '{{rate}}% complete' },
            )}
          </span>
        )}
      </div>
    </Link>
  )
}

export default SurveyListItem
export { SurveyListItem }
