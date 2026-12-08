import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CampaignProgressBar } from '../components/CampaignProgressBar.js'
import { KpiStatCard } from '../components/KpiStatCard.js'
import { api, type ApiCampaignDetail, type ApiCampaignUpdate, type ApiPledge } from '../lib/api.js'

const TABS = ['analytics', 'updates', 'backers'] as const
type TabKey = (typeof TABS)[number]

export function CampaignManage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [campaign, setCampaign] = useState<ApiCampaignDetail | null>(null)
  const [updates, setUpdates] = useState<ApiCampaignUpdate[]>([])
  const [pledges, setPledges] = useState<ApiPledge[]>([])
  const [tab, setTab] = useState<TabKey>('analytics')
  const [updateTitle, setUpdateTitle] = useState('')
  const [updateBody, setUpdateBody] = useState('')
  const [backersOnly, setBackersOnly] = useState(false)
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!id) return
    let alive = true
    setLoading(true)
    setError(null)
    void (async () => {
      try {
        const [c, u, p] = await Promise.all([
          api.getCampaign(http, id),
          api.listUpdates(http, id),
          api.campaignPledges(http, id).catch(() => [] as ApiPledge[]),
        ])
        if (alive) {
          setCampaign(c)
          setUpdates(u)
          setPledges(p)
        }
      } catch (err) {
        if (alive)
          setError(
            err instanceof Error
              ? err.message
              : t('campaignManage.loadError', {}, { defaultValue: 'Failed to load campaign' }),
          )
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [id, http, t, refreshKey])

  const fmt = (c: number) => `$${Math.round(c / 100).toLocaleString()}`
  const tabLabel: Record<TabKey, string> = {
    analytics: t('nav.analytics', {}, { defaultValue: 'Analytics' }),
    updates: t('campaignManage.tab.updates', {}, { defaultValue: 'Updates' }),
    backers: t('campaignManage.tab.backers', {}, { defaultValue: 'Backers' }),
  }

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('py', 16), cm.textCenter)} data-mol-id="manage-loading">
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }
  if (error || !campaign) {
    return (
      <div
        className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}
        data-mol-id="manage-error"
      >
        {error ?? t('campaignManage.notFound', {}, { defaultValue: 'Campaign not found' })}
      </div>
    )
  }

  const handlePostUpdate = async () => {
    if (!updateTitle.trim() || !updateBody.trim()) {
      setPostError(
        t('campaignManage.updates.error', {}, { defaultValue: 'Both title and body are required' }),
      )
      return
    }
    setPosting(true)
    setPostError(null)
    try {
      const posted = await api.postUpdate(http, {
        campaign_id: campaign.id,
        title: updateTitle.trim(),
        body: updateBody.trim(),
        backers_only: backersOnly,
      })
      void track({
        name: 'update.posted',
        properties: { update_id: posted.id, campaign_id: campaign.id, backers_only: backersOnly },
      })
      setUpdateTitle('')
      setUpdateBody('')
      setBackersOnly(false)
      setRefreshKey((n) => n + 1)
    } catch (err) {
      setPostError(
        err instanceof Error
          ? err.message
          : t('campaignManage.updates.postError', {}, { defaultValue: 'Failed to publish update' }),
      )
    } finally {
      setPosting(false)
    }
  }

  const totalPledges = pledges.filter((p) => p.status === 'active').length
  const avgPledge =
    totalPledges > 0
      ? Math.round(
          pledges.filter((p) => p.status === 'active').reduce((s, p) => s + p.amount_cents, 0) /
            totalPledges,
        )
      : 0

  const statusLabel =
    campaign.status === 'funded'
      ? t('campaignManage.statusFunded', {}, { defaultValue: 'Funded' })
      : campaign.status === 'active'
        ? t('status.live', {}, { defaultValue: 'Live' })
        : campaign.status === 'draft'
          ? t('campaignManage.statusDraft', {}, { defaultValue: 'Draft' })
          : t('campaignManage.statusEnded', {}, { defaultValue: 'Ended' })
  const statusTint =
    campaign.status === 'funded'
      ? cm.cn(cm.bgColor('success', 10), cm.textColor('success'))
      : campaign.status === 'active'
        ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
        : campaign.status === 'draft'
          ? cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant'))
          : cm.cn(cm.bgColor('warning', 10), cm.textColor('warning'))

  return (
    <div
      className={cm.cn(
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.w('full'),
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.stack(8),
      )}
      data-mol-id="page-campaign-manage"
    >
      <header className={cm.stack(3)}>
        <Link
          to={`/campaign/${campaign.id}`}
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('campaignManage.back', {}, { defaultValue: 'Back to public campaign' })}
        </Link>
        <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
          <div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('campaignManage.eyebrow', {}, { defaultValue: 'Campaign console' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 2),
                cm.letterSpacing('tight'),
              )}
            >
              {campaign.title}
            </h1>
          </div>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              statusTint,
            )}
            data-mol-id="manage-status"
          >
            {statusLabel}
          </span>
        </div>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.cornerRadius('2xl'),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--color-secondary) 0%, var(--color-primary-light) 100%)',
        }}
      >
        <div
          className={cm.cn(
            cm.w(64),
            cm.h(64),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('right', -16),
            cm.offset('bottom', -16),
            cm.bgColor('primary', 30),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.alignItems('center'),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7), cm.stack(3))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 60),
              )}
            >
              {t('campaignManage.hero.totalRaised', {}, { defaultValue: 'Total raised' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.tabularNumbers,
              )}
              data-mol-id="manage-raised"
            >
              {fmt(campaign.pledged_cents)}
            </p>
            <CampaignProgressBar
              pledgedCents={campaign.pledged_cents}
              goalCents={campaign.goal_cents}
              size="hero"
            />
          </div>
          <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5), cm.stack(3))}>
            <div
              className={cm.cn(
                cm.flex({ align: 'baseline', justify: 'between' }),
                cm.sp('p', 4),
                cm.cornerRadius('lg'),
                cm.bgColor('surface', 10),
                cm.backdropBlur(),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 70),
                )}
              >
                {t('campaignManage.hero.backers', {}, { defaultValue: 'Backers' })}
              </span>
              <span className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.tabularNumbers)}>
                {campaign.backer_count}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'baseline', justify: 'between' }),
                cm.sp('p', 4),
                cm.cornerRadius('lg'),
                cm.bgColor('surface', 10),
                cm.backdropBlur(),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 70),
                )}
              >
                {t('campaignManage.hero.daysLeft', {}, { defaultValue: 'Days remaining' })}
              </span>
              <span className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.tabularNumbers)}>
                {campaign.days_left}
              </span>
            </div>
          </div>
        </div>
      </section>

      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
        )}
      >
        {TABS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.transition('colors'),
              tab === k
                ? cm.cn(
                    cm.textColor('primary'),
                    cm.borderWidth(2, 'bottom'),
                    cm.borderColor('primary'),
                    cm.sp('mb', { px: -1 }),
                  )
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )}
            data-mol-id={`manage-tab-${k}`}
          >
            {tabLabel[k]}
          </button>
        ))}
      </nav>

      {tab === 'analytics' && (
        <section
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(4),
          )}
        >
          <KpiStatCard
            label={t('campaignManage.kpi.pledges', {}, { defaultValue: 'Total pledges' })}
            value={String(totalPledges)}
            icon="trending_up"
            accent="primary"
          />
          <KpiStatCard
            label={t('campaignManage.kpi.avgPledge', {}, { defaultValue: 'Avg. pledge' })}
            value={fmt(avgPledge)}
            icon="payments"
            accent="accent"
          />
          <KpiStatCard
            label={t('campaignManage.kpi.progress', {}, { defaultValue: 'Goal progress' })}
            value={`${campaign.progress}%`}
            icon="hub"
            accent="tertiary"
          />
          <KpiStatCard
            label={t('campaignManage.kpi.updates', {}, { defaultValue: 'Updates posted' })}
            value={String(updates.length)}
            icon="campaign"
            accent="warning"
          />
        </section>
      )}

      {tab === 'updates' && (
        <section className={cm.stack(6)}>
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.shadow('sm'),
            )}
          >
            <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
              {t('campaignManage.updates.title', {}, { defaultValue: 'Post a creator update' })}
            </h2>
            <input
              type="text"
              value={updateTitle}
              onChange={(e) => setUpdateTitle(e.target.value)}
              placeholder={t(
                'campaignManage.updates.headlinePlaceholder',
                {},
                { defaultValue: 'Headline (e.g. "We hit 50%!")' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.fontWeight('medium'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
              )}
              data-mol-id="update-title-input"
            />
            <textarea
              rows={6}
              value={updateBody}
              onChange={(e) => setUpdateBody(e.target.value)}
              placeholder={t(
                'campaignManage.updates.bodyPlaceholder',
                {},
                { defaultValue: 'Share progress, behind-the-scenes, or call out a stretch goal.' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.fontWeight('medium'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-low'),
                cm.resize('y'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
              )}
              data-mol-id="update-body-input"
            />
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <label
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <input
                  type="checkbox"
                  className={cm.accentColor('primary')}
                  checked={backersOnly}
                  onChange={(e) => setBackersOnly(e.target.checked)}
                  data-mol-id="update-backers-only"
                />
                {t('campaignManage.updates.backersOnly', {}, { defaultValue: 'Backers-only' })}
              </label>
              <button
                type="button"
                onClick={handlePostUpdate}
                disabled={posting}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.textColor('white'),
                  cm.shadow('sm'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))',
                }}
                data-mol-id="update-publish"
              >
                {posting
                  ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                  : t('campaignManage.updates.publish', {}, { defaultValue: 'Publish update' })}
              </button>
            </div>
            {postError ? (
              <div
                className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
                data-mol-id="update-post-error"
              >
                {postError}
              </div>
            ) : null}
          </div>

          {updates.length > 0 ? (
            <div className={cm.stack(3)} data-mol-id="manage-updates-list">
              {updates.map((u) => (
                <div
                  key={u.id}
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.bgColor('surface-container-low'),
                  )}
                  data-mol-id={`manage-update-${u.id}`}
                >
                  <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
                    <h3 className={cm.cn(cm.fontWeight('bold'))}>{u.title}</h3>
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {new Date(u.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('mt', 2),
                      cm.textColor('on-surface-variant'),
                      cm.whiteSpace('pre-line'),
                    )}
                  >
                    {u.body}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      )}

      {tab === 'backers' && (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(3),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.shadow('sm'),
          )}
          data-mol-id="manage-backers"
        >
          {pledges.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'campaignManage.backers.empty',
                {},
                {
                  defaultValue: 'No backers yet — share your campaign URL to get pledges flowing.',
                },
              )}
            </p>
          ) : (
            <ul className={cm.stack(3)}>
              {pledges.map((p) => (
                <li
                  key={p.id}
                  className={cm.cn(
                    cm.flex({ align: 'baseline', justify: 'between' }),
                    cm.sp('py', 3),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant'),
                  )}
                  data-mol-id={`manage-backer-${p.id}`}
                >
                  <div>
                    <p className={cm.cn(cm.fontWeight('semibold'))}>
                      {p.backer_name ?? t('backers.anon', {}, { defaultValue: 'Anonymous' })}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {p.tier_title ? `${p.tier_title} · ` : ''}
                      {new Date(p.pledged_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.tabularNumbers,
                    )}
                  >
                    {fmt(p.amount_cents)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link
            to="/backers"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textCenter,
              cm.alignSelf('start'),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('white'),
              cm.shadow('sm'),
            )}
          >
            {t('campaignManage.backers.cta', {}, { defaultValue: 'Open backers list' })}
          </Link>
        </section>
      )}
    </div>
  )
}

export default CampaignManage
