import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Channel {
  id: string
  name: string
  handle: string
  subscriber_count: number
  video_count: number
  avatar_index: number
  banner_index?: number
  description?: string
  subscribed?: boolean
  has_new?: boolean
  unread_count?: number
}

interface ChannelStripCardProps {
  channel: Channel
  /** Layout: 'horizontal' is the wide row card; 'vertical' is the
   *  centered avatar-first card used in subscription rails. */
  layout?: 'horizontal' | 'vertical'
}

const AVATAR_GRADIENTS = [
  'linear-gradient(135deg, #f43f5e 0%, #be185d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0e7490 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #c2410c 100%)',
  'linear-gradient(135deg, #10b981 0%, #047857 100%)',
  'linear-gradient(135deg, #ec4899 0%, #9d174d 100%)',
  'linear-gradient(135deg, #7c3aed 0%, #4c1d95 100%)',
]

function fmtSubscribers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return String(n)
}

/**
 * Editorial channel card — circular gradient avatar with optional
 * unread/new dot, channel name in tight tracking, handle + subscriber
 * count meta, subscribe pill (rose accent when not subscribed,
 * surface-container when subscribed). Two layout modes:
 * horizontal (used in Subscriptions feed list) and vertical
 * (used in channel grid + sidebar).
 *
 * Translated from music-streaming's PlaylistGrid card +
 * personal-finance's ActivityRow row pattern, recoloured with Spool's
 * violet/rose accent palette.
 */
export function ChannelStripCard({ channel, layout = 'horizontal' }: ChannelStripCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const avatarGradient = AVATAR_GRADIENTS[channel.avatar_index % AVATAR_GRADIENTS.length]
  const subscribed = !!channel.subscribed

  const SubscribeButton = (
    <span
      className={cm.cn(
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.gap(1.5),
        cm.sp('px', 4),
        cm.h(9),
        cm.cornerRadius('full'),
        cm.textSize('xs'),
        cm.fontWeight('bold'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.transition('colors'),
        subscribed
          ? cm.cn(
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
            )
          : cm.cn(
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
            ),
      )}
    >
      {subscribed ? (
        <>
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
            check
          </span>
          {t('channelStripCard.subscribed', {}, { defaultValue: 'Subscribed' })}
        </>
      ) : (
        t('channelStripCard.subscribe', {}, { defaultValue: 'Subscribe' })
      )}
    </span>
  )

  if (layout === 'vertical') {
    return (
      <Link
        to={`/channel/${channel.id}`}
        className={cm.cn(
          'group',
          cm.display('block'),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.sp('p', 5),
          cm.textAlign('center'),
          cm.when({ on: 'hover' }).shadow('lg'),
          cm.transition('all'),
          cm.when({ on: 'hover' }).translateY(-0.5),
        )}
      >
        <div className={cm.cn(cm.position('relative'), cm.display('inline-block'))}>
          <div
            className={cm.cn(
              cm.w(20),
              cm.h(20),
              cm.sp('mx', 'auto'),
              cm.cornerRadius('full'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.shadow('md'),
            )}
            style={{ background: avatarGradient }}
            aria-hidden="true"
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 36 }),
                cm.textColor('white', 85),
              )}
            >
              person
            </span>
          </div>
          {channel.has_new && (
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 0),
                cm.offset('right', 0),
                cm.w(3),
                cm.h(3),
                cm.cornerRadius('full'),
                cm.bgColor('error'),
                cm.borderWidth(2),
                cm.borderColor('surface-container-lowest'),
              )}
              aria-hidden="true"
            />
          )}
        </div>
        <h3
          className={cm.cn(
            cm.sp('mt', 3),
            cm.textSize('sm'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textTruncate,
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {channel.name}
        </h3>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.textColor('on-surface-variant'),
            cm.tabularNumbers,
            cm.sp('mt', 0.5),
          )}
        >
          {t(
            'channelStripCard.subscribersCount',
            { count: fmtSubscribers(channel.subscriber_count) },
            { defaultValue: '{{count}} subscribers' },
          )}
        </p>
        <div className={cm.cn(cm.sp('mt', 3), cm.display('inline-block'))}>{SubscribeButton}</div>
      </Link>
    )
  }

  return (
    <Link
      to={`/channel/${channel.id}`}
      className={cm.cn(
        'group',
        cm.display('flex'),
        cm.alignItems('center'),
        cm.gap(4),
        cm.sp('p', 4),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
        cm.transition('all'),
      )}
    >
      <div
        className={cm.cn(
          cm.w(16),
          cm.h(16),
          cm.cornerRadius('full'),
          cm.flexShrink(0),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.shadow('md'),
          cm.position('relative'),
        )}
        style={{ background: avatarGradient }}
        aria-hidden="true"
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }), cm.textColor('white', 85))}
        >
          person
        </span>
        {channel.has_new && (
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.offset('right', 0),
              cm.w(3),
              cm.h(3),
              cm.cornerRadius('full'),
              cm.bgColor('error'),
              cm.borderWidth(2),
              cm.borderColor('surface-container-lowest'),
            )}
            aria-hidden="true"
          />
        )}
      </div>
      <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <h3
          className={cm.cn(
            cm.textSize('base'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textTruncate,
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {channel.name}
        </h3>
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(1.5),
            cm.sp('mt', 0.5),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.textTruncate)}>@{channel.handle}</span>
          <span aria-hidden="true">·</span>
          <span className={cm.cn(cm.tabularNumbers, cm.flexShrink(0))}>
            {t(
              'channelStripCard.subscribersCount',
              { count: fmtSubscribers(channel.subscriber_count) },
              { defaultValue: '{{count}} subscribers' },
            )}
          </span>
        </div>
        {channel.description && (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.lineClamp(1),
              cm.sp('mt', 1),
            )}
          >
            {channel.description}
          </p>
        )}
      </div>
      <div className={cm.cn(cm.flexShrink(0))}>{SubscribeButton}</div>
    </Link>
  )
}

export type { Channel }
