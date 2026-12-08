import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import type { CompanyProfile } from '../components/CompanyProfileCard.js'
import { CompanyProfileCard } from '../components/CompanyProfileCard.js'
import { unwrapList } from '../lib/unwrap.js'

export function Companies() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [companies, setCompanies] = useState<CompanyProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [query, setQuery] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(false)
    http
      .get('/api/companies?limit=50')
      .then((res) => {
        if (cancelled) return
        setCompanies(unwrapList<CompanyProfile>(res))
      })
      .catch(() => {
        if (!cancelled) {
          setCompanies([])
          setLoadError(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, reloadKey])

  const filtered = companies.filter((c) => {
    if (!query.trim()) return true
    const q = query.toLowerCase()
    return (
      c.name.toLowerCase().includes(q) ||
      (c.location ?? '').toLowerCase().includes(q) ||
      (c.industry ?? '').toLowerCase().includes(q)
    )
  })

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <header
        className={cm.flex({
          align: 'end',
          justify: 'between',
          wrap: 'wrap',
          gap: 'md',
        })}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('companies.eyebrow', {}, { defaultValue: 'Featured employers' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'companies.heading',
              { app: APP_NAME },
              { defaultValue: 'Companies hiring on {{app}}' },
            )}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'companies.subheading',
              {},
              {
                defaultValue: 'Browse company profiles \u2014 culture, benefits, every open role.',
              },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.w('full'),
            cm.minW(0),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-lowest'),
            cm.when({ from: 'md' }).w('auto'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 18 }),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'companies.searchPlaceholder',
              {},
              { defaultValue: 'Search by name, industry, location' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.minW(0),
              cm.bgColor('transparent'),
              cm.outline('none'),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.when({ from: 'md' }).w(72),
            )}
            aria-label={t(
              'companies.searchPlaceholder',
              {},
              { defaultValue: 'Search by name, industry, location' },
            )}
          />
        </div>
      </header>

      {loading ? (
        <p
          className={cm.cn(
            cm.sp('py', 12),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('companies.loading', {}, { defaultValue: 'Loading\u2026' })}
        </p>
      ) : loadError ? (
        <LoadErrorBanner
          message={t(
            'companies.loadError',
            {},
            { defaultValue: 'Companies could not be loaded \u2014 check your connection.' },
          )}
          onRetry={() => {
            setReloadKey((k) => k + 1)
          }}
        />
      ) : filtered.length === 0 ? (
        <p
          className={cm.cn(
            cm.sp('py', 12),
            cm.textCenter,
            cm.textSize('sm'),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'companies.empty',
            {},
            {
              defaultValue: 'No companies match your search \u2014 try a different term.',
            },
          )}
        </p>
      ) : (
        <div className={cm.grid({ cols: 3, gap: 'md' })}>
          {filtered.map((c) => (
            <CompanyProfileCard key={c.id} company={c} />
          ))}
        </div>
      )}
    </div>
  )
}
