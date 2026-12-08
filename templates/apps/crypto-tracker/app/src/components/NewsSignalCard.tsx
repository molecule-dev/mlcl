/**
 * Editorial news card — uppercase source/timestamp eyebrow, lg-bold headline,
 * muted summary, signal pill (`bullish` gold-green, `bearish` rose, `neutral`
 * outline) with the matching Material Symbol on the left, and a row of
 * related-symbol chips along the bottom.
 *
 * Translated from blog/ArticleListItem.tsx (editorial typography stack) and
 * personal-finance/ActivityRow.tsx (left-icon + label + meta line).
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type NewsSignal = 'bullish' | 'bearish' | 'neutral'

export interface NewsSignalCardData {
  id: string
  title: string
  source: string
  url: string
  summary: string
  published_at: string
  related_symbols: string[]
  signal: NewsSignal
}

const SIGNAL_PILL: Record<NewsSignal, { bg: string; icon: string }> = {
  bullish: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('success', 15),
        getClassMap().textColor('success'),
      )
    },
    icon: 'trending_up',
  },
  bearish: {
    get bg() {
      return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
    },
    icon: 'trending_down',
  },
  neutral: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    icon: 'radio_button_unchecked',
  },
}

const SIGNAL_LABEL_FALLBACK: Record<NewsSignal, string> = {
  bullish: 'Bullish',
  bearish: 'Bearish',
  neutral: 'Neutral',
}

function fmtAge(iso: string, t: ReturnType<typeof useTranslation>['t']): string {
  const ms = Date.now() - new Date(iso).getTime()
  const h = Math.floor(ms / 3_600_000)
  if (h < 1) return t('newsSignalCard.age.justNow', {}, { defaultValue: 'just now' })
  if (h < 24)
    return t('newsSignalCard.age.hoursAgo', { hours: h }, { defaultValue: '{{hours}}h ago' })
  const d = Math.floor(h / 24)
  if (d < 7) return t('newsSignalCard.age.daysAgo', { days: d }, { defaultValue: '{{days}}d ago' })
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function NewsSignalCard({ item }: { item: NewsSignalCardData }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const pill = SIGNAL_PILL[item.signal]
  return (
    <article
      className={cm.cn(
        cm.sp('p', 6),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.duration(200),
      )}
      data-mol-id={`news-card-${item.id}`}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.sp('mb', 3),
          cm.flexWrap('wrap'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {item.source}
          <span className={cm.cn(cm.sp('mx', 2), cm.opacity(60))}>·</span>
          {fmtAge(item.published_at, t)}
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 2),
            cm.roundedFull,
            cm.sp('py', 0.5),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            pill.bg,
          )}
          data-mol-id={`news-signal-${item.signal}`}
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>{pill.icon}</span>
          {t(
            `newsSignalCard.signal.${item.signal}`,
            {},
            { defaultValue: SIGNAL_LABEL_FALLBACK[item.signal] },
          )}
        </span>
      </header>
      <a
        href={item.url}
        target="_blank"
        rel="noreferrer"
        className={cm.cn(
          cm.textSize('lg'),
          cm.fontWeight('bold'),
          cm.lineHeight('snug'),
          cm.textColor('on-surface'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        {item.title}
      </a>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.sp('mt', 2),
          cm.lineHeight('relaxed'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {item.summary}
      </p>
      {item.related_symbols.length > 0 ? (
        <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.sp('mt', 4), cm.flexWrap('wrap'))}>
          {item.related_symbols.map((sym) => (
            <span
              key={sym}
              className={cm.cn(
                cm.sp('px', 2),
                cm.roundedFull,
                cm.sp('py', 0.5),
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary-container'),
              )}
            >
              {sym}
            </span>
          ))}
        </div>
      ) : null}
    </article>
  )
}
