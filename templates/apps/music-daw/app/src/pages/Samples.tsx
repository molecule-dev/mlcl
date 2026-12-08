import { useEffect, useMemo, useState } from 'react'

import { unwrapList } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SampleTable } from '../components/SampleTable.js'

interface Sample {
  id: string
  name: string
  pack: string
  bpm: number
  key: string
  duration_seconds: number
  category: string
  cover_index: number
  is_loop?: boolean
}

const CATEGORIES = [
  { key: 'all', defaultLabel: 'All' },
  { key: 'drums', defaultLabel: 'Drums' },
  { key: 'bass', defaultLabel: 'Bass' },
  { key: 'synth', defaultLabel: 'Synths' },
  { key: 'vocal', defaultLabel: 'Vocals' },
  { key: 'fx', defaultLabel: 'FX' },
] as const

type CategoryKey = (typeof CATEGORIES)[number]['key']

export function Samples() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [samples, setSamples] = useState<Sample[]>([])
  const [category, setCategory] = useState<CategoryKey>('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get<unknown>('/api/samples')
      .then((res) => {
        if (cancelled) return
        setSamples(unwrapList<Sample>(res.data))
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) {
          setError(t('samples.loadError', {}, { defaultValue: 'Failed to load sample library.' }))
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const visible = useMemo(() => {
    return samples.filter((s) => {
      if (category !== 'all' && s.category !== category) return false
      if (
        search.trim() &&
        !`${s.name} ${s.pack}`.toLowerCase().includes(search.trim().toLowerCase())
      )
        return false
      return true
    })
  }, [samples, category, search])

  // Featured packs — derived from the user's OWN library (grouped by the
  // sample `pack` field), never a hardcoded demo fleet of pack names.
  const packs = useMemo(() => {
    const packCounts = new Map<string, number>()
    for (const s of samples) {
      const pack = s.pack?.trim()
      if (!pack) continue
      packCounts.set(pack, (packCounts.get(pack) ?? 0) + 1)
    }
    return [...packCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 6)
  }, [samples])

  // Deterministic waveform silhouette per pack — seeded from the pack name so
  // server renders and re-renders agree (no Math.random flicker).
  const packWave = (name: string): number[] => {
    let seed = 0
    for (let i = 0; i < name.length; i += 1) seed = (seed * 31 + name.charCodeAt(i)) % 9973
    return Array.from({ length: 14 }, (_, i) => {
      seed = (seed * 137 + 41 + i * 7) % 9973
      return 25 + (seed % 75)
    })
  }

  return (
    <div
      className={cm.cn(
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('end'),
          cm.justifyContent('between'),
          cm.gap(4),
          cm.flexWrap('wrap'),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('nav.library', {}, { defaultValue: 'Library' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 1),
            )}
          >
            {t('samples.title', {}, { defaultValue: 'Samples & loops' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 2))}
          >
            {t(
              'samples.subtitle',
              { count: samples.length },
              { defaultValue: '{{count}} royalty-free assets · drag straight onto a track' },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.minW({ px: 260 }),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'samples.searchPlaceholder',
              {},
              { defaultValue: 'Search by name, pack, or key' },
            )}
            className={cm.cn(
              cm.flexFactor(1),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.outline('none'),
              cm.textSize('sm'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            )}
          />
        </div>
      </header>

      {packs.length > 0 && (
        <section aria-labelledby="samples-packs-title" data-testid="featured-packs">
          <h2
            id="samples-packs-title"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.sp('mb', 3),
            )}
          >
            {t('samples.featuredPacks', {}, { defaultValue: 'Featured packs' })}
          </h2>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.gap(4),
              cm.overflow('auto', 'x'),
              cm.sp('pb', 2),
            )}
          >
            {packs.map((pack) => (
              <button
                key={pack.name}
                type="button"
                data-mol-id="samples-pack-card"
                onClick={() => {
                  setCategory('all')
                  setSearch(pack.name)
                }}
                title={t(
                  'samples.filterByPack',
                  { pack: pack.name },
                  { defaultValue: 'Filter the library to {{pack}}' },
                )}
                className={cm.cn(
                  cm.minW({ px: 220 }),
                  cm.textAlign('left'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 4),
                  cm.spaceBetween(3, 'vertical'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-lowest'),
                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 60),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.h(10), cm.display('flex'), cm.alignItems('end'), cm.gap(1))}
                  aria-hidden="true"
                >
                  {packWave(pack.name).map((height, i) => (
                    <span
                      key={i}
                      className={cm.cn(cm.w(1), cm.cornerRadius('full'), cm.bgColor('primary'))}
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </span>
                <span className={cm.cn(cm.display('block'))}>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                    )}
                  >
                    {pack.name}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 0.5),
                      cm.tabularNumbers,
                    )}
                  >
                    {t(
                      'samples.packSoundCount',
                      { count: pack.count },
                      { defaultValue: '{{count}} sounds' },
                    )}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.flexWrap('wrap'),
        )}
      >
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setCategory(c.key)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.transition('colors'),
              category === c.key
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )}
          >
            {t(`samples.category.${c.key}`, {}, { defaultValue: c.defaultLabel })}
          </button>
        ))}
      </div>

      {error && (
        <p
          role="alert"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-error-container'),
            cm.bgColor('error-container'),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.cornerRadius('lg'),
          )}
        >
          {error}
        </p>
      )}
      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t('samples.loading', {}, { defaultValue: 'Loading library…' })}
        </p>
      ) : visible.length === 0 ? (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.textAlign('center'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            queue_music
          </span>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 3),
            )}
          >
            {t('samples.empty', {}, { defaultValue: 'No samples match your filter.' })}
          </p>
        </div>
      ) : (
        <>
          {/* The table rows are real links (keyboard + SR reachable); the old
              delegated click handler only mirrored the navigation the links
              already perform, so it was removed rather than given a fake role. */}
          <SampleTable samples={visible} />
        </>
      )}
    </div>
  )
}
