import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PhotoEditorLayout } from '../components/PhotoEditorLayout.js'
import { PresetTile } from '../components/PresetTile.js'
import { type ApiPreset, presetToSamplePreset } from '../lib/image-adapter.js'

const CATEGORIES = [
  { id: 'all', icon: 'all_inclusive', defaultLabel: 'All packs' },
  { id: 'mood', icon: 'auto_awesome', defaultLabel: 'Mood' },
  { id: 'cinema', icon: 'theaters', defaultLabel: 'Cinema' },
  { id: 'studio', icon: 'lightbulb', defaultLabel: 'Studio' },
  { id: 'street', icon: 'streetview', defaultLabel: 'Street' },
  { id: 'mono', icon: 'monochrome_photos', defaultLabel: 'Mono' },
] as const

type CategoryId = (typeof CATEGORIES)[number]['id']

export function Presets() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [category, setCategory] = useState<CategoryId>('all')
  const [activePresetId, setActivePresetId] = useState<string | null>(null)
  const [presets, setPresets] = useState<ApiPreset[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get<ApiPreset[]>('/filters/presets')
      .then((res) => {
        if (cancelled) return
        setPresets(Array.isArray(res.data) ? res.data : [])
        setLoadError(null)
      })
      .catch((err: Error) => {
        if (cancelled) return
        setLoadError(err.message ?? 'Could not load presets.')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const samplePresets = useMemo(() => presets.map(presetToSamplePreset), [presets])

  const visible =
    category === 'all' ? samplePresets : samplePresets.filter((p) => p.category === category)

  return (
    <PhotoEditorLayout
      title={t('presets.title', {}, { defaultValue: 'Presets' })}
      breadcrumb={t('presets.breadcrumb', {}, { defaultValue: '// presets › library' })}
    >
      {/* Hero band */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.borderWidth(),
          cm.borderColor({ var: '--photo-border' }),
          cm.sp('mb', 8),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--photo-hero-from) 0%, var(--photo-hero-via) 50%, var(--photo-hero-to) 130%)',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--photo-accent' }, 35),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -10),
            cm.offset('top', -10),
            cm.w(48),
            cm.h(48),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--photo-danger' }, 25),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(12),
            cm.gap(6),
            cm.sp('p', 8),
            cm.when({ from: 'lg' }).sp('p', 10),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(7))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 75),
              )}
            >
              {t('presets.hero.eyebrow', {}, { defaultValue: 'Preset library' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.lineHeight({ ratio: 1.02 }),
                cm.textColor('white'),
                cm.sp('mt', 2),
              )}
            >
              {t('presets.hero.headline', {}, { defaultValue: 'A pack for every shoot' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('white', 85),
                cm.sp('mt', 3),
                cm.maxW('md'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'presets.hero.body',
                {},
                {
                  defaultValue:
                    'Hand-tuned LUTs and parametric stacks. One click to preview, two to commit on the active frame.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.when({ from: 'md' }).columnSpan(5),
              cm.display('grid'),
              cm.gridColumns(2),
              cm.gap(3),
            )}
          >
            <PresetStat
              value={String(samplePresets.length)}
              labelKey="presets.hero.statTotal"
              defaultLabel="Curated"
              accent="#a78bfa"
            />
            <PresetStat
              value="32-bit"
              labelKey="presets.hero.statDepth"
              defaultLabel="Float depth"
              accent="#22d3ee"
            />
            <PresetStat
              value="100%"
              labelKey="presets.hero.statReversible"
              defaultLabel="Reversible"
              accent="#34d399"
            />
            <PresetStat
              value="∞"
              labelKey="presets.hero.statStack"
              defaultLabel="Stack depth"
              accent="#f472b6"
            />
          </div>
        </div>
      </section>

      {/* Category chip rail */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.flexWrap('wrap'),
          cm.sp('mb', 6),
        )}
      >
        {CATEGORIES.map((c) => {
          const active = category === c.id
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              data-mol-id={`presets-cat-${c.id}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 11 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.borderWidth(),
                cm.transition('colors'),
                active
                  ? cm.cn(
                      cm.bgColor({ var: '--photo-accent' }, 20),
                      cm.textColor({ var: '--photo-panel-text-highlight' }),
                      cm.borderColor({ var: '--photo-accent' }, undefined, 60),
                    )
                  : cm.cn(
                      cm.bgColor('transparent'),
                      cm.textColor({ var: '--photo-text-muted' }),
                      cm.borderColor({ var: '--photo-border' }),
                      cm.when({ on: 'hover' }).textColor({ var: '--photo-text' }),
                      cm
                        .when({ on: 'hover' })
                        .borderColor({ var: '--photo-accent' }, undefined, 40),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                {c.icon}
              </span>
              {t(`presets.category.${c.id}`, {}, { defaultValue: c.defaultLabel })}
            </button>
          )
        })}
      </div>

      {loading ? (
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor({ var: '--photo-border' }),
            cm.bgColor({ var: '--photo-surface' }),
          )}
          data-mol-id="presets-loading"
        >
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--photo-text-muted' }),
            )}
          >
            {t('presets.loading', {}, { defaultValue: 'Loading presets…' })}
          </p>
        </div>
      ) : loadError ? (
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor({ var: '--photo-border' }),
            cm.bgColor({ var: '--photo-surface' }),
          )}
          data-mol-id="presets-error"
        >
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--mol-color-error' }),
            )}
          >
            {t(
              'presets.error',
              { error: loadError },
              { defaultValue: 'Could not load presets: {{error}}' },
            )}
          </p>
        </div>
      ) : visible.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor({ var: '--photo-border' }),
            cm.bgColor({ var: '--photo-surface' }),
          )}
          data-mol-id="presets-empty"
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 48 }),
              cm.textColor({ var: '--photo-text-muted' }),
            )}
            aria-hidden="true"
          >
            palette
          </span>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--photo-text-muted' }),
              cm.sp('mt', 3),
            )}
          >
            {t('presets.empty', {}, { defaultValue: 'No presets in this category yet.' })}
          </p>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.when({ from: 'lg' }).gridColumns(4),
            cm.gap(4),
          )}
          data-mol-id="presets-grid"
        >
          {visible.map((preset) => (
            <PresetTile
              key={preset.id}
              preset={preset}
              active={activePresetId === preset.id}
              onApply={(id) => setActivePresetId(id === activePresetId ? null : id)}
            />
          ))}
        </div>
      )}
    </PhotoEditorLayout>
  )
}

interface PresetStatProps {
  value: string
  labelKey: string
  defaultLabel: string
  accent: string
}

function PresetStat({ value, labelKey, defaultLabel, accent }: PresetStatProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.cornerRadius('xl'),
        cm.bgColor('surface', 5),
        cm.backdropBlur(),
        cm.borderWidth(),
        cm.borderColor('surface', undefined, 10),
        cm.sp('p', 3),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
      )}
    >
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.letterSpacing('tight'),
        )}
        style={{ color: accent }}
      >
        {value}
      </p>
      <p
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontFamily('mono'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('white', 70),
          cm.sp('mt', 1),
        )}
      >
        {t(labelKey, {}, { defaultValue: defaultLabel })}
      </p>
    </div>
  )
}

export default Presets
