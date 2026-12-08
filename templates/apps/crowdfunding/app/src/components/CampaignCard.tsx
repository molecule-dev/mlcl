import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CampaignProgressBar } from './CampaignProgressBar.js'

export interface CampaignCardData {
  id: string
  title: string
  category: string
  cover_image_url: string
  creator_name: string
  creator_avatar_url?: string | null
  pledged_cents: number
  goal_cents: number
  backer_count: number
  days_left: number
}

interface CampaignCardProps {
  campaign: CampaignCardData
}

function fmtUsd(cents: number) {
  return `$${Math.round(cents / 100).toLocaleString()}`
}

/**
 * Campaign card — 16:9 cover image with category badge overlay, creator
 * avatar row, color-shifting progress bar, and pledged/backers/days_left
 * stat triad. Lifts on hover.
 *
 * Pattern translated from blog/ArticleListItem + the polished campaign
 * card recipe in §1.3 of POLISHED-PATTERN-CATALOG.
 */
export function CampaignCard({ campaign }: CampaignCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const fundedAtLeast = campaign.pledged_cents >= campaign.goal_cents

  return (
    <Link
      to={`/campaign/${campaign.id}`}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.overflow('hidden'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.duration(300),
      )}
      data-mol-id={`campaign-card-${campaign.id}`}
    >
      <div
        className={cm.cn(
          cm.w('full'),
          cm.position('relative'),
          cm.aspectRatio('video'),
          cm.bgColor('surface-container'),
          cm.overflow('hidden'),
        )}
      >
        {campaign.cover_image_url ? (
          <img
            alt={campaign.title}
            src={campaign.cover_image_url}
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.when({ group: 'hover' }).scale(105),
              cm.transition('transform'),
              cm.duration(500),
            )}
          />
        ) : (
          <div
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            style={{
              background:
                'linear-gradient(135deg, var(--color-secondary) 0%, var(--color-primary-light) 100%)',
            }}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('white', 50), cm.textSize('5xl'))}
              aria-hidden="true"
            >
              image
            </span>
          </div>
        )}
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('top', 4),
            cm.offset('left', 4),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.shadow('md'),
            cm.bgColor('primary'),
            cm.textColor('white'),
          )}
        >
          {campaign.category}
        </span>
      </div>

      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.sp('p', 6), cm.flex1)}>
        <h3
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.sp('mb', 3),
            cm.textColor('on-surface'),
            cm.lineClamp(2),
            cm.lineHeight('tight'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {campaign.title}
        </h3>

        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 6))}>
          <div
            className={cm.cn(
              cm.w(6),
              cm.h(6),
              cm.roundedFull,
              cm.overflow('hidden'),
              cm.bgColor('surface-container'),
            )}
          >
            {campaign.creator_avatar_url ? (
              <img
                alt={campaign.creator_name}
                src={campaign.creator_avatar_url}
                className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
              />
            ) : (
              <div
                className={cm.cn(
                  cm.w('full'),
                  cm.h('full'),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.textSize('xs'),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))',
                  color: 'white',
                }}
              >
                {campaign.creator_name.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'campaignCard.byCreator',
              { name: campaign.creator_name },
              { defaultValue: 'by {{name}}' },
            )}
          </span>
        </div>

        <div className={cm.cn(cm.stack(4), cm.sp('mt', 'auto'))}>
          <CampaignProgressBar
            pledgedCents={campaign.pledged_cents}
            goalCents={campaign.goal_cents}
            size="compact"
          />

          <div
            className={cm.cn(
              cm.flex({ align: 'baseline', justify: 'between' }),
              cm.sp('pt', 4),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant'),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.tabularNumbers,
                )}
              >
                {fmtUsd(campaign.pledged_cents)}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {fundedAtLeast
                  ? t('campaignCard.raised', {}, { defaultValue: 'Raised' })
                  : t('campaignCard.pledged', {}, { defaultValue: 'Pledged' })}
              </p>
            </div>
            <div className={cm.cn(cm.flex({ direction: 'col', align: 'end' }), cm.textSize('xs'))}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.tabularNumbers,
                )}
              >
                {t(
                  'campaignCard.backers',
                  { count: campaign.backer_count },
                  {
                    defaultValue: campaign.backer_count === 1 ? '1 backer' : '{{count}} backers',
                  },
                )}
              </span>
              <span className={cm.cn(cm.textColor('on-surface-variant'), cm.tabularNumbers)}>
                {campaign.days_left > 0
                  ? t(
                      'campaignCard.daysLeft',
                      { count: campaign.days_left },
                      {
                        defaultValue:
                          campaign.days_left === 1 ? '1 day left' : '{{count}} days left',
                      },
                    )
                  : t('campaignCard.ended', {}, { defaultValue: 'Ended' })}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  )
}

export default CampaignCard
