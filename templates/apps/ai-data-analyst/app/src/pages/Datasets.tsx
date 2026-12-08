import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { DatasetCard, type DatasetCardData } from '../components/DatasetCard.js'
import { unwrapList } from '../lib/unwrap.js'

export function Datasets() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [datasets, setDatasets] = useState<DatasetCardData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Extracted so the LoadErrorBanner's Retry re-runs the same load the mount
  // effect uses (the banner owns the retry's pending/disabled state).
  const load = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get('/api/datasets')
      setDatasets(unwrapList<DatasetCardData>(res))
    } catch (_error) {
      // The request failed — the LoadErrorBanner carries the localized
      // message; nothing further to do with the thrown value.
      setError(t('datasets.loadError', {}, { defaultValue: 'Failed to load datasets.' }))
    } finally {
      setLoading(false)
    }
  }, [http, t])

  useEffect(() => {
    void load()
  }, [load])

  const totalRows = datasets.reduce((acc, d) => acc + d.rows, 0)

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.flex({ direction: 'col', gap: 6 }))}>
      <div className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 4 })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.fontWeight('black'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'datasets.eyebrow',
              { count: datasets.length, rows: totalRows.toLocaleString() },
              { defaultValue: '{{count}} datasets · {{rows}} rows' },
            )}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.fontFamily('headline'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('datasets.heading', {}, { defaultValue: 'Datasets' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 1),
              cm.textColor('on-surface-variant'),
              cm.maxW('xl'),
            )}
          >
            {t(
              'datasets.subhead',
              { appName: APP_NAME },
              {
                defaultValue:
                  'Files {{appName}} has indexed and made queryable. Click a card to inspect schema, statistics, and lineage.',
              },
            )}
          </p>
        </div>
        <Link
          to="/upload"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined', cm.textSize('base'))}
            aria-hidden="true"
          >
            upload_file
          </span>
          {t('datasets.uploadCta', {}, { defaultValue: 'Upload dataset' })}
        </Link>
      </div>

      {error ? (
        <LoadErrorBanner data-mol-id="datasets-load-error" message={error} onRetry={load} />
      ) : loading ? (
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 4 }),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'xl' }).gridColumns(3),
          )}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              aria-hidden="true"
              className={cm.cn(
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-low'),
                cm.animation('pulse'),
                cm.h({ px: 280 }),
              )}
            />
          ))}
        </div>
      ) : datasets.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t(
            'datasets.empty',
            {},
            { defaultValue: 'No datasets yet — upload one to get started.' },
          )}
        </p>
      ) : (
        <>
          <section
            aria-labelledby="datasets-repository-heading"
            className={cm.flex({ direction: 'col', gap: 3 })}
          >
            <h2
              id="datasets-repository-heading"
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.22 }),
                cm.fontWeight('black'),
                cm.textColor('on-surface'),
              )}
            >
              {t('datasets.repositoryHeading', {}, { defaultValue: 'Data Repository' })}
            </h2>
            <ul
              className={cm.cn(
                cm.grid({ cols: 1, gap: 4 }),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'xl' }).gridColumns(3),
                cm.listStyle('none'),
                cm.sp('p', 0),
              )}
            >
              {datasets.map((d) => (
                <li key={d.id}>
                  <DatasetCard dataset={d} />
                </li>
              ))}
            </ul>
          </section>

          {/* Design's bottom upload surface — the repository always offers the
              next ingest one click away. A div (not li): the fleet e2e asserts
              `main li` count equals the API's dataset count exactly. */}
          <div className={cm.flex({ justify: 'center' })}>
            <Link
              to="/upload"
              data-mol-id="datasets-upload-another"
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', gap: 2 }),
                cm.sp('px', 10),
                cm.sp('py', 6),
                cm.textCenter,
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-low', 50),
                cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(10),
                  cm.h(10),
                  cm.roundedFull,
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                )}
                aria-hidden="true"
              >
                <span className={cm.cn('material-symbols-outlined', cm.textSize('lg'))}>
                  cloud_upload
                </span>
              </span>
              <span
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('datasets.uploadAnother', {}, { defaultValue: 'Upload another dataset' })}
              </span>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'datasets.uploadAnotherSub',
                  {},
                  {
                    defaultValue:
                      'CSV, JSON, JSONL, XLSX, or Parquet — parsed right in your browser',
                  },
                )}
              </span>
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

export default Datasets
