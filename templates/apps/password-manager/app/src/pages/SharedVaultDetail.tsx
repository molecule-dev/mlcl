import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface VaultDetail {
  id: string
  owner_id: string
  name: string
  description: string | null
  created_at: string
  updated_at: string
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in res) {
    return (res as { data: T }).data
  }
  return res as T
}

export function SharedVaultDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [vault, setVault] = useState<VaultDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    http
      .get<unknown>(`/api/vaults/${id}`)
      .then((res) => {
        if (cancelled) return
        const data = unwrap<VaultDetail>(res)
        setVault(data)
        setError(null)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load vault')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id])

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.when({ from: 'md' }).sp('p', 8),
          cm.maxW('5xl'),
          cm.sp('mx', 'auto'),
        )}
      >
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          data-testid="shared-detail-loading"
        >
          {t('sharedDetail.loading', {}, { defaultValue: 'Loading vault…' })}
        </p>
      </div>
    )
  }

  if (error || !vault) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.when({ from: 'md' }).sp('p', 8),
          cm.maxW('5xl'),
          cm.sp('mx', 'auto'),
          cm.flex({ direction: 'col', gap: 'sm' }),
        )}
      >
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
          data-testid="shared-detail-error"
        >
          {error ?? t('sharedDetail.notFound', {}, { defaultValue: 'Vault not found.' })}
        </p>
        <Link
          to="/shared"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('sharedDetail.backToShared', {}, { defaultValue: 'Back to shared vaults' })}
        </Link>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.when({ from: 'md' }).sp('p', 8),
        cm.flex({ direction: 'col', gap: 'xl' }),
        cm.maxW('5xl'),
        cm.sp('mx', 'auto'),
      )}
    >
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/shared"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('sharedDetail.breadcrumb.shared', {}, { defaultValue: 'Shared vaults' })}
        </Link>
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
          chevron_right
        </span>
        <span
          className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('medium'))}
          data-testid="shared-detail-name"
        >
          {vault.name}
        </span>
      </nav>

      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('p', 6),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary', 95),
          cm.gradientTo('indigo-900'),
          cm.textColor('white'),
          cm.cornerRadius('2xl'),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'xs' }),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('emerald-300'),
            )}
          >
            {t('sharedDetail.eyebrow', {}, { defaultValue: 'Shared vault' })}
          </span>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {vault.name}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 80), cm.maxW('xl'))}>
            {vault.description ||
              t('sharedDetail.noDescription', {}, { defaultValue: 'No description set.' })}
          </p>
          <span
            className={cm.cn(cm.textSize('xs'), cm.textColor('white', 60), cm.fontFamily('mono'))}
          >
            vault://{vault.id}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('emerald-300', 20),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
      </header>

      <section
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
        )}
      >
        <article
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col', gap: 'md' }),
            cm.when({ from: 'lg' }).columnSpan(12),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 30),
            cm.shadow('sm'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('sharedDetail.detailsHeading', {}, { defaultValue: 'Vault details' })}
          </h2>
          <dl
            className={cm.cn(
              cm.grid({ gap: 'sm' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            <div>
              <dt
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('sharedDetail.created', {}, { defaultValue: 'Created' })}
              </dt>
              <dd
                className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}
                data-testid="shared-detail-created"
              >
                {new Date(vault.created_at).toLocaleString()}
              </dd>
            </div>
            <div>
              <dt
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('sharedDetail.updated', {}, { defaultValue: 'Last updated' })}
              </dt>
              <dd
                className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}
                data-testid="shared-detail-updated"
              >
                {new Date(vault.updated_at).toLocaleString()}
              </dd>
            </div>
          </dl>
        </article>
      </section>
    </div>
  )
}

export default SharedVaultDetail
