import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Provider {
  id: string
  first_name: string
  last_name: string
  specialty: string
  title: string
  avatar_url?: string
  rating: number
  total_reviews: number
  consultation_fee: number
  languages: string[]
  is_accepting_patients: boolean
}

interface Specialty {
  id: string
  slug?: string
  label: string
  icon?: string
}

export function Providers() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [providers, setProviders] = useState<Provider[]>([])
  const [specialties, setSpecialties] = useState<Specialty[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSpecialty, setSelectedSpecialty] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    http
      .get('/api/providers/specialties')
      .then((res) => setSpecialties(unwrapList<Specialty>(res)))
      .catch(() => {
        // Specialty chips are optional refinement — the directory still works.
      })
  }, [http])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const load =
      searchQuery.length >= 2
        ? http.get(`/api/providers/search?q=${encodeURIComponent(searchQuery)}`)
        : (() => {
            const params = new URLSearchParams()
            if (selectedSpecialty) params.set('specialty', selectedSpecialty)
            params.set('available', 'true')
            return http.get(`/api/providers?${params}`)
          })()
    load
      .then((res) => {
        if (cancelled) return
        setProviders(unwrapList<Provider>(res))
        setError(null)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('providers.loadError', {}, { defaultValue: 'Failed to load providers.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, searchQuery, selectedSpecialty, t])

  const inputClass = cm.cn(
    cm.sp('px', 3),
    cm.sp('py', 2),
    cm.textSize('sm'),
    cm.w('full'),
    cm.borderWidth(),
    cm.borderColor('outline-variant'),
    cm.cornerRadius('md'),
    cm.bgColor('surface'),
  )

  return (
    <div
      data-mol-id="page-providers"
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('providers.title', {}, { defaultValue: 'Find a Provider' })}
        </h1>
      </header>

      <div className={cm.cn(cm.flex({ gap: 'md', wrap: 'wrap' }))}>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t(
            'providers.searchPlaceholder',
            {},
            { defaultValue: 'Search by name, specialty...' },
          )}
          className={cm.cn(inputClass, cm.flexFactor(1), 'search-input')}
          style={{ minWidth: '240px' }}
        />
        <select
          value={selectedSpecialty}
          onChange={(e) => setSelectedSpecialty(e.target.value)}
          className={cm.cn(inputClass, cm.when({ from: 'sm' }).w('auto'), 'filter-select')}
          aria-label={t('providers.filterBySpecialty', {}, { defaultValue: 'Filter by specialty' })}
        >
          <option value="">
            {t('providers.allSpecialties', {}, { defaultValue: 'All Specialties' })}
          </option>
          {specialties.map((s) => (
            <option key={s.id} value={s.slug || s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))} role="alert">
          {error}
        </p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('providers.loading', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : providers.length === 0 ? (
        <p
          className={cm.cn(
            cm.card(),
            cm.sp('p', 12),
            cm.textCenter,
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('providers.noResults', {}, { defaultValue: 'No providers found.' })}
        </p>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
          )}
        >
          {providers.map((provider) => (
            <Link
              key={provider.id}
              to={`/providers/${provider.id}/book`}
              className={cm.cn(
                'provider-card',
                cm.card(),
                cm.sp('p', 5),
                cm.flex({ align: 'start', gap: 'md' }),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(12),
                  cm.w(12),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                  cm.flexShrink(0),
                  cm.overflow('hidden'),
                )}
              >
                {provider.avatar_url ? (
                  <img
                    src={provider.avatar_url}
                    alt={`${provider.first_name} ${provider.last_name}`}
                    className={cm.cn(cm.h('full'), cm.w('full'), cm.objectFit('cover'))}
                  />
                ) : (
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                    {provider.first_name[0]}
                    {provider.last_name[0]}
                  </span>
                )}
              </div>
              <div className={cm.cn(cm.flex1, cm.minW(0), cm.spaceBetween(1, 'vertical'))}>
                <h3
                  className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'), cm.textTruncate)}
                >
                  {provider.title} {provider.first_name} {provider.last_name}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.textTruncate,
                  )}
                >
                  {provider.specialty}
                </p>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.textSize('xs'))}>
                  <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('warning'))}>
                    {Number(provider.rating ?? 0).toFixed(1)} ★
                  </span>
                  <span className={cm.textColor('on-surface-variant')}>
                    {t(
                      'providers.reviews',
                      { count: provider.total_reviews ?? 0 },
                      { defaultValue: '({{count}} reviews)' },
                    )}
                  </span>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('primary'),
                  )}
                >
                  {t(
                    'providers.consultationFee',
                    { fee: Number(provider.consultation_fee ?? 0) },
                    { defaultValue: '${{fee}} per visit' },
                  )}
                </p>
                {provider.is_accepting_patients && (
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.display('inline-block'),
                      cm.cornerRadius('default'),
                      cm.bgColor('success-container'),
                      cm.textColor('on-success-container'),
                    )}
                  >
                    {t(
                      'providers.acceptingPatients',
                      {},
                      { defaultValue: 'Accepting new patients' },
                    )}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
