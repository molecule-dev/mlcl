import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

interface SelfPayload {
  id: string
  email: string | null
  name: string | null
  username: string | null
  createdAt?: string
}

export function Account() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [self, setSelf] = useState<SelfPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await http.get('/api/users/me')
        if (cancelled) return
        setSelf(unwrapSingle<SelfPayload>(res))
      } catch (_e) {
        if (!cancelled) {
          setError(t('account.loadError', {}, { defaultValue: 'Failed to load your account.' }))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http, t])

  const rows: Array<{ label: string; value: string | null; icon: string; mono?: boolean }> = self
    ? [
        {
          label: t('account.email', {}, { defaultValue: 'Email' }),
          value: self.email,
          icon: 'mail',
          mono: true,
        },
        {
          label: t('account.name', {}, { defaultValue: 'Name' }),
          value: self.name ?? self.username,
          icon: 'person',
        },
        {
          label: t('account.username', {}, { defaultValue: 'Username' }),
          value: self.username,
          icon: 'badge',
          mono: true,
        },
      ]
    : []

  const displayName = self?.name ?? self?.username ?? '—'
  const initials = /^[\p{L}]/u.test(displayName)
    ? displayName
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]!.toUpperCase())
        .join('')
    : 'S'

  return (
    <div className={cm.cn(cm.maxW('3xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      {/* Header strip — eyebrow ledger trail, serif headline */}
      <div
        className={cm.cn(
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.sp('pb', 6),
        )}
      >
        <p
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>{t('account.eyebrow', {}, { defaultValue: 'Switchboard autonomous ledger' })}</span>
          <span
            className={cm.cn(
              'sb-icon',
              cm.display('flex'),
              cm.h(3),
              cm.w(3),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </span>
          <span className={cm.textColor('secondary')}>
            {t('account.eyebrowSegment', {}, { defaultValue: 'Operator account' })}
          </span>
        </p>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mt', 2))}>
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(12),
              cm.w(12),
              cm.flexShrink(0),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              'sb-serif',
              cm.textSize('lg'),
            )}
          >
            {self === null ? '—' : initials}
          </span>
          <div>
            <h1
              className={cm.cn(
                'sb-serif',
                cm.textSize('3xl'),
                cm.fontWeight('normal'),
                cm.letterSpacing('tight'),
                cm.textColor('primary'),
              )}
              data-mol-id="account-heading"
            >
              {t('account.heading', {}, { defaultValue: 'Your account' })}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 0.5),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'account.subheading',
                {},
                {
                  defaultValue:
                    'Front desk sign-in details and devices. Manage passwords and sessions from the menu.',
                },
              )}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <p
          data-mol-id="account-loading"
          className={cm.cn(cm.sp('mt', 6), cm.textColor('on-surface-variant'))}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : error ? (
        <p
          data-mol-id="account-error"
          className={cm.cn(
            cm.sp('mt', 6),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('lg'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error}
        </p>
      ) : (
        <section
          className={cm.cn(
            cm.sp('mt', 6),
            cm.sp('p', 5),
            'sb-card-shadow',
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 50),
            cm.bgColor('surface-container-lowest'),
          )}
          aria-label={t('account.profileLabel', {}, { defaultValue: 'Operator profile' })}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
              cm.sp('mb', 4),
              cm.sp('pb', 3),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <h2
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                'sb-serif',
                cm.textSize('lg'),
                cm.fontWeight('medium'),
                cm.textColor('primary'),
              )}
            >
              <span
                className={cm.cn(
                  'sb-icon',
                  cm.display('flex'),
                  cm.h(5),
                  cm.w(5),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('secondary'),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">account_circle</span>
              </span>
              {t('account.profile', {}, { defaultValue: 'Operator profile' })}
            </h2>
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('tertiary-fixed'),
                cm.bgColor('tertiary-fixed', 40),
                cm.textColor('on-tertiary-fixed-variant'),
              )}
            >
              {t('account.role', {}, { defaultValue: 'Front desk' })}
            </span>
          </div>
          <dl className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {rows.map((row) => (
              <div
                key={row.label}
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.gap(4),
                )}
              >
                <dt
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    className={cm.cn(
                      'sb-icon',
                      cm.display('flex'),
                      cm.h(4),
                      cm.w(4),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('secondary'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">{row.icon}</span>
                  </span>
                  {row.label}
                </dt>
                <dd
                  data-mol-id={'account-field-' + row.label.toLowerCase()}
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textAlign('right'),
                    cm.textColor('primary'),
                    row.mono && cm.fontFamily('mono'),
                  )}
                >
                  {row.value ?? '—'}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  )
}
