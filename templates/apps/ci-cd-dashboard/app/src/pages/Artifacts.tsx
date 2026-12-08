import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Artifact {
  id: string
  name: string
  pipeline_id: string
  pipeline_name: string
  size_bytes: number
  type: 'docker' | 'tarball' | 'binary' | 'sourcemap' | 'sbom' | 'log'
  retention_days: number
  created_at: string
  download_url: string
}

const TYPE_ICON: Record<Artifact['type'], string> = {
  docker: 'inventory_2',
  tarball: 'archive',
  binary: 'memory',
  sourcemap: 'description',
  sbom: 'list',
  log: 'receipt_long',
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)}GB`
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

export function Artifacts() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [artifacts, setArtifacts] = useState<Artifact[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/artifacts')
      .then((res) => {
        if (!cancelled) setArtifacts(unwrapList<Artifact>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('artifacts.loadError', {}, { defaultValue: 'Failed to load artifacts.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.sp('mb', 6))}>
        {t('artifacts.heading', {}, { defaultValue: 'Artifacts' })}
      </h1>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : artifacts.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('artifacts.empty', {}, { defaultValue: 'No artifacts yet.' })}
        </p>
      ) : (
        <ul className={cm.spaceBetween(2, 'vertical')}>
          {artifacts.map((a) => (
            <li
              key={a.id}
              className={cm.cn(
                cm.sp('p', 4),
                cm.flex({ align: 'center', gap: 'md' }),
                // Wrap the size/retention/download cluster to a second row
                // on phone widths instead of crushing the filename.
                cm.flexWrap('wrap'),
                cm.rowGap(1),
                cm.bgColor('surface'),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('2xl'),
                  cm.textColor('primary'),
                  cm.flexShrink(0),
                )}
                aria-hidden="true"
              >
                {TYPE_ICON[a.type]}
              </span>
              <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                <p className={cm.cn(cm.fontWeight('semibold'), cm.fontFamily('mono'))}>{a.name}</p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {a.pipeline_name} · {fmtRelative(a.created_at)}
                </p>
              </div>
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface-container'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {a.type}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {fmtSize(a.size_bytes)}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'artifacts.retention',
                  { days: a.retention_days },
                  { defaultValue: '{{days}}d retention' },
                )}
              </span>
              <a
                href={a.download_url}
                onClick={() =>
                  void track({
                    name: 'artifact.downloaded',
                    properties: { artifact_id: a.id, name: a.name },
                  })
                }
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.borderWidth(),
                  cm.borderColor('outline'),
                  cm.cornerRadius('md'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                )}
              >
                {t('common.download', {}, { defaultValue: 'Download' })}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
