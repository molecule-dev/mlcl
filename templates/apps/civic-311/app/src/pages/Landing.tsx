import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, CITY_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import MiniMap from '../components/MiniMap.js'
import { useCategoryLabel, useStatusLabel } from '../lib/issues.js'

interface CommunityIssue {
  id: string
  category: string
  derived_address: string
  status: string
}

/** Status-pill tone for a ticket card (token-backed, both modes). */
function statusTone(status: string): { bg: string; text: string; dot: string } {
  const cm = getClassMap()
  switch (status) {
    case 'acknowledged':
      return {
        bg: cm.bgColor({ var: '--color-status-acknowledged' }, 15),
        text: cm.textColor({ var: '--color-status-acknowledged' }),
        dot: cm.bgColor({ var: '--color-status-acknowledged' }),
      }
    case 'in_review':
      return {
        bg: cm.bgColor({ var: '--color-status-in-review' }, 15),
        text: cm.textColor({ var: '--color-status-in-review' }),
        dot: cm.bgColor({ var: '--color-status-in-review' }),
      }
    case 'resolved':
      return {
        bg: cm.bgColor({ var: '--color-status-resolved' }, 15),
        text: cm.textColor({ var: '--color-status-resolved' }),
        dot: cm.bgColor({ var: '--color-status-resolved' }),
      }
    case 'dismissed':
      return {
        bg: cm.bgColor({ var: '--color-status-dismissed' }, 15),
        text: cm.textColor({ var: '--color-status-dismissed' }),
        dot: cm.bgColor({ var: '--color-status-dismissed' }),
      }
    default:
      return {
        bg: cm.bgColor({ var: '--color-status-submitted' }, 15),
        text: cm.textColor({ var: '--color-status-submitted' }),
        dot: cm.bgColor({ var: '--color-status-submitted' }),
      }
  }
}

/**
 * Public landing page for CivicPulse (Stitch design: design-civic-311-landing).
 * Flow: emergency banner → hero narrative + intake card → city metrics bar →
 * live transparency radar (civic grid map + docket feed) → SLA workflow →
 * FOIA guarantee band. The map and feed read /api/issues when reachable; the
 * page is anonymous so the fetch degrades to the design's illustrative content.
 */
export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const categoryLabel = useCategoryLabel()
  const statusLabel = useStatusLabel()
  const [bannerOpen, setBannerOpen] = useState(true)
  const [recent, setRecent] = useState<CommunityIssue[]>([])

  useEffect(() => {
    document.title = t(
      'landing.pageTitle',
      { appName: APP_NAME, city: CITY_NAME },
      { defaultValue: '{{appName}} — report it, watch it, fix it' },
    )
  }, [t])

  useEffect(() => {
    let cancelled = false
    async function load() {
      // Best-effort: anonymous listing may 401 — the landing page stays
      // meaningful without it.
      try {
        const res = await http.get('/api/issues?limit=6')
        const raw = Array.isArray(res)
          ? (res as CommunityIssue[])
          : Array.isArray((res as { data?: unknown })?.data)
            ? (res as { data: CommunityIssue[] }).data
            : []
        if (cancelled || raw.length === 0) return
        setRecent(raw)
      } catch (_error) {
        // intentional noop — static hero remains
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http])

  const intakeCategories = [
    { key: 'pothole', selected: false },
    { key: 'streetlight', selected: true },
    { key: 'graffiti', selected: false },
    { key: 'trash', selected: false },
    { key: 'tree', selected: false },
    { key: 'parking', selected: false },
  ]

  // Illustrative docket feed + map pins (the design's sample tickets) — used
  // until the live anonymous listing returns real rows.
  const sampleTickets = [
    {
      id: '#RIV-2025-8841',
      title: t(
        'landing.sample1Title',
        {},
        { defaultValue: 'Deep asphalt pothole obstructing cyclist path' },
      ),
      where: t('landing.sample1Where', {}, { defaultValue: 'Oak & 7th Ave' }),
      meta: t('landing.sample1Meta', {}, { defaultValue: 'DPW Crew Assigned' }),
      status: 'in_review',
    },
    {
      id: '#RIV-2025-8839',
      title: t(
        'landing.sample2Title',
        {},
        { defaultValue: 'Streetlight fixture flickering and ungrounded' },
      ),
      where: t('landing.sample2Where', {}, { defaultValue: 'Elm Bridge North Pier' }),
      meta: t('landing.sample2Meta', {}, { defaultValue: 'Logged 38m ago' }),
      status: 'acknowledged',
    },
    {
      id: '#RIV-2025-8820',
      title: t(
        'landing.sample3Title',
        {},
        { defaultValue: 'Public bench tagging & wall graffiti removal' },
      ),
      where: t('landing.sample3Where', {}, { defaultValue: 'Mill Plaza Fountain' }),
      meta: t('landing.sample3Meta', {}, { defaultValue: 'Proof Uploaded' }),
      status: 'resolved',
    },
    {
      id: '#RIV-2025-8814',
      title: t(
        'landing.sample4Title',
        {},
        { defaultValue: 'Fallen oak branch blocking pedestrian walkway' },
      ),
      where: t('landing.sample4Where', {}, { defaultValue: 'Riverbank Walk East' }),
      meta: t('landing.sample4Meta', {}, { defaultValue: 'Triage Pending' }),
      status: 'submitted',
    },
  ]

  const tickets =
    recent.length > 0
      ? recent.map((issue) => ({
          id: `#${issue.id.slice(-4).toUpperCase()}`,
          title: `${categoryLabel(issue.category)} — ${issue.derived_address}`,
          where: issue.derived_address,
          status: issue.status,
          meta: '',
        }))
      : sampleTickets

  const mapPins =
    recent.length > 0
      ? recent.map((i) => ({
          id: i.id,
          x: 20 + (hash(i.id) % 60),
          y: 20 + (hash(i.derived_address) % 60),
          color: `var(--color-status-${i.status === 'in_review' ? 'in-review' : i.status})`,
        }))
      : [
          { id: 's1', x: 63, y: 23, color: 'var(--color-status-in-review)' },
          { id: 's2', x: 23, y: 49, color: 'var(--color-status-acknowledged)' },
          { id: 's3', x: 37, y: 78, color: 'var(--color-status-resolved)' },
          { id: 's4', x: 28, y: 63, color: 'var(--color-status-submitted)' },
        ]

  const stages = [
    {
      stage: t('landing.stage1', {}, { defaultValue: 'STAGE 01' }),
      sla: t('landing.stage1Sla', {}, { defaultValue: 'SLA < 15 min' }),
      icon: 'inbox',
      color: 'var(--color-status-submitted)',
      title: t('landing.stage1Title', {}, { defaultValue: 'Submitted & Geocoded' }),
      body: t(
        'landing.stage1Body',
        {},
        {
          defaultValue:
            'Incident is logged with GPS coordinates and routed to the jurisdictional department.',
        },
      ),
    },
    {
      stage: t('landing.stage2', {}, { defaultValue: 'STAGE 02' }),
      sla: t('landing.stage2Sla', {}, { defaultValue: 'SLA < 2 hrs' }),
      icon: 'assignment_turned_in',
      color: 'var(--color-status-acknowledged)',
      title: t('landing.stage2Title', {}, { defaultValue: 'Acknowledged' }),
      body: t(
        'landing.stage2Body',
        {},
        {
          defaultValue:
            'Municipal supervisor validates validity, assigns a priority index, and notifies the ward council rep.',
        },
      ),
    },
    {
      stage: t('landing.stage3', {}, { defaultValue: 'STAGE 03' }),
      sla: t('landing.stage3Sla', {}, { defaultValue: 'SLA 24–72 hrs' }),
      icon: 'engineering',
      color: 'var(--color-status-in-review)',
      title: t('landing.stage3Title', {}, { defaultValue: 'In Review & Active' }),
      body: t(
        'landing.stage3Body',
        {},
        {
          defaultValue:
            'A physical crew or vehicle is deployed with active work-order status visible on the public map.',
        },
      ),
    },
    {
      stage: t('landing.stage4', {}, { defaultValue: 'STAGE 04' }),
      sla: t('landing.stage4Sla', {}, { defaultValue: 'Verified Proof' }),
      icon: 'task_alt',
      color: 'var(--color-status-resolved)',
      title: t('landing.stage4Title', {}, { defaultValue: 'Resolved & Sealed' }),
      body: t(
        'landing.stage4Body',
        {},
        {
          defaultValue:
            'Field completion photo is uploaded to the open ledger, the ticket is closed, and the reporter is notified.',
        },
      ),
    },
  ]

  const metrics = [
    {
      label: t('landing.metric1Label', {}, { defaultValue: 'Monthly Resolution' }),
      chip: t('landing.metric1Chip', {}, { defaultValue: '+12% YoY' }),
      chipTone: cm.cn(
        cm.textColor({ var: '--color-status-resolved' }),
        cm.bgColor({ var: '--color-status-resolved' }, 10),
      ),
      value: '1,842',
      unit: '',
      caption: t('landing.metric1Caption', {}, { defaultValue: 'Issues Resolved This Month' }),
    },
    {
      label: t('landing.metric2Label', {}, { defaultValue: 'Resolution Speed' }),
      chip: t('landing.metric2Chip', {}, { defaultValue: 'SLA Target < 3d' }),
      chipTone: cm.cn(cm.textColor('primary'), cm.bgColor('surface-container')),
      value: '2.3',
      unit: t('landing.metric2Unit', {}, { defaultValue: 'Days' }),
      caption: t('landing.metric2Caption', {}, { defaultValue: 'Average Resolution Speed' }),
    },
    {
      label: t('landing.metric3Label', {}, { defaultValue: 'Response SLA' }),
      chip: t('landing.metric3Chip', {}, { defaultValue: 'Real-time' }),
      chipTone: cm.cn(
        cm.textColor({ var: '--color-status-acknowledged' }),
        cm.bgColor({ var: '--color-status-acknowledged' }, 10),
      ),
      value: '96.4%',
      unit: '',
      caption: t('landing.metric3Caption', {}, { defaultValue: 'Acknowledged Within 2 Hours' }),
    },
    {
      label: t('landing.metric4Label', {}, { defaultValue: 'Municipal Field Force' }),
      chip: '',
      chipTone: '',
      value: '28',
      unit: t('landing.metric4Unit', {}, { defaultValue: 'Crews' }),
      caption: t('landing.metric4Caption', {}, { defaultValue: 'DPW & Parks On Active Duty' }),
      live: true,
    },
  ]

  return (
    <div className={cm.cn(cm.surface, cm.textColor('on-surface'))}>
      {/* 1. Urgent notice / safety banner */}
      {bannerOpen && (
        <div
          className={cm.cn(
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
            cm.sp('px', 4),
            cm.sp('py', 2.5),
          )}
        >
          <div
            className={cm.cn(
              cm.w('full'),
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.gap(4),
              cm.textSize({ px: 13 }),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2.5))}>
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('error'), cm.flexShrink(0))}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden
              >
                warning
              </span>
              <span>
                <strong className={cm.cn(cm.fontWeight('semibold'), cm.textColor('error'))}>
                  {t(
                    'landing.bannerUrgent',
                    {},
                    {
                      defaultValue:
                        'Life Safety Emergency or Immediate Hazard? Call 911 immediately.',
                    },
                  )}
                </strong>{' '}
                {t(
                  'landing.bannerBody',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} is monitored for non-emergencies during standard municipal hours (7 AM – 9 PM).',
                  },
                )}
              </span>
            </div>
            <button
              type="button"
              aria-label={t('landing.bannerDismiss', {}, { defaultValue: 'Dismiss banner' })}
              onClick={() => setBannerOpen(false)}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.textColor('on-error-container'),
                cm.when({ on: 'hover' }).textColor('error'),
                cm.sp('p', 1),
                cm.cornerRadius('default'),
                cm.transition('colors'),
              )}
            >
              <span
                className={cm.cn('material-symbols-outlined', cm.textSize({ px: 18 }))}
                aria-hidden
              >
                close
              </span>
            </button>
          </div>
        </div>
      )}

      <Header />

      <main
        className={cm.cn(
          cm.w('full'),
          cm.maxW('7xl'),
          cm.sp('mx', 'auto'),
          cm.sp('px', 8),
          cm.sp('py', 8),
          cm.spaceBetween(12, 'vertical'),
        )}
        data-mol-id="landing-page"
      >
        {/* 2. Hero: narrative left, quick intake card right */}
        <section
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(8),
            cm.alignItems('start'),
          )}
          data-mol-id="landing-hero"
        >
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(6),
              cm.spaceBetween(6, 'vertical'),
              cm.sp('pt', 2),
            )}
          >
            <p
              data-mol-id="landing-hero-tagline"
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.bgColor('secondary-container'),
                cm.textColor('on-secondary-container'),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.borderWidth(),
                cm.borderColor('surface-variant'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-container'),
                  cm.animation('pulse'),
                )}
                aria-hidden
              />
              <span>
                {t(
                  'landing.heroKicker',
                  { city: CITY_NAME },
                  { defaultValue: 'Official {{city}} Public Docket System' },
                )}
              </span>
            </p>
            <h1
              data-mol-id="landing-hero-title"
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('semibold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
              style={{ fontFamily: 'var(--font-headline)' }}
            >
              {t(
                'landing.heroTitle',
                { city: CITY_NAME },
                {
                  defaultValue: 'A responsive, accountable {{city}} starts with your voice.',
                },
              )}
            </h1>
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('secondary'), cm.maxW('xl'))}>
              {t(
                'landing.heroSubtitle',
                { appName: APP_NAME, city: CITY_NAME },
                {
                  defaultValue:
                    '{{appName}} connects residents directly with the {{city}} Department of Public Works, Parks, and Transportation. Report non-emergency municipal issues in under 60 seconds with full open-data visibility.',
                },
              )}
            </p>

            {/* Trust badges */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.flexWrap('wrap'),
                cm.gap(4),
                cm.sp('pt', 2),
              )}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.gap(2),
                  cm.textSize({ px: 13 }),
                  cm.textColor('secondary'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                  style={{
                    color: 'var(--color-status-resolved)',
                    fontVariationSettings: "'FILL' 1",
                  }}
                  aria-hidden
                >
                  check_circle
                </span>
                {t('landing.trust1', {}, { defaultValue: 'Charter SLA Guaranteed' })}
              </span>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.gap(2),
                  cm.textSize({ px: 13 }),
                  cm.textColor('secondary'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 20 }),
                    cm.textColor('primary-container'),
                  )}
                  aria-hidden
                >
                  lock_open
                </span>
                {t('landing.trust2', {}, { defaultValue: 'Public FOIA Open Records' })}
              </span>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.gap(2),
                  cm.textSize({ px: 13 }),
                  cm.textColor('secondary'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 20 }),
                    cm.textColor('tertiary'),
                  )}
                  aria-hidden
                >
                  pin_drop
                </span>
                {t('landing.trust3', {}, { defaultValue: 'Municipal Ward Geocoding' })}
              </span>
            </div>

            {/* Municipal authority seal card */}
            <div
              data-mol-id="landing-seal-card"
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('surface-variant'),
                cm.gap(4),
              )}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(12),
                  cm.h(12),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('primary-container', undefined, 30),
                  cm.bgColor('surface-container-lowest'),
                  cm.flexShrink(0),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary-container'))}
                  aria-hidden
                >
                  account_balance
                </span>
              </span>
              <div>
                <h4
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    'landing.sealTitle',
                    { city: CITY_NAME },
                    { defaultValue: '{{city}} City Charter § 4-112 Compliance' },
                  )}
                </h4>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('secondary'))}>
                  {t(
                    'landing.sealBody',
                    {},
                    {
                      defaultValue:
                        'Every submission creates a legally immutable municipal receipt viewable by all residents.',
                    },
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Quick incident intake card */}
          <div
            id="intake-card"
            data-mol-id="landing-intake-card"
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(6),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('surface-variant'),
              cm.shadow('sm'),
              cm.sp('p', 6),
              cm.when({ from: 'sm' }).sp('p', 8),
              cm.spaceBetween(6, 'vertical'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('surface-variant'),
                cm.sp('pb', 4),
              )}
            >
              <div>
                <h2
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.intakeTitle', {}, { defaultValue: 'Log a Municipal Issue' })}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('secondary'))}>
                  {t(
                    'landing.intakeSubtitle',
                    { city: CITY_NAME },
                    {
                      defaultValue: 'Direct intake to {{city}} Public Works & Municipal Services',
                    },
                  )}
                </p>
              </div>
              <span
                className={cm.cn(
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                  cm.cornerRadius('default'),
                  cm.bgColor('surface-container'),
                  cm.textColor('primary'),
                  cm.fontFamily('mono'),
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.whiteSpace('nowrap'),
                )}
              >
                {t('landing.intakeFormNo', {}, { defaultValue: 'FORM 311-A' })}
              </span>
            </div>

            {/* Location field */}
            <div className={cm.spaceBetween(2, 'vertical')}>
              <label
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.intakeLocationLabel',
                  { city: CITY_NAME },
                  { defaultValue: 'Where in {{city}} is the issue?' },
                )}
              </label>
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.position('absolute'),
                    cm.offset('left', 3.5),
                    cm.textColor('secondary'),
                    cm.textSize({ px: 20 }),
                    cm.pointerEvents('none'),
                  )}
                  aria-hidden
                >
                  location_on
                </span>
                <input
                  readOnly
                  type="text"
                  value={t(
                    'landing.intakeLocationValue',
                    { city: CITY_NAME },
                    { defaultValue: '4th Ave & Elm St, {{city}}' },
                  )}
                  aria-label={t(
                    'landing.intakeLocationLabel',
                    { city: CITY_NAME },
                    { defaultValue: 'Where in {{city}} is the issue?' },
                  )}
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('pl', 10),
                    cm.sp('pr', 24),
                    cm.sp('py', 2.5),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('surface-variant'),
                    cm.cornerRadius('lg'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                    cm.cursor('default'),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.position('absolute'),
                    cm.offset('right', 2),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.textSize('xs'),
                    cm.cornerRadius('default'),
                    cm.gap(1),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                    my_location
                  </span>
                  {t('landing.intakeGps', {}, { defaultValue: 'Use GPS' })}
                </span>
              </div>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('secondary'))}>
                {t('landing.intakeWardLabel', {}, { defaultValue: 'Detected Ward:' })}{' '}
                <strong className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface'))}>
                  {t(
                    'landing.intakeWardValue',
                    { city: CITY_NAME },
                    { defaultValue: '{{city}} Ward 2 (Downtown & Waterfront District)' },
                  )}
                </strong>
              </p>
            </div>

            {/* Issue category selector */}
            <div className={cm.spaceBetween(2.5, 'vertical')}>
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <label
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.intakeCategoryLabel', {}, { defaultValue: 'Select Issue Category' })}
                </label>
                <span className={cm.cn(cm.textSize('xs'), cm.textColor('secondary'))}>
                  {t(
                    'landing.intakeCategoryHint',
                    {},
                    { defaultValue: '7 Standard Municipal Codes' },
                  )}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(2),
                  cm.when({ from: 'sm' }).gridColumns(3),
                  cm.gap(2.5),
                )}
              >
                {intakeCategories.map((cat) => (
                  <span
                    key={cat.key}
                    data-mol-id="landing-intake-category"
                    data-category={cat.key}
                    data-selected={cat.selected || undefined}
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.gap(2),
                      cm.sp('p', 2.5),
                      cm.cornerRadius('lg'),
                      cm.textAlign('left'),
                      cat.selected
                        ? cm.cn(
                            cm.borderWidth(2),
                            cm.borderColor('primary-container'),
                            cm.bgColor('surface-container-low'),
                            cm.shadow('sm'),
                            cm.ring(1),
                            cm.ringColor('primary-container', 30),
                          )
                        : cm.cn(
                            cm.borderWidth(),
                            cm.borderColor('surface-variant'),
                            cm.bgColor('surface-container-lowest'),
                          ),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(2.5),
                        cm.h(2.5),
                        cm.cornerRadius('full'),
                        cm.flexShrink(0),
                      )}
                      style={{ background: `var(--color-cat-${cat.key})` }}
                      aria-hidden
                    />
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cat.selected ? cm.fontWeight('semibold') : cm.fontWeight('normal'),
                        cm.textColor('on-surface'),
                        cm.textTruncate,
                      )}
                    >
                      {categoryLabel(cat.key)}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            {/* Description note */}
            <div className={cm.spaceBetween(1.5, 'vertical')}>
              <label
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.intakeDescLabel', {}, { defaultValue: 'Brief Description (Optional)' })}
              </label>
              <textarea
                readOnly
                rows={2}
                placeholder={t(
                  'landing.intakeDescPlaceholder',
                  {},
                  {
                    defaultValue:
                      'e.g. Streetlight pole near pedestrian crossing is flickering and buzzing continuously...',
                  },
                )}
                aria-label={t(
                  'landing.intakeDescLabel',
                  {},
                  { defaultValue: 'Brief Description (Optional)' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('p', 2.5),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('surface-variant'),
                  cm.cornerRadius('lg'),
                  cm.textSize({ px: 13 }),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('outline'),
                  cm.resize('none'),
                  cm.cursor('default'),
                )}
              />
            </div>

            {/* CTA cluster */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('pt', 2),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('surface-variant'),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.gap(4),
              )}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.gap(2),
                  cm.textSize({ px: 13 }),
                  cm.textColor('secondary'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden>
                  shield
                </span>
                {t(
                  'landing.intakeAnonymous',
                  {},
                  { defaultValue: 'Anonymous reporting available. No mandatory registration.' },
                )}
              </span>
              <Link
                data-mol-id="landing-cta-signup"
                to="/signup"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).bgColor({ var: '--color-primary-hover' }),
                  cm.shadow('sm'),
                  cm.transition('all'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.flexShrink(0),
                )}
              >
                <span>{t('landing.ctaStartReport', {}, { defaultValue: 'Start Report' })}</span>
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden>
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* 3. Key city metrics bar */}
        <section
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(4),
          )}
          data-mol-id="landing-metrics"
        >
          {metrics.map((m) => (
            <div
              key={m.label}
              data-mol-id="landing-metric"
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.sp('p', 5),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('surface-variant'),
                cm.shadow('sm'),
                cm.spaceBetween(1, 'vertical'),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('secondary'),
                  )}
                >
                  {m.label}
                </span>
                {m.chip && (
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('semibold'),
                      cm.sp('px', 1.5),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('default'),
                      cm.whiteSpace('nowrap'),
                      m.chipTone,
                    )}
                  >
                    {m.chip}
                  </span>
                )}
                {m.live && (
                  <span
                    className={cm.cn(
                      cm.w(2),
                      cm.h(2),
                      cm.cornerRadius('full'),
                      cm.bgColor({ var: '--color-status-resolved' }),
                      cm.animation('pulse'),
                      cm.display('inline-block'),
                    )}
                    aria-hidden
                  />
                )}
              </div>
              <div
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {m.value}
                {m.unit && (
                  <span
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('normal'),
                      cm.textColor('secondary'),
                    )}
                  >
                    {' '}
                    {m.unit}
                  </span>
                )}
              </div>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('secondary'))}>{m.caption}</p>
            </div>
          ))}
        </section>

        {/* 4. Live transparency radar + activity stream */}
        <section className={cm.spaceBetween(6, 'vertical')} data-mol-id="landing-radar">
          <div
            className={cm.cn(
              cm.flex({ justify: 'between' }),
              cm.flexDirection('col'),
              cm.when({ from: 'sm' }).flexDirection('row'),
              cm.when({ from: 'sm' }).alignItems('end'),
              cm.gap(4),
            )}
          >
            <div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.gap(2),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                  radar
                </span>
                <span>
                  {t('landing.radarKicker', {}, { defaultValue: 'Real-time City Health' })}
                </span>
              </div>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.sp('mt', 1),
                )}
                style={{ fontFamily: 'var(--font-headline)' }}
              >
                {t(
                  'landing.radarTitle',
                  {},
                  { defaultValue: 'Live Transparency Radar & Activity Stream' },
                )}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('secondary'))}>
                {t(
                  'landing.radarSubtitle',
                  { city: CITY_NAME },
                  {
                    defaultValue:
                      'Public non-emergency incident pipeline for {{city}}, updated every 45 seconds.',
                  },
                )}
              </p>
            </div>
            <Link
              to="/explore"
              data-mol-id="landing-cta-explore"
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textColor('primary'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textDecoration('underline'),
                cm.flexShrink(0),
              )}
            >
              <span>
                {t(
                  'landing.radarLink',
                  {},
                  { defaultValue: 'Browse Full Public Docket (Open Data)' },
                )}
              </span>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                arrow_forward
              </span>
            </Link>
          </div>

          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.gap(8),
              cm.alignItems('start'),
            )}
          >
            {/* Left: stylized civic grid map */}
            <div
              data-mol-id="landing-map-preview"
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(7),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('surface-variant'),
                cm.shadow('sm'),
                cm.sp('p', 5),
                cm.spaceBetween(4, 'vertical'),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
                  <span
                    className={cm.cn(
                      cm.w(2.5),
                      cm.h(2.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-container'),
                    )}
                    aria-hidden
                  />
                  <h3
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      'landing.mapTitle',
                      { city: CITY_NAME },
                      { defaultValue: '{{city}} Civic Grid & Spatial Feed' },
                    )}
                  </h3>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.gap(1),
                    cm.bgColor('surface-container-low'),
                    cm.sp('p', 1),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('surface-variant'),
                    cm.textSize('xs'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-container-lowest'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface'),
                      cm.shadow('sm'),
                    )}
                  >
                    {t('landing.mapTabIncidents', {}, { defaultValue: 'Incident Map' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.cornerRadius('default'),
                      cm.textColor('secondary'),
                    )}
                  >
                    {t('landing.mapTabHeatmap', {}, { defaultValue: 'Density Heatmap' })}
                  </span>
                </div>
              </div>

              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.w('full'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('surface-variant'),
                  cm.overflow('hidden'),
                )}
              >
                <MiniMap pins={mapPins} aspect="7 / 4" data-mol-id="landing-map" />
                {/* Decorative zoom controls */}
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', 3),
                    cm.offset('right', 3),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.gap(1),
                  )}
                  aria-hidden
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-lowest'),
                      cm.borderWidth(),
                      cm.borderColor('surface-variant'),
                      cm.textColor('on-surface'),
                      cm.shadow('sm'),
                    )}
                  >
                    +
                  </span>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-lowest'),
                      cm.borderWidth(),
                      cm.borderColor('surface-variant'),
                      cm.textColor('on-surface'),
                      cm.shadow('sm'),
                    )}
                  >
                    −
                  </span>
                </div>
                {/* Legend overlay */}
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('bottom', 3),
                    cm.offset('left', 3),
                    cm.bgColor('surface-container-lowest', 95),
                    cm.backdropBlur(),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('surface-variant'),
                    cm.display('flex'),
                    cm.flexWrap('wrap'),
                    cm.alignItems('center'),
                    cm.gap(3),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('medium'),
                    cm.shadow('sm'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textColor('secondary'),
                      cm.fontWeight('semibold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.textSize({ px: 10 }),
                    )}
                  >
                    {t('landing.legendPins', {}, { defaultValue: 'Pins:' })}
                  </span>
                  <span className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1.5))}>
                    <span
                      className={cm.cn(
                        cm.w(2),
                        cm.h(2),
                        cm.cornerRadius('full'),
                        cm.bgColor({ var: '--color-status-submitted' }),
                      )}
                      aria-hidden
                    />
                    {t('status.submitted', {}, { defaultValue: 'Submitted' })}
                  </span>
                  <span className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1.5))}>
                    <span
                      className={cm.cn(
                        cm.w(2),
                        cm.h(2),
                        cm.cornerRadius('full'),
                        cm.bgColor({ var: '--color-status-acknowledged' }),
                      )}
                      aria-hidden
                    />
                    {t('status.acknowledged', {}, { defaultValue: 'Acknowledged' })}
                  </span>
                  <span className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1.5))}>
                    <span
                      className={cm.cn(
                        cm.w(2),
                        cm.h(2),
                        cm.cornerRadius('full'),
                        cm.bgColor({ var: '--color-status-in-review' }),
                      )}
                      aria-hidden
                    />
                    {t('status.in_review', {}, { defaultValue: 'In Review' })}
                  </span>
                  <span className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1.5))}>
                    <span
                      className={cm.cn(
                        cm.w(2),
                        cm.h(2),
                        cm.cornerRadius('full'),
                        cm.bgColor({ var: '--color-status-resolved' }),
                      )}
                      aria-hidden
                    />
                    {t('status.resolved', {}, { defaultValue: 'Resolved' })}
                  </span>
                </div>
              </div>

              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.textSize({ px: 13 }),
                  cm.textColor('secondary'),
                  cm.sp('pt', 1),
                )}
              >
                <span className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1.5))}>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 16 }),
                      cm.textColor('primary'),
                    )}
                    aria-hidden
                  >
                    layers
                  </span>
                  <span>
                    {t(
                      'landing.mapProjection',
                      { city: CITY_NAME },
                      {
                        defaultValue: 'Coordinate projection: {{city}} Municipal GIS (EPSG:2272)',
                      },
                    )}
                  </span>
                </span>
                <Link
                  to="/explore"
                  className={cm.cn(
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.fontWeight('medium'),
                  )}
                >
                  {t('landing.mapFullscreen', {}, { defaultValue: 'View Fullscreen GIS Map →' })}
                </Link>
              </div>
            </div>

            {/* Right: activity feed */}
            <div
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(5),
                cm.spaceBetween(3.5, 'vertical'),
              )}
              data-mol-id="landing-recent"
            >
              <div
                className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('pb', 1))}
              >
                <h3
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 20 }),
                      cm.textColor('primary'),
                    )}
                    aria-hidden
                  >
                    sync
                  </span>
                  <span>{t('landing.feedTitle', {}, { defaultValue: 'Active Docket Feed' })}</span>
                </h3>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textColor('secondary'),
                  )}
                >
                  {t('landing.feedLive', {}, { defaultValue: 'LIVE FEED' })}
                </span>
              </div>
              {tickets.map((ticket) => {
                const tone = statusTone(ticket.status)
                return (
                  <article
                    key={ticket.id}
                    data-mol-id="landing-recent-item"
                    className={cm.cn(
                      cm.bgColor('surface-container-lowest'),
                      cm.sp('p', 4),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('surface-variant'),
                      cm.when({ on: 'hover' }).borderColor('primary-container', undefined, 40),
                      cm.transition('colors'),
                      cm.shadow('sm'),
                      cm.spaceBetween(2.5, 'vertical'),
                    )}
                  >
                    <div
                      className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.gap(2))}
                    >
                      <div>
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.textColor('primary'),
                          )}
                        >
                          {ticket.id}
                        </span>
                        <h4
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {ticket.title}
                        </h4>
                      </div>
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center' }),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('semibold'),
                          cm.alignItems('center'),
                          cm.gap(1),
                          cm.flexShrink(0),
                          cm.whiteSpace('nowrap'),
                          tone.bg,
                          tone.text,
                        )}
                      >
                        <span
                          className={cm.cn(cm.w(1.5), cm.h(1.5), cm.cornerRadius('full'), tone.dot)}
                          aria-hidden
                        />
                        <span>{statusLabel(ticket.status)}</span>
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.textSize({ px: 13 }),
                        cm.textColor('secondary'),
                        cm.borderWidth(undefined, 'top'),
                        cm.borderColor('surface-variant', undefined, 60),
                        cm.sp('pt', 2),
                      )}
                    >
                      <span className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1))}>
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 15 }))}
                          aria-hidden
                        >
                          near_me
                        </span>
                        <span>{ticket.where}</span>
                      </span>
                      {ticket.meta && (
                        <span
                          className={cm.cn(
                            cm.fontWeight('medium'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {ticket.meta}
                        </span>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* 5. Municipal accountability: SLA-backed workflow */}
        <section
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('surface-variant'),
            cm.sp('p', 6),
            cm.when({ from: 'sm' }).sp('p', 8),
            cm.spaceBetween(8, 'vertical'),
          )}
          data-mol-id="landing-how-it-works"
        >
          <div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.gap(2),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                verified_user
              </span>
              <span>
                {t('landing.pipelineKicker', {}, { defaultValue: 'End-to-End Pipeline' })}
              </span>
            </div>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
                cm.sp('mt', 1),
              )}
              style={{ fontFamily: 'var(--font-headline)' }}
            >
              {t(
                'landing.pipelineTitle',
                {},
                { defaultValue: 'Municipal Accountability: SLA-Backed Workflow' },
              )}
            </h2>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('secondary'))}>
              {t(
                'landing.pipelineSubtitle',
                { city: CITY_NAME },
                {
                  defaultValue:
                    'Every {{city}} 311 submission follows a strict public timeline. Track progress in real-time without administrative opacity.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(6),
            )}
          >
            {stages.map((s, i) => (
              <div
                key={s.stage}
                data-mol-id={`landing-step-${i + 1}`}
                className={cm.cn(
                  cm.position('relative'),
                  cm.sp('p', 5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('surface-variant'),
                  cm.spaceBetween(3, 'vertical'),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                    )}
                  >
                    {s.stage}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.fontFamily('mono'),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-container-lowest'),
                      cm.textColor('secondary'),
                      cm.fontWeight('medium'),
                      cm.whiteSpace('nowrap'),
                    )}
                  >
                    {s.sla}
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('lg'),
                  )}
                  style={{ background: `color-mix(in srgb, ${s.color} 12%, transparent)` }}
                  aria-hidden
                >
                  <span className={cm.cn('material-symbols-outlined')} style={{ color: s.color }}>
                    {s.icon}
                  </span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {s.title}
                </h3>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('secondary'))}>{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Public records & FOIA guarantee band */}
        <section
          className={cm.cn(
            cm.gradientDirection('r'),
            cm.gradientFrom('surface-container'),
            cm.gradientTo('surface-container-low'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('surface-variant'),
            cm.sp('p', 6),
            cm.when({ from: 'sm' }).sp('p', 8),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.gap(6),
          )}
          data-mol-id="landing-foia"
        >
          <div className={cm.cn(cm.flex({ align: 'start' }), cm.gap(4))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(12),
                cm.h(12),
                cm.cornerRadius('xl'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary'),
                cm.flexShrink(0),
                cm.shadow('sm'),
              )}
            >
              <span
                className={cm.cn('material-symbols-outlined', cm.textSize({ px: 28 }))}
                aria-hidden
              >
                policy
              </span>
            </span>
            <div className={cm.spaceBetween(1, 'vertical')}>
              <h3
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.foiaTitle',
                  { city: CITY_NAME },
                  { defaultValue: 'Official {{city}} Public Records & FOIA Guarantee' },
                )}
              </h3>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('secondary'), cm.maxW('2xl'))}>
                {t(
                  'landing.foiaBody',
                  { city: CITY_NAME },
                  {
                    defaultValue:
                      'Under the {{city}} Sunshine Charter § 4-112, non-emergency tickets are permanent civic public records. Anonymized data feeds are available daily in CSV, GeoJSON, and REST API formats for citizen journalists, universities, and researchers.',
                  },
                )}
              </p>
            </div>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(3), cm.flexShrink(0))}>
            <Link
              to="/explore"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.when({ on: 'hover' }).bgColor({ var: '--color-primary-hover' }),
                cm.shadow('sm'),
                cm.transition('all'),
                cm.whiteSpace('nowrap'),
              )}
            >
              {t('landing.foiaCta', {}, { defaultValue: 'Access 311 Open Data' })}
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

/** Tiny deterministic jitter so preview pins don't all stack. */
function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997
  return h
}

export default Landing
