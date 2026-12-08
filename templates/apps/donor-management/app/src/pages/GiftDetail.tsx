import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatMoney } from '../lib/format.js'
import { unwrapSingle } from '../lib/unwrap.js'
import type { Gift } from '../types.js'

export function GiftDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [gift, setGift] = useState<Gift | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/gifts/${id}`)
      .then((res) => {
        if (!cancelled) setGift(unwrapSingle<Gift>(res))
      })
      .catch(() => {
        if (!cancelled) setError(t('gifts.notFound', {}, { defaultValue: 'Gift not found.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  if (loading) {
    return (
      <p className={cm.cn(cm.sp('p', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('common.loading', {}, { defaultValue: 'Loading…' })}
      </p>
    )
  }
  if (error || !gift) {
    return (
      <div className={cm.cn(cm.sp('p', 16), cm.textCenter)}>
        <p className={cm.textColor('error')}>{error}</p>
        <Link
          to="/gifts"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('gifts.backToList', {}, { defaultValue: 'Back to gifts' })}
        </Link>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('3xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <nav className={cm.sp('mb', 4)}>
        <Link
          to="/gifts"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('gifts.backToList', {}, { defaultValue: 'Back to gifts' })}
        </Link>
      </nav>

      <div className={cm.cn(cm.card(), cm.sp('p', 6), cm.spaceBetween(4, 'vertical'))}>
        <div className={cm.flex({ align: 'start', justify: 'between' })}>
          <div>
            <p className={cm.cn(cm.textSize('4xl'), cm.fontWeight('bold'))}>
              {formatMoney(gift.amount_cents)}{' '}
              <span className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
                {t('gifts.detail.usd', {}, { defaultValue: 'USD' })}
              </span>
            </p>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {gift.gift_date} ·{' '}
              {t(`gift.method.${gift.method}`, {}, { defaultValue: gift.method })} ·{' '}
              {t(`gift.fund.${gift.fund}`, {}, { defaultValue: gift.fund })}
            </p>
          </div>
          {gift.receipt_id ? (
            <Link
              to={`/receipts/${gift.receipt_id}`}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor('success-container'),
                cm.textColor('on-success-container'),
              )}
            >
              {t('gift.receipted', {}, { defaultValue: 'Receipted' })}
            </Link>
          ) : (
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('gift.notReceipted', {}, { defaultValue: 'Not receipted' })}
            </span>
          )}
        </div>

        <dl className={cm.stack(2)}>
          <Row label={t('gifts.detail.donor', {}, { defaultValue: 'Donor' })}>
            <Link
              to={`/donors/${gift.donor_id}`}
              className={cm.cn(
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.display('inline-block'),
                cm.sp('py', 1),
              )}
            >
              {gift.donor_name}
            </Link>
          </Row>
          <Row label={t('gifts.detail.note', {}, { defaultValue: 'Note' })}>{gift.note || '—'}</Row>
        </dl>
      </div>

      <section className={cm.cn(cm.card(), cm.sp('p', 6), cm.stack(3))}>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
          {t('gifts.detail.allocationHeading', {}, { defaultValue: 'Financial & Fund Allocation' })}
        </h2>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t(
            'gifts.detail.allocationSubtitle',
            {},
            {
              defaultValue:
                'How the contribution is booked — gross amount, designation, and campaign attribution.',
            },
          )}
        </p>
        <dl className={cm.stack(2)}>
          <Row label={t('gifts.detail.gross', {}, { defaultValue: 'Gross amount' })}>
            {formatMoney(gift.amount_cents)}
          </Row>
          <Row label={t('gifts.detail.fundDesignation', {}, { defaultValue: 'Fund designation' })}>
            {t(`gift.fund.${gift.fund}`, {}, { defaultValue: gift.fund })}
          </Row>
          <Row label={t('gifts.detail.campaign', {}, { defaultValue: 'Campaign' })}>
            {gift.campaign_name ?? '—'}
          </Row>
          <Row label={t('gifts.detail.method', {}, { defaultValue: 'Payment channel' })}>
            {t(`gift.method.${gift.method}`, {}, { defaultValue: gift.method })}
          </Row>
        </dl>
      </section>

      <section className={cm.cn(cm.card(), cm.sp('p', 6), cm.stack(3))}>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
          {t('gifts.detail.auditHeading', {}, { defaultValue: 'Cryptographic IRS Audit Trail' })}
        </h2>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t(
            'gifts.detail.auditSubtitle',
            {},
            {
              defaultValue:
                'Append-only record trail: entries are timestamped and never silently rewritten — receipts cite them verbatim.',
            },
          )}
        </p>
        <ol className={cm.stack(2)}>
          <li className={cm.cn(cm.flex({ align: 'start', gap: 2 }), cm.textSize('sm'))}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('base'))}
              aria-hidden="true"
            >
              edit_note
            </span>
            <span>
              {t(
                'gifts.detail.auditRecorded',
                { date: gift.created_at.slice(0, 10) },
                {
                  defaultValue:
                    'Gift recorded on {{date}} and locked into the contribution ledger.',
                },
              )}
            </span>
          </li>
          <li className={cm.cn(cm.flex({ align: 'start', gap: 2 }), cm.textSize('sm'))}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('base'))}
              aria-hidden="true"
            >
              {gift.receipted ? 'verified' : 'schedule'}
            </span>
            <span>
              {gift.receipted
                ? t(
                    'gifts.detail.auditReceipted',
                    {},
                    {
                      defaultValue:
                        'Included in an issued year-end receipt — the acknowledgment is stored verbatim.',
                    },
                  )
                : t(
                    'gifts.detail.auditPending',
                    {},
                    {
                      defaultValue:
                        'Awaiting substantiation — the next year-end batch will issue this gift’s acknowledgment.',
                    },
                  )}
            </span>
          </li>
          <li className={cm.cn(cm.flex({ align: 'start', gap: 2 }), cm.textSize('sm'))}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('base'))}
              aria-hidden="true"
            >
              policy
            </span>
            <span>
              {t(
                'gifts.detail.auditDisclosure',
                {},
                {
                  defaultValue:
                    'Receipt language carries the § 170(f)(8) goods-or-services disclosure on every issuance.',
                },
              )}
            </span>
          </li>
        </ol>
      </section>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  const cm = getClassMap()
  return (
    <div className={cm.flex({ align: 'start', gap: 'md' })}>
      <dt
        className={cm.cn(
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
          cm.w(32),
          cm.flexShrink(0),
        )}
      >
        {label}
      </dt>
      <dd className={cm.textSize('sm')}>{children}</dd>
    </div>
  )
}
