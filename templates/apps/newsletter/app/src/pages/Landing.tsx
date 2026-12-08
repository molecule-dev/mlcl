import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import LandingFooter from '../components/LandingFooter.js'
import LandingTopNavBar from '../components/LandingTopNavBar.js'
import { SafeLink } from '../components/SafeLink.js'

interface IssueSummary {
  id: string
  subject: string
  preview_text?: string | null
  publish_at?: string | null
}

/** Publications showcased as "written here" (design: The Vanguard cards). */
const VOICES = [
  {
    id: 'flaneur',
    genre: 'Cultural Geography',
    name: 'The Modern Flâneur',
    byline: 'by Julian Vance',
    quote:
      'Dispatch gave me my time back. No growth-hacking tricks, just a gorgeous canvas that honors the 4,000-word essay format my readers love.',
    cadence: 'Bi-weekly · patron funded',
  },
  {
    id: 'margin',
    genre: 'Literary Criticism',
    name: 'The Margin & The Bound',
    byline: 'by Dr. Clara Hawthorne',
    quote:
      'Deliverability jumped 14% after switching our 20,000-member list. The typography alone converted 300 new patrons.',
    cadence: 'Weekly · $12/mo tier',
  },
  {
    id: 'high-desert',
    genre: 'Architecture & Solar Tech',
    name: 'Signals from High Desert',
    byline: 'by Arlo Vance',
    quote:
      'Direct payment integration means zero middlemen taxing my community subscriptions. Clean code, instant markdown shortcuts, perfect integrity.',
    cadence: 'Monthly · patron funded',
  },
]

/** The integrity comparison rows (design: Built for Integrity table). */
const INTEGRITY_ROWS = [
  {
    id: 'sovereignty',
    dimension: 'Subscriber data sovereignty',
    ours: '100% portable CSV + custom DKIM keys',
    legacy: 'Rented follower graph subject to policy lock-in',
  },
  {
    id: 'feeds',
    dimension: 'Algorithmic feed injections',
    ours: 'Zero feeds, no sponsored notifications',
    legacy: 'In-app feeds, cross-promoted rival newsletters',
  },
  {
    id: 'typography',
    dimension: 'Reading & typographic precision',
    ours: 'Newsreader serif, 680px optimal measure',
    legacy: 'Standard system sans, noisy social share bars',
  },
  {
    id: 'deliverability',
    dimension: 'Deliverability infrastructure',
    ours: 'Dedicated IP warmups & domain reputation',
    legacy: 'Shared sender pools susceptible to spam flags',
  },
  {
    id: 'payments',
    dimension: 'Payment model',
    ours: 'Flat $0–$29/mo or keep 100% via direct payments',
    legacy: 'Permanent 10% platform revenue skimming',
  },
]

/** The editorial tier ladder (design: Predictable, Respectful Pricing). */
const TIERS = [
  {
    id: 'apprentice',
    name: 'Apprentice',
    price: '$0',
    period: '/ forever',
    audience: 'For writers drafting their first serialized essays and gathering initial readers.',
    perks: [
      'Up to 1,000 subscribers',
      'Unlimited public web posts',
      'Standard typography themes',
      'Instant CSV export',
    ],
    cta: 'Start Free',
    to: '/signup',
    featured: false,
  },
  {
    id: 'independent',
    name: 'Independent Author',
    price: '$29',
    period: '/ month',
    audience: 'Complete sovereign newsletter setup for established essayists and critics.',
    perks: [
      'Up to 25,000 subscribers',
      'Custom domain & DKIM setup',
      '0% platform cut on paid patrons',
      'Audio essay narration',
    ],
    cta: 'Start Writing Free',
    to: '/signup',
    featured: true,
  },
  {
    id: 'guild',
    name: 'Publishing Guild',
    price: '$65',
    period: '/ month',
    audience: 'Multi-author mastheads, serialized fiction houses, and editorial collectives.',
    perks: [
      '100,000+ subscribers',
      'Multiple author seats',
      'White-glove migration concierge',
      'Priority deliverability desk',
    ],
    cta: 'Talk to Us',
    to: '/pricing',
    featured: false,
  },
]

function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const pageTitle = t(
    'landing.pageTitle',
    { appName: APP_NAME },
    { defaultValue: '{{appName}} — a newsletter about newsletters' },
  )
  useEffect(() => {
    document.title = pageTitle
  }, [pageTitle])

  const [email, setEmail] = useState('')
  const [subscribing, setSubscribing] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [subscribeError, setSubscribeError] = useState<string | null>(null)
  const [issues, setIssues] = useState<IssueSummary[]>([])
  const [loadingIssues, setLoadingIssues] = useState(true)

  useEffect(() => {
    let active = true
    // The public archive — published issues straight from the API. On a
    // scaffolded project this is populated by the demo seed; failures fall
    // back to an empty archive rather than blocking the page.
    fetch('/api/issues?limit=10')
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((body: { data?: IssueSummary[] }) => {
        if (active) setIssues(Array.isArray(body?.data) ? body.data : [])
      })
      .catch(() => {
        if (active) setIssues([])
      })
      .finally(() => {
        if (active) setLoadingIssues(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleSubscribe(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!email.trim()) return
    setSubscribing(true)
    setSubscribeError(null)
    try {
      const res = await fetch('/api/subscribers/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setSubscribed(true)
      setEmail('')
      void track({ name: 'subscriber.subscribed', properties: { source: 'landing' } })
    } catch (err) {
      setSubscribeError(
        err instanceof Error
          ? err.message
          : t('landing.subscribeFailed', {}, { defaultValue: 'Subscription failed — try again.' }),
      )
    } finally {
      setSubscribing(false)
    }
  }

  const featureIssue = issues[0]

  return (
    <>
      <LandingTopNavBar />
      <main
        aria-label={pageTitle}
        className={cm.cn(cm.bgColor('background'), cm.textColor('on-background'))}
      >
        {/* HERO — centered serif editorial statement over a framed drafting-room
            visual + live reading-column artifact (design: landing hero) */}
        <section
          data-mol-id="landing-hero"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.sp('pt', 28),
            cm.when({ from: 'md' }).sp('pt', 36),
            cm.sp('pb', 16),
            cm.when({ from: 'md' }).sp('pb', 24),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.sp('mx', 'auto'),
              cm.textAlign('center'),
              cm.sp('mb', 12),
              cm.when({ from: 'md' }).sp('mb', 16),
            )}
          >
            <p
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.sp('mb', 6),
                cm.bgColor('primary-fixed'),
                cm.textColor('primary'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(1.5),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.animation('pulse'),
                )}
                aria-hidden
              />
              {t('landing.kicker', {}, { defaultValue: 'The Independent Publishing Platform' })}
            </p>
            <h1
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.textColor('on-background'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.when({ from: 'md' }).lineHeight({ ratio: 1.1 }),
                cm.sp('mb', 6),
                cm.fontWeight('normal'),
              )}
            >
              {t(
                'landing.headline',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'The internet broke reading. We built {{appName}} for writers who refuse to shout.',
                },
              )}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.subhead',
                {},
                {
                  defaultValue:
                    'A distraction-free newsletter engine engineered for long-form essays, algorithmic independence, and sovereign subscriber patronage — clean markdown, zero tracking bloat, 100% list portability.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(4),
                cm.sp('mb', 4),
              )}
            >
              <SafeLink
                data-mol-id="landing-cta-primary"
                to="/signup"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('lg'),
                  cm.transition('all'),
                  cm.shadow('sm'),
                  cm.bgColor('primary-container'),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.textColor('on-primary-container'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                )}
              >
                {t('landing.ctaPrimary', {}, { defaultValue: 'Start Your Publication — Free' })}
                <span className={cm.fv5b245ffa} aria-hidden>
                  arrow_forward
                </span>
              </SafeLink>
              <SafeLink
                data-mol-id="landing-cta-secondary"
                to="/#archive"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('lg'),
                  cm.transition('colors'),
                  cm.bgColor('surface-container-lowest'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('surface-container-highest'),
                  cm.textColor('on-surface'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                )}
              >
                {t('landing.ctaSecondary', {}, { defaultValue: 'Explore Featured Dispatches' })}
                <span className={cm.fv5b245ffa + ' ' + cm.textColor('tertiary')} aria-hidden>
                  north_east
                </span>
              </SafeLink>
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('tertiary'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(2),
              )}
            >
              <span className={cm.fv5b245ffa + ' ' + cm.textColor('primary')} aria-hidden>
                verified
              </span>
              {t(
                'landing.assurance',
                {},
                { defaultValue: 'No credit card required · 1-click archive import' },
              )}
            </p>
          </div>

          {/* HERO VISUAL: framed drafting-room artifact + live reading column */}
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.gap(8),
              cm.alignItems('stretch'),
              cm.sp('mt', 8),
            )}
          >
            <div
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(7),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('surface-container-highest'),
                cm.sp('p', 3),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.justifyContent('between'),
                cm.overflow('hidden'),
                'group',
              )}
            >
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.cornerRadius('sm'),
                  cm.aspectRatio('video'),
                  cm.bgColor('surface-container-low'),
                )}
              >
                {/* CSS-composed drafting-room mockup — the design ships a remote
                    photograph we cannot bundle, so the frame holds a typographic
                    still-life built from theme tokens instead. */}
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w('3/5'),
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('sm'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.shadow('lg'),
                      cm.sp('p', 5),
                      cm.when({ from: 'md' }).sp('p', 7),
                      cm.textAlign('left'),
                      cm.transition('transform'),
                      cm.duration(500),
                      cm.ease('out'),
                      cm.when({ group: 'hover' }).scale({ ratio: 1.01 }),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.h(1),
                        cm.w(10),
                        cm.bgColor('primary-fixed'),
                        cm.cornerRadius('full'),
                        cm.sp('mb', 4),
                      )}
                      aria-hidden
                    />
                    <div
                      className={cm.cn(
                        cm.fontFamily('headline'),
                        cm.textColor('on-surface'),
                        cm.textSize('lg'),
                        cm.when({ from: 'md' }).textSize('xl'),
                        cm.sp('mb', 3),
                      )}
                    >
                      {t('landing.deskTitle', {}, { defaultValue: 'The morning drafting room' })}
                    </div>
                    <div
                      className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.sp('mb', 4))}
                      aria-hidden
                    >
                      <div
                        className={cm.cn(
                          cm.h(1.5),
                          cm.w('full'),
                          cm.bgColor('surface-container-high'),
                          cm.cornerRadius('full'),
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.h(1.5),
                          cm.w('11/12'),
                          cm.bgColor('surface-container-high'),
                          cm.cornerRadius('full'),
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.h(1.5),
                          cm.w('4/5'),
                          cm.bgColor('surface-container-highest'),
                          cm.cornerRadius('full'),
                        )}
                      />
                    </div>
                    <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                      <span
                        className={cm.cn(
                          cm.w(2),
                          cm.h(2),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary'),
                        )}
                        aria-hidden
                      />
                      <span className={cm.textSize('xs') + ' ' + cm.textColor('tertiary')}>
                        {t(
                          'landing.deskMeta',
                          {},
                          { defaultValue: 'Daylight · fountain pen · markdown' },
                        )}
                      </span>
                    </div>
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('bottom', 3),
                    cm.offset('left', 3),
                    cm.bgColor('surface', 90),
                    cm.backdropBlur('md'),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('sm'),
                    cm.borderWidth(),
                    cm.borderColor('surface-container-highest'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.w(2),
                      cm.h(2),
                      cm.cornerRadius('full'),
                      cm.bgColor('success'),
                      cm.animation('pulse'),
                    )}
                    aria-hidden
                  />
                  <span className={cm.textSize('xs') + ' ' + cm.textColor('on-surface')}>
                    {t('landing.liveDraft', {}, { defaultValue: 'Live Draft: The editor’s desk' })}
                  </span>
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('pt', 3),
                  cm.sp('pb', 1),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.gap(4),
                )}
              >
                <span
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.italic,
                    cm.textSize('sm'),
                    cm.textColor('tertiary'),
                  )}
                >
                  {t(
                    'landing.frameCaption',
                    {},
                    { defaultValue: '“Long-form craft deserves a quiet canvas.”' },
                  )}
                </span>
                {/* text-outline (#8d7168) is 4.47:1 on white — just under the
                    4.5:1 AA bar at 12px. on-surface-variant (#59413a) keeps
                    the muted caption look at 9.37:1. */}
                <span
                  className={
                    cm.textSize('xs') +
                    ' ' +
                    cm.cn(cm.textColor('on-surface-variant'), cm.whiteSpace('nowrap'))
                  }
                >
                  FIG. 01
                </span>
              </div>
            </div>

            {/* Reading-column artifact — the featured live issue, rendered as
                the design's 680px reading-column preview */}
            <div
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(5),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('surface-container-highest'),
                cm.sp('p', 6),
                cm.when({ from: 'md' }).sp('p', 8),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.justifyContent('between'),
              )}
            >
              <div>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.sp('pb', 4),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('surface-container-highest'),
                    cm.textColor('tertiary'),
                    cm.sp('mb', 6),
                  )}
                >
                  <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span
                      className={
                        cm.textSize('xs') +
                        ' ' +
                        cm.cn(
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.textColor('primary'),
                          cm.fontWeight('semibold'),
                        )
                      }
                    >
                      {t(
                        'common.brandName',
                        { appName: APP_NAME },
                        { defaultValue: '{{appName}}' },
                      )}
                    </span>
                    <span
                      className={cm.cn(cm.textColor('surface-variant'), cm.fontWeight('light'))}
                      aria-hidden
                    >
                      /
                    </span>
                    <span className={cm.textSize('xs')}>
                      {t('landing.issueNo', {}, { defaultValue: 'Latest issue' })}
                    </span>
                  </div>
                  {featureIssue?.publish_at && (
                    <span
                      className={
                        cm.textSize('xs') +
                        ' ' +
                        cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1))
                      }
                    >
                      <span className={cm.fv5b245ffa} aria-hidden>
                        schedule
                      </span>
                      {new Date(featureIssue.publish_at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  )}
                </div>
                {loadingIssues ? (
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t('common.loading', {}, { defaultValue: 'Loading...' })}
                  </p>
                ) : featureIssue ? (
                  <>
                    <h3
                      className={cm.cn(
                        cm.fontFamily('headline'),
                        cm.textSize('2xl'),
                        cm.textColor('on-surface'),
                        cm.sp('mb', 4),
                        cm.lineHeight('snug'),
                      )}
                    >
                      {featureIssue.subject}
                    </h3>
                    {featureIssue.preview_text && (
                      <p
                        className={cm.cn(
                          'editorial-dropcap',
                          cm.textColor('on-surface-variant'),
                          cm.lineHeight('relaxed'),
                          cm.sp('mb', 4),
                        )}
                      >
                        {featureIssue.preview_text}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <h3
                      className={cm.cn(
                        cm.fontFamily('headline'),
                        cm.textSize('2xl'),
                        cm.textColor('on-surface'),
                        cm.sp('mb', 4),
                        cm.lineHeight('snug'),
                      )}
                    >
                      {t(
                        'landing.emptyColumnTitle',
                        {},
                        { defaultValue: 'An interview on quiet protocols' },
                      )}
                    </h3>
                    <p
                      className={cm.cn(
                        'editorial-dropcap',
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                        cm.sp('mb', 4),
                      )}
                    >
                      {t(
                        'landing.emptyColumnBody',
                        {},
                        {
                          defaultValue:
                            'The first dispatch is still at the press. Subscribe below and it will travel directly from the desk to your inbox — no feed, no noise.',
                        },
                      )}
                    </p>
                  </>
                )}
                <blockquote
                  className={cm.cn(
                    cm.sp('my', 5),
                    cm.sp('pl', 4),
                    cm.borderWidth(2, 'left'),
                    cm.borderColor('primary'),
                    cm.italic,
                    cm.fontFamily('headline'),
                    cm.textColor('tertiary'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.columnQuote',
                    {},
                    {
                      defaultValue:
                        '“Reader attention is not aggregate inventory to be harvested — it is a sovereign sanctuary.”',
                    },
                  )}
                </blockquote>
              </div>
              <div
                className={cm.cn(
                  cm.sp('pt', 4),
                  cm.sp('mt', 6),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('surface-container-highest'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.gap(4),
                  cm.textColor('tertiary'),
                )}
              >
                <span
                  className={
                    cm.textSize('xs') +
                    ' ' +
                    cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))
                  }
                >
                  <span className={cm.fv5b245ffa + ' ' + cm.textColor('primary')} aria-hidden>
                    headphones
                  </span>
                  {t('landing.audioNote', {}, { defaultValue: 'Audio essay narration' })}
                </span>
                <span
                  className={
                    cm.textSize('xs') +
                    ' ' +
                    cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-container'),
                      cm.textColor('on-surface-variant'),
                      cm.whiteSpace('nowrap'),
                    )
                  }
                >
                  {t('landing.inboxScore', {}, { defaultValue: '99.8% Inbox Score' })}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* MANIFESTO BAND */}
        <section
          id="manifesto"
          data-mol-id="landing-manifesto"
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('surface-container-highest'),
            cm.bgColor('surface-container-low'),
            cm.sp('py', 16),
            cm.when({ from: 'md' }).sp('py', 20),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.textAlign('center'),
            )}
          >
            <span
              className={
                cm.textSize('xs') +
                ' ' +
                cm.cn(
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 4),
                  cm.display('block'),
                )
              }
            >
              {t('landing.manifestoLabel', {}, { defaultValue: 'Manifesto · Principle IV' })}
            </span>
            <blockquote
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('2xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.textColor('on-background'),
                cm.italic,
                cm.lineHeight('snug'),
                cm.sp('mb', 6),
              )}
            >
              {t(
                'landing.manifestoQuote',
                {},
                {
                  defaultValue:
                    '“When you remove the predatory noise of the algorithmic feed, what remains is the pure, quiet intimacy of the written word.”',
                },
              )}
            </blockquote>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(3),
              )}
            >
              <div
                className={cm.cn(cm.w(8), cm.h('px'), cm.bgColor('outline-variant'))}
                aria-hidden
              />
              <p className={cm.textSize('sm') + ' ' + cm.textColor('on-surface-variant')}>
                {t(
                  'landing.manifestoAttribution',
                  {},
                  { defaultValue: 'The Editorial Board, Issue No. 01' },
                )}
              </p>
              <div
                className={cm.cn(cm.w(8), cm.h('px'), cm.bgColor('outline-variant'))}
                aria-hidden
              />
            </div>
          </div>
        </section>

        {/* FOUNDATIONS — three uncompromising pillars */}
        <section
          id="features"
          data-mol-id="landing-features"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.sp('py', 20),
            cm.when({ from: 'md' }).sp('py', 28),
          )}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.when({ from: 'md' }).alignItems('end'),
              cm.justifyContent('between'),
              cm.sp('mb', 16),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('surface-container-highest'),
              cm.sp('pb', 8),
              cm.gap(6),
            )}
          >
            <div>
              <span
                className={
                  cm.textSize('xs') +
                  ' ' +
                  cm.cn(
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('primary'),
                    cm.fontWeight('semibold'),
                    cm.sp('mb', 2),
                    cm.display('block'),
                  )
                }
              >
                {t('landing.featuresKicker', {}, { defaultValue: 'System Architecture' })}
              </span>
              <h2
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.textColor('on-background'),
                )}
              >
                {t(
                  'landing.featuresTitle',
                  {},
                  { defaultValue: 'Three Uncompromising Foundations' },
                )}
              </h2>
            </div>
            <p
              className={
                cm.textSize('base') + ' ' + cm.cn(cm.textColor('on-surface-variant'), cm.maxW('md'))
              }
            >
              {t(
                'landing.featuresIntro',
                {},
                {
                  defaultValue:
                    'Engineered explicitly for independent practitioners of long-form craft who require sovereign digital autonomy.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(8),
            )}
          >
            {[
              {
                icon: 'auto_stories',
                title: t(
                  'landing.foundation1Title',
                  {},
                  { defaultValue: 'Obsessive Typographic Rigor' },
                ),
                body: t(
                  'landing.foundation1Body',
                  {},
                  {
                    defaultValue:
                      'Every edition renders inside an exact reading measure calibrated for ocular ease — precision drop caps, serif headlines, margin footnotes, and a dark mode that inverts gracefully.',
                  },
                ),
                stat: t('landing.foundation1Stat', {}, { defaultValue: 'Reading-first measure' }),
              },
              {
                icon: 'shield_person',
                title: t(
                  'landing.foundation2Title',
                  {},
                  { defaultValue: 'Sovereign Subscriber Graph' },
                ),
                body: t(
                  'landing.foundation2Body',
                  {},
                  {
                    defaultValue:
                      'You own your audience unconditionally — encrypted exports, deliverability on your own domain, and direct patron payments with zero platform lock-in.',
                  },
                ),
                stat: t('landing.foundation2Stat', {}, { defaultValue: '100% export portability' }),
              },
              {
                icon: 'do_not_disturb_on',
                title: t(
                  'landing.foundation3Title',
                  {},
                  { defaultValue: 'Zero Algorithmic Intermediaries' },
                ),
                body: t(
                  'landing.foundation3Body',
                  {},
                  {
                    defaultValue:
                      'No recommendation feeds pitting writers against peers, no ranking downgrades. Every issue delivers chronologically to inboxes and a permanent, ad-free archive.',
                  },
                ),
                stat: t(
                  'landing.foundation3Stat',
                  {},
                  { defaultValue: 'Pure chronological reach' },
                ),
              },
            ].map((f) => (
              <div
                key={f.stat}
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 8),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('surface-container-highest'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.justifyContent('between'),
                  cm.when({ on: 'hover' }).borderColor('primary-container'),
                  cm.transition('colors'),
                  cm.duration(200),
                )}
              >
                <div>
                  <div
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('sm'),
                      cm.bgColor('primary-fixed'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('primary'),
                      cm.sp('mb', 6),
                    )}
                  >
                    <span className={cm.fv5b245ffa} aria-hidden>
                      {f.icon}
                    </span>
                  </div>
                  <h3
                    className={
                      cm.textSize('lg') +
                      ' ' +
                      cm.cn(cm.fontFamily('headline'), cm.textColor('on-surface'), cm.sp('mb', 3))
                    }
                  >
                    {f.title}
                  </h3>
                  <p
                    className={
                      cm.textSize('sm') +
                      ' ' +
                      cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                        cm.sp('mb', 6),
                      )
                    }
                  >
                    {f.body}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('pt', 4),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('surface-container-highest'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.textColor('tertiary'),
                  )}
                >
                  <span className={cm.textSize('xs')}>{f.stat}</span>
                  <span className={cm.fv5b245ffa + ' ' + cm.textColor('primary')} aria-hidden>
                    check_circle
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* PUBLIC ISSUES ARCHIVE — the live "written here" showcase */}
        <section
          id="archive"
          data-mol-id="landing-archive"
          className={cm.cn(
            cm.bgColor('surface-container-low'),
            cm.sp('py', 20),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('surface-container-highest'),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.when({ from: 'md' }).sp('px', 12),
            )}
          >
            <div className={cm.cn(cm.maxW('2xl'), cm.sp('mb', 12))}>
              <span
                className={
                  cm.textSize('xs') +
                  ' ' +
                  cm.cn(
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('primary'),
                    cm.fontWeight('semibold'),
                    cm.sp('mb', 2),
                    cm.display('block'),
                  )
                }
              >
                {t('landing.archiveKicker', {}, { defaultValue: 'The Vanguard' })}
              </span>
              <h2
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.textColor('on-background'),
                  cm.sp('mb', 3),
                )}
              >
                {t('landing.archiveTitle', {}, { defaultValue: 'Latest issues' })}
              </h2>
              <p className={cm.textSize('base') + ' ' + cm.textColor('on-surface-variant')}>
                {t(
                  'landing.archiveIntro',
                  {},
                  {
                    defaultValue:
                      'Every dispatched issue lands in inboxes first, then archives here — permanent, ad-free, and readable at a humane measure.',
                  },
                )}
              </p>
            </div>
            {loadingIssues ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('common.loading', {}, { defaultValue: 'Loading...' })}
              </p>
            ) : issues.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'landing.archiveEmpty',
                  {},
                  { defaultValue: 'No published issues yet — the first one is being written.' },
                )}
              </p>
            ) : (
              <ul
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(3),
                  cm.gap(6),
                )}
              >
                {issues.map((issue) => (
                  <li key={issue.id} data-mol-id={`landing-archive-issue-${issue.id}`}>
                    <SafeLink
                      to={`/issues/${issue.id}`}
                      className={cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.sp('p', 6),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('surface-container-highest'),
                        cm.display('flex'),
                        cm.flexDirection('col'),
                        cm.justifyContent('between'),
                        cm.h('full'),
                        cm.when({ on: 'hover' }).borderColor('outline'),
                        cm.transition('colors'),
                        cm.duration(150),
                      )}
                    >
                      <div>
                        <div
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.justifyContent('between'),
                            cm.sp('mb', 4),
                            cm.gap(2),
                          )}
                        >
                          <span
                            className={
                              cm.textSize('xs') +
                              ' ' +
                              cm.cn(
                                cm.sp('px', 2.5),
                                cm.sp('py', 1),
                                cm.cornerRadius('default'),
                                cm.bgColor('surface-container'),
                                cm.textColor('tertiary'),
                              )
                            }
                          >
                            {issue.publish_at
                              ? new Date(issue.publish_at).toLocaleDateString(undefined, {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                })
                              : ''}
                          </span>
                        </div>
                        <h3
                          className={
                            cm.textSize('lg') +
                            ' ' +
                            cm.cn(
                              cm.fontFamily('headline'),
                              cm.textColor('on-surface'),
                              cm.sp('mb', 1),
                            )
                          }
                        >
                          {issue.subject}
                        </h3>
                        {issue.preview_text && (
                          <p
                            className={
                              cm.textSize('sm') +
                              ' ' +
                              cm.cn(
                                cm.textColor('on-surface-variant'),
                                cm.sp('mb', 6),
                                cm.lineHeight('relaxed'),
                                cm.lineClamp(3),
                              )
                            }
                          >
                            {issue.preview_text}
                          </p>
                        )}
                      </div>
                      <div
                        className={cm.cn(
                          cm.sp('pt', 4),
                          cm.borderWidth(undefined, 'top'),
                          cm.borderColor('surface-container-highest'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('between'),
                        )}
                      >
                        <span className={cm.textSize('xs') + ' ' + cm.textColor('tertiary')}>
                          {t('landing.readIssue', {}, { defaultValue: 'Read issue' })}
                        </span>
                        <span
                          className={
                            cm.textSize('xs') +
                            ' ' +
                            cm.cn(
                              cm.textColor('primary'),
                              cm.fontWeight('semibold'),
                              cm.display('inline-flex'),
                              cm.alignItems('center'),
                              cm.gap(1),
                            )
                          }
                        >
                          {t('common.readMore', {}, { defaultValue: 'Read' })}
                          <span className={cm.fv5b245ffa} aria-hidden>
                            arrow_forward
                          </span>
                        </span>
                      </div>
                    </SafeLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* VOICES FROM THE VANGUARD — publications written here (design:
            "Written on Dispatch" cards) */}
        <section
          data-mol-id="landing-voices"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.sp('py', 20),
          )}
        >
          <div className={cm.cn(cm.maxW('2xl'), cm.sp('mb', 12))}>
            <span
              className={
                cm.textSize('xs') +
                ' ' +
                cm.cn(
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('primary'),
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 2),
                  cm.display('block'),
                )
              }
            >
              {t('landing.voicesKicker', {}, { defaultValue: 'The Vanguard' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.textColor('on-background'),
                cm.sp('mb', 3),
              )}
            >
              {t('landing.voicesTitle', {}, { defaultValue: 'Written on Dispatch' })}
            </h2>
            <p className={cm.textSize('base') + ' ' + cm.textColor('on-surface-variant')}>
              {t(
                'landing.voicesIntro',
                {},
                {
                  defaultValue:
                    'Explore independent voices, essayists, and investigative newsletters delivering sovereign prose weekly.',
                },
              )}
            </p>
          </div>
          <ul
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(6),
            )}
          >
            {VOICES.map((v) => (
              <li
                key={v.id}
                data-mol-id={`landing-voice-${v.id}`}
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 6),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('surface-container-highest'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.justifyContent('between'),
                  cm.when({ on: 'hover' }).borderColor('outline'),
                  cm.transition('colors'),
                  cm.duration(150),
                )}
              >
                <div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('mb', 4),
                    )}
                  >
                    <span
                      className={
                        cm.textSize('xs') +
                        ' ' +
                        cm.cn(
                          cm.sp('px', 2.5),
                          cm.sp('py', 1),
                          cm.cornerRadius('default'),
                          cm.bgColor('surface-container'),
                          cm.textColor('tertiary'),
                        )
                      }
                    >
                      {t(`landing.voice.${v.id}.genre`, {}, { defaultValue: v.genre })}
                    </span>
                  </div>
                  <h3
                    className={
                      cm.textSize('lg') +
                      ' ' +
                      cm.cn(cm.fontFamily('headline'), cm.textColor('on-surface'), cm.sp('mb', 1))
                    }
                  >
                    {t(`landing.voice.${v.id}.name`, {}, { defaultValue: v.name })}
                  </h3>
                  <p
                    className={
                      cm.textSize('sm') + ' ' + cm.cn(cm.textColor('tertiary'), cm.sp('mb', 4))
                    }
                  >
                    {t(`landing.voice.${v.id}.byline`, {}, { defaultValue: v.byline })}
                  </p>
                  <blockquote
                    className={
                      cm.textSize('sm') +
                      ' ' +
                      cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                        cm.sp('mb', 6),
                        cm.italic,
                      )
                    }
                  >
                    {t(`landing.voice.${v.id}.quote`, {}, { defaultValue: v.quote })}
                  </blockquote>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('pt', 4),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('surface-container-highest'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                  )}
                >
                  <span className={cm.textSize('xs') + ' ' + cm.textColor('tertiary')}>
                    {t(`landing.voice.${v.id}.cadence`, {}, { defaultValue: v.cadence })}
                  </span>
                  <span
                    className={
                      cm.textSize('xs') +
                      ' ' +
                      cm.cn(
                        cm.textColor('primary'),
                        cm.fontWeight('semibold'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                      )
                    }
                  >
                    {t('landing.readIssue', {}, { defaultValue: 'Read issue' })}
                    <span className={cm.fv5b245ffa} aria-hidden>
                      arrow_forward
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* THE ARCHITECTURAL DIFFERENCE — integrity comparison (design:
            "Built for Integrity, Not Ad Impressions") */}
        <section
          data-mol-id="landing-integrity"
          className={cm.cn(
            cm.bgColor('surface-container-low'),
            cm.sp('py', 20),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('surface-container-highest'),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.when({ from: 'md' }).sp('px', 12),
            )}
          >
            <div className={cm.cn(cm.maxW('2xl'), cm.sp('mb', 10))}>
              <span
                className={
                  cm.textSize('xs') +
                  ' ' +
                  cm.cn(
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('primary'),
                    cm.fontWeight('semibold'),
                    cm.sp('mb', 2),
                    cm.display('block'),
                  )
                }
              >
                {t('landing.integrityKicker', {}, { defaultValue: 'The Architectural Difference' })}
              </span>
              <h2
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.textColor('on-background'),
                  cm.sp('mb', 3),
                )}
              >
                {t(
                  'landing.integrityTitle',
                  {},
                  { defaultValue: 'Built for Integrity, Not Ad Impressions' },
                )}
              </h2>
              <p className={cm.textSize('base') + ' ' + cm.textColor('on-surface-variant')}>
                {t(
                  'landing.integrityIntro',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'See how {{appName}} compares to ad-driven social newsletters and generic legacy mass-mail software.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.overflow('auto', 'x'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('surface-container-highest'),
                cm.bgColor('surface-container-lowest'),
              )}
            >
              <table className={cm.cn(cm.w('full'), cm.textAlign('left'), cm.textSize('sm'))}>
                <thead>
                  <tr
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('surface-container-highest'),
                    )}
                  >
                    <th
                      scope="col"
                      className={cm.cn(cm.sp('px', 5), cm.sp('py', 4), cm.fontWeight('medium'))}
                    >
                      {t(
                        'landing.integrity.capability',
                        {},
                        { defaultValue: 'Capability / Attribute' },
                      )}
                    </th>
                    <th
                      scope="col"
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 4),
                        cm.fontWeight('medium'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t(
                        'landing.integrity.ours',
                        { appName: APP_NAME },
                        { defaultValue: '{{appName}}' },
                      )}
                    </th>
                    <th
                      scope="col"
                      className={cm.cn(cm.sp('px', 5), cm.sp('py', 4), cm.fontWeight('medium'))}
                    >
                      {t('landing.integrity.legacy', {}, { defaultValue: 'Traditional platforms' })}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {INTEGRITY_ROWS.map((row) => (
                    <tr
                      key={row.id}
                      data-mol-id={`landing-integrity-${row.id}`}
                      className={cm.cn(
                        cm.borderWidth(undefined, 'top'),
                        cm.borderColor('surface-container-highest'),
                        cm.verticalAlign('top'),
                      )}
                    >
                      <th
                        scope="row"
                        className={cm.cn(
                          cm.sp('px', 5),
                          cm.sp('py', 4),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {t(
                          `landing.integrity.${row.id}.dimension`,
                          {},
                          { defaultValue: row.dimension },
                        )}
                      </th>
                      <td
                        className={cm.cn(
                          cm.sp('px', 5),
                          cm.sp('py', 4),
                          cm.textColor('on-surface'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.display('inline-flex'),
                            cm.alignItems('start'),
                            cm.gap(2),
                          )}
                        >
                          <span
                            className={cm.fv5b245ffa + ' ' + cm.textColor('primary')}
                            aria-hidden
                          >
                            check
                          </span>
                          <span>
                            {t(`landing.integrity.${row.id}.ours`, {}, { defaultValue: row.ours })}
                          </span>
                        </span>
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 5),
                          cm.sp('py', 4),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.display('inline-flex'),
                            cm.alignItems('start'),
                            cm.gap(2),
                          )}
                        >
                          <span
                            className={cm.fv5b245ffa + ' ' + cm.textColor('on-surface-variant')}
                            aria-hidden
                          >
                            close
                          </span>
                          <span>
                            {t(
                              `landing.integrity.${row.id}.legacy`,
                              {},
                              { defaultValue: row.legacy },
                            )}
                          </span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* TRANSPARENT ECONOMICS — the editorial tier ladder (design:
            "Predictable, Respectful Pricing") */}
        <section
          data-mol-id="landing-pricing"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.sp('py', 20),
          )}
        >
          <div className={cm.cn(cm.maxW('2xl'), cm.sp('mb', 10))}>
            <span
              className={
                cm.textSize('xs') +
                ' ' +
                cm.cn(
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('primary'),
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 2),
                  cm.display('block'),
                )
              }
            >
              {t('landing.pricingKicker', {}, { defaultValue: 'Transparent Economics' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.textColor('on-background'),
                cm.sp('mb', 3),
              )}
            >
              {t('landing.pricingTitle', {}, { defaultValue: 'Predictable, Respectful Pricing' })}
            </h2>
            <p className={cm.textSize('base') + ' ' + cm.textColor('on-surface-variant')}>
              {t(
                'landing.pricingIntro',
                {},
                {
                  defaultValue:
                    'Never pay a percentage of your intellectual labor to a venture fund.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(6),
            )}
          >
            {TIERS.map((tier) => (
              <div
                key={tier.id}
                data-mol-id={`landing-tier-${tier.id}`}
                className={
                  cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('p', 8),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.justifyContent('between'),
                    cm.transition('colors'),
                    cm.duration(200),
                  ) +
                  ' ' +
                  (tier.featured
                    ? cm.cn(cm.borderColor('primary'), cm.shadow('sm'))
                    : cm.cn(
                        cm.borderColor('surface-container-highest'),
                        cm.when({ on: 'hover' }).borderColor('primary-container'),
                      ))
                }
              >
                <div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.sp('mb', 4),
                    )}
                  >
                    <h3
                      className={
                        cm.textSize('lg') +
                        ' ' +
                        cm.cn(cm.fontFamily('headline'), cm.textColor('on-surface'))
                      }
                    >
                      {t(`landing.tier.${tier.id}.name`, {}, { defaultValue: tier.name })}
                    </h3>
                    {tier.featured && (
                      <span
                        className={
                          cm.textSize('xs') +
                          ' ' +
                          cm.cn(
                            cm.sp('px', 2.5),
                            cm.sp('py', 1),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary-fixed'),
                            cm.textColor('primary'),
                            cm.fontWeight('semibold'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('wider'),
                          )
                        }
                      >
                        {t('landing.tier.featured', {}, { defaultValue: 'Most coveted' })}
                      </span>
                    )}
                  </div>
                  <p className={cm.sp('mb', 4)}>
                    <span
                      className={
                        cm.textSize('3xl') +
                        ' ' +
                        cm.cn(cm.fontFamily('headline'), cm.textColor('on-surface'))
                      }
                    >
                      {t(`landing.tier.${tier.id}.price`, {}, { defaultValue: tier.price })}
                    </span>
                    <span className={cm.textSize('sm') + ' ' + cm.textColor('on-surface-variant')}>
                      {' '}
                      {t(`landing.tier.${tier.id}.period`, {}, { defaultValue: tier.period })}
                    </span>
                  </p>
                  <p
                    className={
                      cm.textSize('sm') +
                      ' ' +
                      cm.cn(cm.textColor('on-surface-variant'), cm.sp('mb', 6))
                    }
                  >
                    {t(`landing.tier.${tier.id}.audience`, {}, { defaultValue: tier.audience })}
                  </p>
                  <ul className={cm.cn(cm.stack(2), cm.textSize('sm'), cm.textColor('on-surface'))}>
                    {tier.perks.map((perk, i) => (
                      <li
                        key={i}
                        className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}
                      >
                        <span className={cm.fv5b245ffa + ' ' + cm.textColor('primary')} aria-hidden>
                          check_circle
                        </span>
                        {t(`landing.tier.${tier.id}.perk${i + 1}`, {}, { defaultValue: perk })}
                      </li>
                    ))}
                  </ul>
                </div>
                <SafeLink
                  data-mol-id={`landing-tier-cta-${tier.id}`}
                  to={tier.to}
                  className={cm.cn(
                    cm.flex({ justify: 'center', align: 'center' }),
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.roundedFull,
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.sp('mt', 8),
                    tier.featured
                      ? cm.cn(
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.when({ on: 'hover' }).bgColor('primary-container'),
                          cm.transition('colors'),
                        )
                      : cm.cn(
                          cm.bgColor('surface-container'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                          cm.transition('colors'),
                        ),
                  )}
                >
                  {t(`landing.tier.${tier.id}.cta`, {}, { defaultValue: tier.cta })}
                </SafeLink>
              </div>
            ))}
          </div>
        </section>

        {/* FINAL CONVERSION — the subscribe form, framed as the design's
            migration-assurance card */}
        <section
          id="start"
          data-mol-id="landing-start"
          className={cm.cn(
            cm.maxW('4xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.sp('py', 20),
            cm.when({ from: 'md' }).sp('py', 28),
            cm.textAlign('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.sp('p', 8),
              cm.when({ from: 'md' }).sp('p', 14),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('surface-container-highest'),
              cm.shadow('sm'),
            )}
          >
            <span
              className={
                cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1.5)) +
                ' ' +
                cm.textSize('xs') +
                ' ' +
                cm.cn(
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('primary'),
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 4),
                )
              }
            >
              <span className={cm.fv5b245ffa} aria-hidden>
                history_edu
              </span>
              {t('landing.startKicker', {}, { defaultValue: 'Subscribe in ten seconds' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('2xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.textColor('on-background'),
                cm.sp('mb', 4),
              )}
            >
              {t(
                'landing.startTitle',
                {},
                { defaultValue: 'Ready to own your audience and write with clarity?' },
              )}
            </h2>
            <p
              className={
                cm.textSize('base') +
                ' ' +
                cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                  cm.sp('mx', 'auto'),
                  cm.sp('mb', 8),
                )
              }
            >
              {t(
                'landing.startBody',
                {},
                {
                  defaultValue:
                    'Join readers getting every new dispatch directly — the quietest, most principled newsletter engine on the web.',
                },
              )}
            </p>
            {subscribed ? (
              <p
                id="landing-subscribed"
                data-mol-id="landing-subscribed"
                role="status"
                className={cm.cn(
                  cm.sp('mt', 8),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.roundedFull,
                  cm.display('inline-block'),
                  cm.bgColor('primary-fixed'),
                  cm.textColor('primary'),
                  cm.fontWeight('semibold'),
                )}
              >
                {t(
                  'landing.subscribed',
                  {},
                  { defaultValue: "You're on the list — see you Friday." },
                )}
              </p>
            ) : (
              <form
                data-mol-id="landing-subscribe-form"
                className={cm.cn(
                  cm.maxW('md'),
                  cm.sp('mx', 'auto'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.gap(2),
                  cm.sp('mb', 4),
                )}
                onSubmit={(e) => void handleSubscribe(e)}
              >
                <label className={cm.srOnly} htmlFor="landing-subscribe-email">
                  {t('landing.emailLabel', {}, { defaultValue: 'Email address' })}
                </label>
                <input
                  id="landing-subscribe-email"
                  type="email"
                  required
                  data-mol-id="landing-subscribe-email"
                  className={cm.cn(
                    cm.flex1,
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.textSize('sm'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('surface-container-highest'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).borderColor('primary-container'),
                    cm.outline('none'),
                    cm.transition('all'),
                  )}
                  placeholder={t(
                    'landing.emailPlaceholder',
                    {},
                    { defaultValue: 'you@example.com' },
                  )}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <button
                  type="submit"
                  id="landing-subscribe-submit"
                  data-mol-id="landing-subscribe-submit"
                  disabled={subscribing || !email.trim()}
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.bgColor('primary-container'),
                    cm.when({ on: 'hover' }).bgColor('primary'),
                    cm.textColor('on-primary-container'),
                    cm.transition('colors'),
                    cm.whiteSpace('nowrap'),
                    cm.shadow('sm'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {subscribing
                    ? t('common.subscribing', {}, { defaultValue: 'Subscribing…' })
                    : t('landing.subscribe', {}, { defaultValue: 'Subscribe' })}
                </button>
              </form>
            )}
            {subscribeError && (
              <p
                role="alert"
                className={cm.cn(cm.textSize('sm'), cm.sp('mt', 3), cm.textColor('error'))}
              >
                {subscribeError}
              </p>
            )}
            <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 4), cm.textColor('tertiary'))}>
              {t(
                'landing.startMicrocopy',
                {},
                {
                  defaultValue:
                    'One-click unsubscribe, always. Your address is never sold or shared.',
                },
              )}
            </p>
          </div>
        </section>
      </main>
      <LandingFooter />
    </>
  )
}

export default Landing
export { Landing, Landing as LandingPage }
