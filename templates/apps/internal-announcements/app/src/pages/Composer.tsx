/**
 * Composer — /compose new announcement editor.
 *
 * Submits a real announcement to POST /api/announcements with
 * `publish_now=true` so the row appears in the live feed immediately,
 * with the correct (priority, is_pinned) tuple translated from the
 * priority bucket selector.
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type AnnouncementPriority, PRIORITY_BORDER_COLOR } from '../components/PriorityPill.js'
import {
  type ApiAnnouncement,
  type ApiCategory,
  categoryColor,
  fromCardPriority,
} from '../lib/announcements.js'

const PRIORITY_OPTIONS: Array<{
  id: AnnouncementPriority
  icon: string
  labelKey: string
  defaultLabel: string
  descKey: string
  defaultDesc: string
}> = [
  {
    id: 'urgent',
    icon: 'priority_high',
    labelKey: 'composer.priorityUrgent',
    defaultLabel: 'Urgent',
    descKey: 'composer.priorityUrgentDesc',
    defaultDesc: 'Read immediately. Pinged on every channel.',
  },
  {
    id: 'pinned',
    icon: 'push_pin',
    labelKey: 'composer.priorityPinned',
    defaultLabel: 'Pinned',
    descKey: 'composer.priorityPinnedDesc',
    defaultDesc: 'Stay at the top of the feed for a week.',
  },
  {
    id: 'normal',
    icon: 'campaign',
    labelKey: 'composer.priorityNormal',
    defaultLabel: 'Normal',
    descKey: 'composer.priorityNormalDesc',
    defaultDesc: 'Default. Acknowledgment requested.',
  },
  {
    id: 'fyi',
    icon: 'info',
    labelKey: 'composer.priorityFyi',
    defaultLabel: 'FYI',
    descKey: 'composer.priorityFyiDesc',
    defaultDesc: 'No ack needed. Just sharing.',
  },
]

export function Composer() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()

  const [categories, setCategories] = useState<ApiCategory[]>([])
  const [categoriesReady, setCategoriesReady] = useState(false)

  const [priority, setPriority] = useState<AnnouncementPriority>('normal')
  const [categoryId, setCategoryId] = useState<string>('')
  const [requiresAck, setRequiresAck] = useState(true)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    setCategoriesReady(false)

    let cancelled = false
    http
      .get<ApiCategory[]>('/categories')
      .then((r) => {
        if (cancelled) return
        setCategories(r.data)
        setCategoriesReady(true)
        if (r.data.length > 0 && !categoryId) {
          const company = r.data.find((c) => c.name === 'company')
          setCategoryId(company?.id ?? r.data[0].id)
        }
      })
      .catch((_error) => {
        // surfaces in select empty state; no action needed here
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http]) // categoryId intentionally omitted — runs once on mount to seed the initial category

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId],
  )

  const accent = PRIORITY_BORDER_COLOR[priority]
  const isReady = useMemo(
    () => title.trim().length >= 8 && body.trim().length >= 20 && categoryId !== '',
    [title, body, categoryId],
  )

  const handlePublish = async () => {
    if (!isReady || submitting) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const { priority: backendPriority, is_pinned } = fromCardPriority(priority)
      const r = await http.post<ApiAnnouncement>('/announcements', {
        title: title.trim(),
        body: body.trim(),
        category_id: categoryId,
        priority: backendPriority,
        is_pinned,
        requires_acknowledgment: requiresAck,
        publish_now: true,
      })
      const created = r.data
      if (created?.id) {
        // Domain event: the compose→publish funnel's success point.
        track({
          name: 'announcement.created',
          properties: {
            announcement_id: created.id,
            priority,
            category_id: categoryId,
            requires_acknowledgment: requiresAck,
          },
        })
        navigate(`/announcement/${created.id}`)
      } else {
        navigate('/feed')
      }
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : String(e))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('composer.eyebrow', {}, { defaultValue: 'New announcement' })}
        </span>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('composer.title', {}, { defaultValue: 'Say it once. Make it count.' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.maxW('xl'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'composer.subtitle',
            {},
            {
              defaultValue:
                'Choose a priority and a channel, write the body, and decide whether you need an explicit acknowledgment.',
            },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.sp('p', 6),
          cm.accentCard({ tone: 'custom' }),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface'),
          cm.shadow('sm'),
        )}
        style={{ ['--mol-accent' as string]: accent }}
      >
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <label
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.priority', {}, { defaultValue: 'Priority' })}
          </label>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(2),
              cm.gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {PRIORITY_OPTIONS.map((opt) => {
              const isActive = opt.id === priority
              const optAccent = PRIORITY_BORDER_COLOR[opt.id]
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`composer-priority-${opt.id}`}
                  onClick={() => setPriority(opt.id)}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'xs' }),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.textAlign('left'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    !isActive &&
                      cm.cn(
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.bgColor('transparent'),
                      ),
                  )}
                  style={
                    isActive
                      ? { borderColor: optAccent, backgroundColor: `${optAccent}14` }
                      : undefined
                  }
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.fontWeight('bold'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      style={{ color: optAccent }}
                      aria-hidden="true"
                    >
                      {opt.icon}
                    </span>
                    <span
                      className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}
                      style={isActive ? { color: optAccent } : undefined}
                    >
                      {t(opt.labelKey, {}, { defaultValue: opt.defaultLabel })}
                    </span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('snug'),
                    )}
                  >
                    {t(opt.descKey, {}, { defaultValue: opt.defaultDesc })}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <label
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('composer.channelLabel', {}, { defaultValue: 'Channel' })}
          </label>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
            {categories.map((c) => {
              const isActive = c.id === categoryId
              const color = categoryColor(c)
              return (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`composer-channel-${c.name}`}
                  onClick={() => setCategoryId(c.id)}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.transition('colors'),
                    !isActive &&
                      cm.cn(
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.textColor('on-surface-variant'),
                      ),
                  )}
                  style={
                    isActive
                      ? { borderColor: color, backgroundColor: `${color}1f`, color }
                      : undefined
                  }
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} style={{ color }}>
                    {c.icon ?? 'tag'}
                  </span>
                  {c.name}
                </button>
              )
            })}
            {categoriesReady && categories.length === 0 && (
              <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('composer.noChannels', {}, { defaultValue: 'Loading channels…' })}
              </span>
            )}
          </div>
          {selectedCategory && (
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'composer.channelDescription',
                { name: selectedCategory.name },
                { defaultValue: 'Posting to #{{name}}.' },
              )}
            </p>
          )}
        </div>

        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <input
            type="text"
            data-testid="composer-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t(
              'composer.titlePlaceholder',
              {},
              { defaultValue: 'Headline — what is the one-line takeaway?' },
            )}
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.w('full'),
              cm.textSize('xl'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.when({ on: 'focus' }).borderColor('primary'),
            )}
            maxLength={200}
          />
          <textarea
            data-testid="composer-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t(
              'composer.bodyPlaceholder',
              {},
              {
                defaultValue:
                  'Body — what changed, what does the team need to do, and by when? Markdown supported.',
              },
            )}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('base'),
              cm.w('full'),
              cm.minH({ px: 180 }),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.lineHeight('relaxed'),
            )}
          />
        </div>

        <label
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('p', 3),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-low', 40),
            cm.cursor('pointer'),
          )}
        >
          <input
            type="checkbox"
            data-testid="composer-require-ack"
            checked={requiresAck}
            onChange={(e) => setRequiresAck(e.target.checked)}
            className={cm.cn(cm.w(4), cm.h(4))}
            style={{ accentColor: 'var(--color-acknowledged, var(--color-acknowledged))' }}
          />
          <span className={cm.cn(cm.flex({ direction: 'col' }))}>
            <span
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.textColor('on-surface'),
              )}
            >
              {t('composer.requireAck', {}, { defaultValue: 'Require explicit acknowledgment' })}
            </span>
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'composer.requireAckDesc',
                {},
                {
                  defaultValue:
                    'Recipients must press Acknowledge. Unacked teammates are gently nudged after 24h.',
                },
              )}
            </span>
          </span>
        </label>

        {submitError && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('p', 3),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.bgColor('error-container', 40),
              cm.textColor('on-error-container'),
              cm.textSize('sm'),
            )}
          >
            {submitError}
          </div>
        )}

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
            cm.flexWrap('wrap'),
          )}
        >
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {isReady
              ? t('composer.readyHint', {}, { defaultValue: 'Ready to publish.' })
              : t(
                  'composer.notReadyHint',
                  {},
                  {
                    defaultValue:
                      'Title needs at least 8 characters and body at least 20 before you can publish.',
                  },
                )}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.flexWrap('wrap'),
              cm.justifyContent('end'),
              cm.w('full'),
            )}
          >
            <button
              type="button"
              data-testid="composer-cancel"
              onClick={() => navigate('/feed')}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low', 60),
                cm.transition('colors'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="button"
              data-testid="composer-publish"
              disabled={!isReady || submitting}
              onClick={handlePublish}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'disabled' }).opacity(40),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
                cm.when({ on: 'hover' }).bgColor('primary-active'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>send</span>
              {submitting
                ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                : t('composer.submit', {}, { defaultValue: 'Publish to channel' })}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

export default Composer
