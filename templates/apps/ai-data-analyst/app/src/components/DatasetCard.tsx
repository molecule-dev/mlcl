/**
 * Bespoke dataset card — format glyph chip, name, description, dense
 * row/cols/size dt-dd row, schema-column chip strip, "ANALYZED Xh AGO"
 * eyebrow. Hover lifts card and reveals primary border.
 *
 * Translated from personal-finance/AccountCard.tsx (status pill + headline +
 * dense KPI strip + chip footer) and crm/ActivityFeed editorial cards.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type DatasetFormat = 'csv' | 'xlsx' | 'json' | 'parquet'

export interface DatasetCardData {
  id: string
  name: string
  description: string
  rows: number
  cols: number
  size_bytes: number
  last_analyzed_at: string | null
  format: DatasetFormat
  column_preview: string[]
}

const FORMAT_TONE: Record<DatasetFormat, { chip: string; glyph: string }> = {
  csv: {
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('success', 10),
        getClassMap().textColor('success'),
        getClassMap().borderColor('success', undefined, 30),
      )
    },
    get glyph() {
      return getClassMap().textColor('success')
    },
  },
  xlsx: {
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('primary', 10),
        getClassMap().textColor('primary'),
        getClassMap().borderColor('primary', undefined, 30),
      )
    },
    get glyph() {
      return getClassMap().textColor('primary')
    },
  },
  json: {
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary', 10),
        getClassMap().textColor('secondary'),
        getClassMap().borderColor('secondary', undefined, 30),
      )
    },
    get glyph() {
      return getClassMap().textColor('secondary')
    },
  },
  parquet: {
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-container', 15),
        getClassMap().textColor('tertiary-container'),
        getClassMap().borderColor('tertiary-container', undefined, 30),
      )
    },
    get glyph() {
      return getClassMap().textColor('tertiary-container')
    },
  },
}

function fmtBytes(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} GB`
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} MB`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)} KB`
  return `${n} B`
}

function fmtRelative(iso: string | null): string {
  if (!iso) return 'never'
  const d = new Date(iso)
  const diffH = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60))
  if (diffH < 1) return 'just now'
  if (diffH < 24) return `${diffH}h ago`
  return `${Math.floor(diffH / 24)}d ago`
}

export interface DatasetCardProps {
  dataset: DatasetCardData
}

export function DatasetCard({ dataset }: DatasetCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone = FORMAT_TONE[dataset.format] ?? FORMAT_TONE.csv

  return (
    <Link
      to={`/datasets/${dataset.id}`}
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 4 }),
        cm.sp('p', 5),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 50),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
        cm.transition('all'),
        cm.duration(200),
        'group',
      )}
    >
      <header className={cm.flex({ align: 'center', justify: 'between' })}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('black'),
            cm.borderWidth(),
            cm.fontFamily('mono'),
            tone.chip,
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined', cm.textSize('xs'), tone.glyph)}
            aria-hidden="true"
          >
            table_view
          </span>
          {dataset.format}
        </span>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'datasetCard.analyzedPrefix',
            { when: fmtRelative(dataset.last_analyzed_at) },
            { defaultValue: 'analyzed {{when}}' },
          )}
        </span>
      </header>

      <div className={cm.flex({ direction: 'col', gap: 1 })}>
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
            cm.lineHeight('snug'),
            cm.textColor('on-surface'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {dataset.name}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('relaxed'),
            cm.lineClamp(2),
          )}
        >
          {dataset.description}
        </p>
      </div>

      <dl
        className={cm.cn(
          cm.grid({ cols: 3, gap: 3 }),
          cm.borderWidth(undefined, 'y'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.sp('py', 3),
        )}
      >
        <div>
          <dt
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('datasetCard.rows', {}, { defaultValue: 'Rows' })}
          </dt>
          <dd
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.fontFamily('headline'),
              cm.tabularNumbers,
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
            )}
          >
            {dataset.rows.toLocaleString()}
          </dd>
        </div>
        <div>
          <dt
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('datasetCard.cols', {}, { defaultValue: 'Cols' })}
          </dt>
          <dd
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.fontFamily('headline'),
              cm.tabularNumbers,
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
            )}
          >
            {dataset.cols}
          </dd>
        </div>
        <div>
          <dt
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.size', {}, { defaultValue: 'Size' })}
          </dt>
          <dd
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.fontFamily('headline'),
              cm.tabularNumbers,
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
            )}
          >
            {fmtBytes(dataset.size_bytes)}
          </dd>
        </div>
      </dl>

      <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 2 }), cm.minH({ px: 28 }))}>
        {dataset.column_preview.slice(0, 4).map((c) => (
          <span
            key={c}
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.bgColor('surface-container'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {c}
          </span>
        ))}
        {dataset.column_preview.length > 4 ? (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.alignSelf('center'),
              cm.fontFamily('mono'),
            )}
          >
            +{dataset.column_preview.length - 4}
          </span>
        ) : null}
      </div>
    </Link>
  )
}

export default DatasetCard
