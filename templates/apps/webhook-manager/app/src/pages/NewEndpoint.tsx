import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { getClient as getHttpClient } from '@molecule/app-http'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_COLOR } from '../branding.js'
import { StatusPill } from '../components/StatusPill.js'

const PANEL_BG = 'color-mix(in srgb, var(--mol-color-surface) 60%, transparent)'
const PANEL_BORDER = 'var(--mol-color-border)'
const INPUT_BG = 'var(--mol-color-input-background)'
const FIELD_BORDER = 'var(--mol-color-border)'

const EVENT_OPTIONS = [
  { id: 'order.created', defaultLabel: 'order.created', category: 'orders' },
  { id: 'order.completed', defaultLabel: 'order.completed', category: 'orders' },
  { id: 'order.refunded', defaultLabel: 'order.refunded', category: 'orders' },
  { id: 'payment.succeeded', defaultLabel: 'payment.succeeded', category: 'payments' },
  { id: 'payment.refunded', defaultLabel: 'payment.refunded', category: 'payments' },
  { id: 'subscription.created', defaultLabel: 'subscription.created', category: 'subs' },
  { id: 'subscription.canceled', defaultLabel: 'subscription.canceled', category: 'subs' },
  { id: 'invoice.paid', defaultLabel: 'invoice.paid', category: 'subs' },
  { id: 'user.created', defaultLabel: 'user.created', category: 'identity' },
  { id: 'user.deleted', defaultLabel: 'user.deleted', category: 'identity' },
  { id: 'alert.triggered', defaultLabel: 'alert.triggered', category: 'alerts' },
  { id: 'alert.resolved', defaultLabel: 'alert.resolved', category: 'alerts' },
] as const

export function NewEndpoint() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [url, setUrl] = useState('https://')
  const [description, setDescription] = useState('')
  const [environment, setEnvironment] = useState<'production' | 'staging' | 'development'>(
    'production',
  )
  const [selectedEvents, setSelectedEvents] = useState<Set<string>>(
    new Set(['order.created', 'order.completed']),
  )
  const [retryStrategy, setRetryStrategy] = useState<'exponential' | 'linear' | 'none'>(
    'exponential',
  )
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const toggleEvent = (id: string) => {
    setSelectedEvents((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitted) return
    setSubmitted(true)
    setError(null)
    try {
      const client = getHttpClient()
      const description_full = description ? `${description} · ${environment}` : `${environment}`
      const res = await client.post<{ id: string }>('/webhooks', {
        name: description || url,
        description: description_full,
        url,
        events: Array.from(selectedEvents),
        retry_count: retryStrategy === 'none' ? 0 : retryStrategy === 'linear' ? 5 : 5,
        is_active: true,
      })
      const id = res.data?.id
      track({ name: 'webhook.created', properties: { webhook_id: id ?? null } })
      navigate(id ? `/endpoints/${id}` : '/endpoints')
    } catch (err) {
      setSubmitted(false)
      setError(err instanceof Error ? err.message : 'Failed to create endpoint')
    }
  }

  return (
    <div
      className={cm.cn(cm.sp('p', 6), cm.maxW('4xl'), cm.sp('mx', 'auto'))}
      style={{ color: 'var(--mol-color-text)' }}
    >
      <div
        className={cm.cn(
          cm.sp('mb', 2),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.textSize('xs'),
          cm.fontFamily('mono'),
        )}
        style={{ color: 'var(--mol-color-text-tertiary)' }}
      >
        <Link
          to="/endpoints"
          className={cm.cn(cm.when({ on: 'hover' }).textDecoration('underline'))}
        >
          {t('newEndpoint.crumb', {}, { defaultValue: 'endpoints' })}
        </Link>
        <span aria-hidden="true">/</span>
        <span style={{ color: 'var(--mol-color-text-secondary)' }}>
          {t('newEndpoint.crumbNew', {}, { defaultValue: 'new' })}
        </span>
      </div>

      <div className={cm.cn(cm.sp('mb', 6))}>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 2),
          )}
          style={{ color: BRAND_COLOR }}
        >
          {t('newEndpoint.eyebrow', {}, { defaultValue: 'configure · new endpoint' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
          style={{ color: 'var(--mol-color-text)' }}
        >
          {t('newEndpoint.heading', {}, { defaultValue: 'Wire a new webhook endpoint' })}
        </h1>
        <p
          className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'), cm.maxW('2xl'))}
          style={{ color: 'var(--mol-color-text-secondary)' }}
        >
          {t(
            'newEndpoint.body',
            { app: APP_NAME },
            {
              defaultValue:
                '{{app}} will start signing payloads and tracking deliveries the moment you save. You can rotate the secret and pause delivery at any time.',
            },
          )}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(6))}
      >
        <section
          className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 6))}
          style={{ backgroundColor: PANEL_BG, border: `1px solid ${PANEL_BORDER}` }}
        >
          <h2
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mb', 4),
            )}
            style={{ color: 'var(--mol-color-text)' }}
          >
            {t('newEndpoint.section.target', {}, { defaultValue: 'Target' })}
          </h2>
          <label
            className={cm.cn(
              cm.display('block'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 2),
            )}
            style={{ color: 'var(--mol-color-text-secondary)' }}
            htmlFor="url"
          >
            {t('newEndpoint.urlLabel', {}, { defaultValue: 'Destination URL' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <input
              id="url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://api.example.com/webhooks/orders"
              required
              className={cm.cn(
                cm.w('full'),
                cm.sp('py', 3),
                cm.sp('px', 4),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                cm.transition('colors'),
              )}
              style={{
                backgroundColor: INPUT_BG,
                border: `1px solid ${FIELD_BORDER}`,
                color: 'var(--mol-color-text)',
              }}
            />
          </div>

          <label
            className={cm.cn(
              cm.display('block'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 2),
              cm.sp('mt', 5),
            )}
            style={{ color: 'var(--mol-color-text-secondary)' }}
            htmlFor="description"
          >
            {t('form.description', {}, { defaultValue: 'Description' })}
          </label>
          <input
            id="description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t(
              'newEndpoint.descriptionPlaceholder',
              {},
              { defaultValue: 'e.g. Acme · production order events' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 3),
              cm.sp('px', 4),
              cm.cornerRadius('md'),
              cm.textSize('sm'),
              cm.transition('colors'),
            )}
            style={{
              backgroundColor: INPUT_BG,
              border: `1px solid ${FIELD_BORDER}`,
              color: 'var(--mol-color-text)',
            }}
          />

          <p
            className={cm.cn(
              cm.display('block'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mt', 5),
              cm.sp('mb', 2),
            )}
            style={{ color: 'var(--mol-color-text-secondary)' }}
          >
            {t('newEndpoint.envLabel', {}, { defaultValue: 'Environment' })}
          </p>
          <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
            {(['production', 'staging', 'development'] as const).map((env) => {
              const active = environment === env
              return (
                <button
                  key={env}
                  type="button"
                  onClick={() => setEnvironment(env)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('md'),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.transition('colors'),
                  )}
                  style={{
                    backgroundColor: active
                      ? 'color-mix(in srgb, var(--mol-color-success) 15%, transparent)'
                      : 'transparent',
                    color: active ? 'var(--mol-color-success)' : 'var(--mol-color-text-secondary)',
                    boxShadow: active
                      ? 'inset 0 0 0 1px color-mix(in srgb, var(--mol-color-success) 35%, transparent)'
                      : `inset 0 0 0 1px ${FIELD_BORDER}`,
                  }}
                >
                  {t(`newEndpoint.env.${env}`, {}, { defaultValue: env })}
                </button>
              )
            })}
          </div>
        </section>

        <section
          className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 6))}
          style={{ backgroundColor: PANEL_BG, border: `1px solid ${PANEL_BORDER}` }}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.sp('mb', 4),
              cm.flexWrap('wrap'),
              cm.gap(2),
            )}
          >
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
                style={{ color: 'var(--mol-color-text)' }}
              >
                {t('newEndpoint.section.events', {}, { defaultValue: 'Events to send' })}
              </h2>
              <p
                className={cm.cn(cm.textSize('xs'))}
                style={{ color: 'var(--mol-color-text-tertiary)' }}
              >
                {t(
                  'newEndpoint.eventsHint',
                  {},
                  {
                    defaultValue:
                      'Pick at least one event. You can change this later without affecting the secret.',
                  },
                )}
              </p>
            </div>
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.cornerRadius('default'),
              )}
              style={{
                backgroundColor: 'color-mix(in srgb, var(--mol-color-secondary) 15%, transparent)',
                color: 'var(--mol-color-secondary)',
              }}
            >
              {selectedEvents.size}{' '}
              {t('newEndpoint.eventsSelected', {}, { defaultValue: 'selected' })}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(2),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
            )}
          >
            {EVENT_OPTIONS.map((event) => {
              const checked = selectedEvents.has(event.id)
              return (
                <label
                  key={event.id}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('md'),
                    cm.transition('colors'),
                    cm.cursor('pointer'),
                  )}
                  style={{
                    backgroundColor: checked
                      ? 'color-mix(in srgb, var(--mol-color-success) 10%, transparent)'
                      : 'color-mix(in srgb, var(--mol-color-surface) 60%, transparent)',
                    border: `1px solid ${checked ? 'color-mix(in srgb, var(--mol-color-success) 40%, transparent)' : FIELD_BORDER}`,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleEvent(event.id)}
                    className={cm.cn(cm.w(4), cm.h(4), cm.cornerRadius('default'))}
                    style={{ accentColor: BRAND_COLOR }}
                  />
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.flexFactor(1),
                    )}
                    style={{ color: 'var(--mol-color-text)' }}
                  >
                    {event.id}
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 9 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ color: 'var(--mol-color-text-tertiary)' }}
                  >
                    {event.category}
                  </span>
                </label>
              )
            })}
          </div>
        </section>

        <section
          className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 6))}
          style={{ backgroundColor: PANEL_BG, border: `1px solid ${PANEL_BORDER}` }}
        >
          <h2
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mb', 4),
            )}
            style={{ color: 'var(--mol-color-text)' }}
          >
            {t('newEndpoint.section.delivery', {}, { defaultValue: 'Delivery policy' })}
          </h2>
          <p
            className={cm.cn(
              cm.display('block'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 2),
            )}
            style={{ color: 'var(--mol-color-text-secondary)' }}
          >
            {t('newEndpoint.retryLabel', {}, { defaultValue: 'Retry strategy' })}
          </p>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(3),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(3),
            )}
          >
            {(['exponential', 'linear', 'none'] as const).map((strategy) => {
              const active = retryStrategy === strategy
              return (
                <button
                  key={strategy}
                  type="button"
                  onClick={() => setRetryStrategy(strategy)}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.alignItems('start'),
                    cm.textAlign('left'),
                    cm.sp('p', 4),
                    cm.cornerRadius('md'),
                    cm.transition('colors'),
                  )}
                  style={{
                    backgroundColor: active
                      ? 'color-mix(in srgb, var(--mol-color-success) 10%, transparent)'
                      : 'color-mix(in srgb, var(--mol-color-surface) 60%, transparent)',
                    border: `1px solid ${active ? 'color-mix(in srgb, var(--mol-color-success) 40%, transparent)' : FIELD_BORDER}`,
                  }}
                >
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{
                      color: active
                        ? 'var(--mol-color-success)'
                        : 'var(--mol-color-text-secondary)',
                    }}
                  >
                    {t(`newEndpoint.strategy.${strategy}`, {}, { defaultValue: strategy })}
                  </span>
                  <span
                    className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.fontWeight('bold'))}
                    style={{ color: 'var(--mol-color-text)' }}
                  >
                    {strategy === 'exponential'
                      ? t(
                          'newEndpoint.strategy.exponential.body',
                          {},
                          { defaultValue: '5 retries · 30s → 32m' },
                        )
                      : strategy === 'linear'
                        ? t(
                            'newEndpoint.strategy.linear.body',
                            {},
                            { defaultValue: '5 retries · every 2 min' },
                          )
                        : t(
                            'newEndpoint.strategy.none.body',
                            {},
                            { defaultValue: 'Fire and forget' },
                          )}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.gap(4),
            cm.flexWrap('wrap'),
          )}
        >
          {error ? (
            <p
              className={cm.cn(cm.textSize('xs'), cm.fontFamily('mono'))}
              style={{ color: 'var(--mol-color-error)' }}
              role="alert"
            >
              {error}
            </p>
          ) : submitted ? (
            <StatusPill status="delivered" label="ENDPOINT CREATED" emphasis />
          ) : (
            <p
              className={cm.cn(cm.textSize('xs'))}
              style={{ color: 'var(--mol-color-text-tertiary)' }}
            >
              {t(
                'newEndpoint.disclaimer',
                { app: APP_NAME },
                {
                  defaultValue:
                    '{{app}} will sign every payload with HMAC-SHA256 and reveal the secret once the endpoint is created.',
                },
              )}
            </p>
          )}
          <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
            <Link
              to="/endpoints"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.transition('colors'),
              )}
              style={{
                border: '1px solid var(--mol-color-border)',
                color: 'var(--mol-color-text)',
              }}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </Link>
            <button
              type="submit"
              disabled={submitted}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.shadow('lg'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              style={{
                backgroundColor: BRAND_COLOR,
                color: 'var(--color-on-primary)',
                boxShadow:
                  '0 8px 24px -8px color-mix(in srgb, var(--mol-color-primary) 40%, transparent)',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                rocket_launch
              </span>
              {submitted
                ? t('newEndpoint.creating', {}, { defaultValue: 'Wiring up…' })
                : t('newEndpoint.create', {}, { defaultValue: 'Create endpoint' })}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
