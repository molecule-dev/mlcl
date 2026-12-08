import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PasswordStrengthMeter } from '../components/PasswordStrengthMeter.js'
import { useItemDetail } from '../lib/api.js'
import { itemTypeLabel } from '../lib/itemTypeLabel.js'

function strengthFromPassword(pw: string | null): 1 | 2 | 3 | 4 | null {
  if (!pw) return null
  if (pw.length >= 16) return 4
  if (pw.length >= 12) return 3
  if (pw.length >= 8) return 2
  return 1
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch (_error) {
    // invalid date string — return original as fallback
    return iso
  }
}

export function ItemDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [revealed, setRevealed] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const { item, loading, error: fetchError } = useItemDetail(id, refreshKey)

  const copy = async (key: string, text: string) => {
    if (await copyTextWithFallback(text)) {
      // Domain analytics — which field was copied, never its value.
      void track({ name: 'credential.copied', properties: { item_id: id, field: key } })
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 1500)
    }
  }

  const trashItem = async () => {
    if (!id) return
    if (!confirm(t('itemDetail.confirmTrash', {}, { defaultValue: 'Move this item to trash?' })))
      return
    setDeleting(true)
    setError(null)
    try {
      await http.post(`/api/items/${id}/trash`)
      void track({ name: 'credential.trashed', properties: { item_id: id } })
      navigate('/vault', { replace: true })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to trash item'
      setError(message)
      setDeleting(false)
    }
  }

  const togglePinned = async () => {
    if (!item) return
    try {
      await http.post(`/api/items/${item.id}/favorite`)
      void track({
        name: 'credential.favorite_toggled',
        properties: { item_id: item.id, favorite: !item.favorite },
      })
      setRefreshKey((k) => k + 1)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update item'
      setError(message)
    }
  }

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.when({ from: 'md' }).sp('p', 8),
          cm.maxW('4xl'),
          cm.sp('mx', 'auto'),
        )}
      >
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          data-testid="item-detail-loading"
        >
          {t('itemDetail.loading', {}, { defaultValue: 'Loading item…' })}
        </p>
      </div>
    )
  }

  if (fetchError || !item) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.when({ from: 'md' }).sp('p', 8),
          cm.maxW('4xl'),
          cm.sp('mx', 'auto'),
          cm.flex({ direction: 'col', gap: 'sm' }),
        )}
      >
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
          data-testid="item-detail-error"
        >
          {fetchError ?? t('itemDetail.notFound', {}, { defaultValue: 'Item not found.' })}
        </p>
        <Link
          to="/vault"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('itemDetail.backToVault', {}, { defaultValue: 'Back to vault' })}
        </Link>
      </div>
    )
  }

  const password = item.password ?? ''
  const strength = strengthFromPassword(item.password)
  const category = itemTypeLabel(t, item.type)

  const fieldRow = (label: string, value: string, keyName: string, mono = false) => (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('p', 4),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-low', 60),
        cm.borderWidth(),
        cm.borderColor('primary-light', undefined, 20),
        'group',
      )}
      data-testid={`item-detail-field-${keyName}`}
    >
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {label}
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            mono
              ? cm.cn(
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing({ em: 0.05 }),
                )
              : cm.textColor('on-surface'),
            cm.textTruncate,
          )}
        >
          {value || '—'}
        </span>
      </div>
      {value && (
        <button
          type="button"
          onClick={() => copy(keyName, value)}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 3),
            cm.fontWeight('semibold'),
            cm.textSize('xs'),
            cm.cornerRadius('md'),
            cm.sp('py', 1.5),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 40),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).bgColor('primary-light'),
            cm.transition('colors'),
          )}
          data-testid={`item-detail-copy-${keyName}`}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
            {copiedKey === keyName ? 'check' : 'content_copy'}
          </span>
          {copiedKey === keyName
            ? t('common.copied', {}, { defaultValue: 'Copied' })
            : t('common.copy', {}, { defaultValue: 'Copy' })}
        </button>
      )}
    </div>
  )

  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.when({ from: 'md' }).sp('p', 8),
        cm.flex({ direction: 'col', gap: 'lg' }),
        cm.maxW('4xl'),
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
          to="/vault"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('itemDetail.breadcrumb.vault', {}, { defaultValue: 'Vault' })}
        </Link>
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
          chevron_right
        </span>
        <span
          className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('medium'))}
          data-testid="item-detail-name"
        >
          {item.name}
        </span>
      </nav>

      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('primary-light', undefined, 30),
          cm.shadow('sm'),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.fontWeight('bold'),
              cm.w(14),
              cm.h(14),
              cm.cornerRadius('xl'),
              cm.bgColor('primary-light'),
              cm.textColor('primary-dark'),
              cm.textSize('xl'),
            )}
            aria-hidden="true"
          >
            {item.name.slice(0, 2).toUpperCase()}
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <h1
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {item.name}
            </h1>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 2),
                cm.fontWeight('medium'),
                cm.textSize('xs'),
                cm.alignSelf('start'),
                cm.cornerRadius('md'),
                cm.sp('py', 0.5),
                cm.bgColor('primary-light'),
                cm.textColor('primary-dark'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(1.5),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                )}
                aria-hidden="true"
              />
              {category}
            </span>
          </div>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <button
            onClick={togglePinned}
            type="button"
            data-testid="item-detail-favorite"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.sp('py', 2),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('primary-light', undefined, 40),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              {item.favorite ? 'star' : 'star_border'}
            </span>
            {item.favorite
              ? t('itemDetail.unfavorite', {}, { defaultValue: 'Unfavorite' })
              : t('itemDetail.favorite', {}, { defaultValue: 'Favorite' })}
          </button>
          <button
            onClick={trashItem}
            disabled={deleting || !id}
            type="button"
            data-testid="item-detail-trash"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.sp('py', 2),
              cm.bgColor('error-light'),
              cm.borderWidth(),
              cm.borderColor('red-200', undefined, 40),
              cm.textColor('error'),
              cm.when({ on: 'hover' }).bgColor('error-light'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              delete
            </span>
            {deleting
              ? t('itemDetail.deleting', {}, { defaultValue: 'Trashing…' })
              : t('itemDetail.delete', {}, { defaultValue: 'Move to trash' })}
          </button>
        </div>
      </header>

      {error && (
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}
          data-testid="item-detail-action-error"
        >
          {error}
        </p>
      )}

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.flex({ direction: 'col', gap: 'sm' }),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('primary-light', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <h2
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textSize('xs'),
            cm.sp('mb', 1),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('itemDetail.credentialsHeading', {}, { defaultValue: 'Credentials' })}
        </h2>
        {fieldRow(
          t('auth.username', {}, { defaultValue: 'Username' }),
          item.username ?? '',
          'username',
          true,
        )}

        {item.password !== null && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low', 60),
              cm.borderWidth(),
              cm.borderColor('primary-light', undefined, 20),
            )}
            data-testid="item-detail-password-row"
          >
            <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
              <span
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.login.password', {}, { defaultValue: 'Password' })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing({ em: 0.08 }),
                  cm.textTruncate,
                )}
                data-testid="item-detail-password-value"
              >
                {revealed ? password : '••••••••••••••••••••'}
              </span>
            </div>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
              <button
                type="button"
                onClick={() => {
                  setRevealed((v) => !v)
                  if (!revealed) {
                    // Reveal is a sensitive action worth a funnel step — id only.
                    void track({ name: 'credential.revealed', properties: { item_id: id } })
                  }
                }}
                data-testid="item-detail-password-toggle"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('md'),
                  cm.sp('py', 1.5),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('primary-light', undefined, 40),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-light'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  {revealed ? 'visibility_off' : 'visibility'}
                </span>
                {revealed
                  ? t('itemDetail.hide', {}, { defaultValue: 'Hide' })
                  : t('itemDetail.reveal', {}, { defaultValue: 'Reveal' })}
              </button>
              <button
                type="button"
                onClick={() => copy('password', password)}
                data-testid="item-detail-password-copy"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('md'),
                  cm.sp('py', 1.5),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('primary-light', undefined, 40),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-light'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  {copiedKey === 'password' ? 'check' : 'content_copy'}
                </span>
                {copiedKey === 'password'
                  ? t('common.copied', {}, { defaultValue: 'Copied' })
                  : t('common.copy', {}, { defaultValue: 'Copy' })}
              </button>
            </div>
          </div>
        )}

        {strength !== null && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('primary-light', 40),
            )}
          >
            <PasswordStrengthMeter segments={strength} width="md" />
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'itemDetail.strengthHint',
                { length: password.length },
                { defaultValue: '{{length}} characters' },
              )}
            </span>
          </div>
        )}

        {fieldRow(t('itemDetail.uri', {}, { defaultValue: 'URI' }), item.url ?? '', 'uri')}
      </section>

      {item.notes && (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 30),
            cm.shadow('sm'),
          )}
        >
          <h2
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.notes', {}, { defaultValue: 'Notes' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface'),
              cm.lineHeight('relaxed'),
              cm.whiteSpace('pre-line'),
            )}
            data-testid="item-detail-notes"
          >
            {item.notes}
          </p>
        </section>
      )}

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'lg' }),
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
            schedule
          </span>
          {t(
            'itemDetail.created',
            { date: formatDate(item.created_at) },
            { defaultValue: 'Created {{date}}' },
          )}
        </span>
        <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
            update
          </span>
          {t(
            'itemDetail.modified',
            { date: formatDate(item.updated_at) },
            { defaultValue: 'Updated {{date}}' },
          )}
        </span>
      </footer>
    </div>
  )
}

export default ItemDetail
