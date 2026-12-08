import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { KpiStatCard } from '../components/KpiStatCard.js'
import { LandingFooter } from '../components/LandingFooter.js'
import { LandingTopNavBar } from '../components/LandingTopNavBar.js'
import { NpsDistributionBar } from '../components/NpsDistributionBar.js'
import { ResponsesHeroCard } from '../components/ResponsesHeroCard.js'

const SAMPLE_NPS_COUNTS = [2, 1, 1, 3, 5, 8, 12, 18, 24, 32, 40]

// Mirrors api/src/tiers.ts (getPricingTiers + FREE/PRO/TEAM_LIMITS) exactly —
// keep prices + limits in sync with the API so Landing and /settings agree.
interface PricingPlan {
  key: string
  nameKey: string
  name: string
  price: string
  yearlyKey?: string
  yearly?: string
  featureKeys: Array<{ key: string; text: string }>
  ctaKey: string
  cta: string
  highlighted: boolean
}

const PRICING_PLANS: PricingPlan[] = [
  {
    key: 'free',
    nameKey: 'landing.pricing.free.name',
    name: 'Free',
    price: '$0',
    featureKeys: [
      { key: 'landing.pricing.free.f1', text: 'Up to 5 surveys' },
      { key: 'landing.pricing.free.f2', text: '5 questions & 5 responses per survey' },
      { key: 'landing.pricing.free.f3', text: '90-day response retention' },
    ],
    ctaKey: 'landing.pricing.free.cta',
    cta: 'Start free',
    highlighted: false,
  },
  {
    key: 'pro',
    nameKey: 'landing.pricing.pro.name',
    name: 'Pro',
    price: '$15',
    yearlyKey: 'landing.pricing.pro.yearly',
    yearly: 'or $150/yr',
    featureKeys: [
      { key: 'landing.pricing.pro.f1', text: 'Up to 500 surveys' },
      { key: 'landing.pricing.pro.f2', text: '500 questions & 500 responses per survey' },
      { key: 'landing.pricing.pro.f3', text: 'CSV export & advanced analytics' },
      { key: 'landing.pricing.pro.f4', text: '1-year response retention' },
    ],
    ctaKey: 'landing.pricing.pro.cta',
    cta: 'Start free trial',
    highlighted: true,
  },
  {
    key: 'team',
    nameKey: 'landing.pricing.team.name',
    name: 'Team',
    price: '$49',
    yearlyKey: 'landing.pricing.team.yearly',
    yearly: 'or $490/yr',
    featureKeys: [
      { key: 'landing.pricing.team.f1', text: 'Unlimited surveys, questions & responses' },
      { key: 'landing.pricing.team.f2', text: 'CSV export & advanced analytics' },
      { key: 'landing.pricing.team.f3', text: 'Unlimited response retention' },
    ],
    ctaKey: 'landing.pricing.team.cta',
    cta: 'Start free trial',
    highlighted: false,
  },
]

/** Splits the headline so the last word gets the design's gradient treatment
 * ("Every voice," + "amplified."). Works for any locale's translation. */
function splitHeadlineAccent(title: string): { lead: string; accent: string } {
  // Prefer the full trailing phrase after the last comma ("Every second," +
  // "accounted for."); fall back to the final word.
  const comma = title.lastIndexOf(',')
  if (comma >= 0 && comma < title.length - 1) {
    return { lead: title.slice(0, comma + 1), accent: title.slice(comma + 1).trim() }
  }
  const idx = title.lastIndexOf(' ')
  if (idx <= 0) return { lead: title, accent: '' }
  return { lead: title.slice(0, idx), accent: title.slice(idx + 1) }
}

/**
 * The design's "Eloquent Void" hero mockup — a single conversational survey
 * question card (progress whisper, question, asymmetric options, controls).
 * Purely decorative: role="img" so screen readers get one label, not a fake
 * form.
 */
function SurveyCardMockup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const options = [
    {
      key: 'o1',
      label: t('landing.mockup.option1', {}, { defaultValue: 'It’s incredibly intuitive' }),
      selected: false,
    },
    {
      key: 'o2',
      label: t('landing.mockup.option2', {}, { defaultValue: 'Powerful, but needs learning' }),
      selected: true,
    },
    {
      key: 'o3',
      label: t('landing.mockup.option3', {}, { defaultValue: 'A bit overwhelming' }),
      selected: false,
    },
  ]
  return (
    <div
      role="img"
      aria-label={t(
        'landing.mockup.label',
        {},
        { defaultValue: 'Preview of a conversational survey question' },
      )}
      data-testid="landing-mockup"
      className={cm.cn(
        'ambient-shadow',
        cm.position('relative'),
        cm.w('full'),
        cm.maxW('md'),
        cm.cornerRadius({ px: 24 }),
        cm.bgColor('surface-container-lowest', 90),
        cm.sp('p', 8),
        cm.backdropBlur('md'),
      )}
    >
      {/* Progress whisper */}
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0, 'x'),
          cm.offset('top', 0),
          cm.h(1),
          cm.overflow('hidden'),
          cm.cornerRadius({ px: 24 }, 'top'),
          cm.bgColor('surface-container-high'),
        )}
      >
        <div className={cm.cn(cm.h('full'), cm.w('1/3'), cm.bgColor('tertiary'))} />
      </div>
      <div className={cm.cn(cm.spaceBetween(6, 'vertical'), cm.sp('pt', 4))}>
        <div className={cm.spaceBetween(3, 'vertical')}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('landing.mockup.progress', {}, { defaultValue: 'Question 2 of 6' })}
          </span>
          <h3
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('semibold'),
              cm.lineHeight('tight'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'landing.mockup.question',
              {},
              { defaultValue: 'How would you describe the feeling of using our product?' },
            )}
          </h3>
        </div>
        {/* Options — the selected middle row carries the ghost border */}
        <div className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.sp('pl', 4))}>
          {options.map((option) => (
            <div
              key={option.key}
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.cornerRadius('xl'),
                cm.sp('p', 4),
                option.selected
                  ? cm.cn(
                      cm.borderWidth(2),
                      cm.borderColor('primary', undefined, 25),
                      cm.bgColor('surface-container-lowest'),
                    )
                  : cm.bgColor('surface-container-low'),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.display('flex'),
                  cm.h(5),
                  cm.w(5),
                  cm.flexShrink(0),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(2),
                  option.selected
                    ? cm.cn(cm.borderColor('primary'), cm.bgColor('primary'))
                    : cm.cn(cm.borderColor('outline-variant'), cm.bgColor('surface')),
                )}
              >
                {option.selected && (
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.h(2),
                      cm.w(2),
                      cm.cornerRadius('full'),
                      cm.bgColor('on-primary'),
                    )}
                  />
                )}
              </span>
              <span
                className={cm.cn(
                  cm.sp('ml', 4),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  option.selected ? cm.textColor('primary') : cm.textColor('on-surface'),
                )}
              >
                {option.label}
              </span>
              {option.selected && (
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.sp('ml', 'auto'), cm.textColor('primary'))}
                  style={{ fontSize: 20 }}
                  aria-hidden="true"
                >
                  check_circle
                </span>
              )}
            </div>
          ))}
        </div>
        {/* Controls */}
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.sp('pt', 2),
          )}
        >
          <span
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
              keyboard_backspace
            </span>
            {t('common.back', {}, { defaultValue: 'Back' })}
          </span>
          <span
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container-highest'),
              cm.sp('px', 6),
              cm.sp('py', 2.5),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('common.continue', {}, { defaultValue: 'Continue' })}
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
              arrow_forward
            </span>
          </span>
        </div>
      </div>
    </div>
  )
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const headline = splitHeadlineAccent(t('landing.hero.title', {}, { defaultValue: APP_TAGLINE }))

  return (
    <div className={cm.cn(cm.minH('screen'), cm.bgColor('background'), cm.textColor('on-surface'))}>
      <LandingTopNavBar variant="fixed" />

      <main
        className={cm.cn(cm.sp('pt', 24), cm.sp('pb', 24), cm.when({ from: 'lg' }).sp('pt', 32))}
      >
        {/* Hero — the conversational entry: copy left, survey-card mockup right */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.sp('mx', 'auto'),
            cm.w('full'),
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('pb', 24),
            cm.sp('pt', 16),
            cm.when({ from: 'lg' }).sp('px', 8),
            cm.when({ from: 'lg' }).sp('pt', 20),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.alignItems('center'),
              cm.gap(16),
              cm.when({ from: 'lg' }).gridColumns(2),
            )}
          >
            <div className={cm.cn(cm.zIndex(10), cm.spaceBetween(8, 'vertical'))}>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.w('fit'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface-container-low'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.letterSpacing('wide'),
                  cm.textColor('primary'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.h(2),
                    cm.w(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('tertiary'),
                  )}
                />
                {/* Badge copy is load-bearing: e2e/root.spec.ts 'hero badge and
                    tagline are rendered' asserts /surveys.*nps.*feedback|nps at
                    scale/i against the landing — keep the wording matching. */}
                {t(
                  'landing.hero.badge',
                  {},
                  { defaultValue: 'Surveys, NPS & feedback in one place' },
                )}
              </div>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.fontWeight('bold'),
                  cm.lineHeight({ ratio: 1.1 }),
                  cm.letterSpacing('tight'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                )}
              >
                {headline.lead}
                {headline.accent && (
                  <>
                    <br />
                    <span
                      className={cm.cn(
                        cm.gradientDirection('br'),
                        cm.gradientFrom('primary'),
                        cm.gradientTo('secondary'),
                        cm.bgClip('text'),
                        cm.textColor('transparent'),
                      )}
                    >
                      {headline.accent}
                    </span>
                  </>
                )}
              </h1>
              <p
                className={cm.cn(
                  cm.maxW('lg'),
                  cm.textSize('xl'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.hero.subtitle',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'Turn data collection into a dialogue. {{app}} creates surveys that feel like a conversation, not a form — deeper insights, higher completion rates.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(4),
                  cm.sp('pt', 4),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                )}
              >
                <Link
                  to="/signup"
                  data-mol-id="landing-hero-cta"
                  className={cm.cn(
                    'ambient-shadow',
                    cm.w('fit'),
                    cm.cornerRadius('xl'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('secondary'),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-primary'),
                    cm.transition('opacity'),
                    cm.when({ on: 'hover' }).opacity(90),
                  )}
                >
                  {t('landing.hero.ctaPrimary', {}, { defaultValue: 'Start a dialogue' })}
                </Link>
                <a
                  href="#product"
                  className={cm.cn(
                    cm.w('fit'),
                    cm.cornerRadius('xl'),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  )}
                >
                  {t('landing.hero.ctaSecondary', {}, { defaultValue: 'See how it works' })}
                </a>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.when({ from: 'lg' }).h({ px: 600 }),
              )}
            >
              {/* Background decorative shape */}
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.zIndex(-10),
                  cm.rotate(3),
                  cm.scale(105),
                  cm.cornerRadius({ px: 40 }),
                  cm.bgColor('primary-fixed-dim', 20),
                )}
              />
              <SurveyCardMockup />
            </div>
          </div>
        </section>

        <section id="product" className={cm.cn(cm.maxW('6xl'), cm.mxAuto, cm.sp('px', 6))}>
          <ResponsesHeroCard
            responsesThisWeek={3214}
            changeLabel={t('landing.preview.heroChange', {}, { defaultValue: '+18% vs last week' })}
            npsAverage={62}
            avgCompletion={t('landing.preview.completion', {}, { defaultValue: '2m 41s' })}
          />
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 4 }),
              cm.sp('mt', 6),
              cm.when({ from: 'sm' }).gridColumns(3),
            )}
          >
            <KpiStatCard
              label={t('landing.preview.kpiActive', {}, { defaultValue: 'Active surveys' })}
              value="14"
              trend={t(
                'landing.preview.kpiActiveTrend',
                {},
                { defaultValue: '3 launched this week' },
              )}
              icon="poll"
              accent="primary"
              trendTone="up"
            />
            <KpiStatCard
              label={t('landing.preview.kpiCompletion', {}, { defaultValue: 'Completion rate' })}
              value="76%"
              trend={t('landing.preview.kpiCompletionTrend', {}, { defaultValue: '+4 pts vs Q3' })}
              icon="task_alt"
              accent="success"
              trendTone="up"
            />
            <KpiStatCard
              label={t('landing.preview.kpiPromoter', {}, { defaultValue: 'Promoter share' })}
              value="71%"
              trend={t(
                'landing.preview.kpiPromoterTrend',
                {},
                { defaultValue: 'Detractors trending down' },
              )}
              icon="thumb_up"
              accent="secondary"
              trendTone="up"
            />
          </div>
        </section>

        <section
          id="templates"
          className={cm.cn(
            cm.maxW('5xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pt', 20),
            cm.sp('pb', 20),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 6 }),
              cm.sp('p', 8),
              'ambient-shadow',
              cm.cornerRadius({ px: 24 }),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
            )}
          >
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.h(2),
                    cm.w(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('tertiary'),
                  )}
                />
                {t('landing.sample.eyebrow', {}, { defaultValue: 'NPS at a glance' })}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'landing.sample.title',
                  {},
                  { defaultValue: 'Detractors, passives, promoters — instantly readable.' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                )}
              >
                {t(
                  'landing.sample.description',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'Live distribution of 146 sample responses, scored 0 to 10. {{app}} shades each cell so you spot the shift the moment it happens.',
                  },
                )}
              </p>
            </div>
            <NpsDistributionBar counts={SAMPLE_NPS_COUNTS} />
          </div>
        </section>

        <section
          id="pricing"
          className={cm.cn(cm.maxW('6xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('pb', 24))}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 2 }),
              cm.sp('mb', 10),
              cm.textAlign('center'),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.pricing.eyebrow', {}, { defaultValue: 'Pricing' })}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.pricing.title', {}, { defaultValue: 'Start free, scale when you do.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.maxW('xl'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.pricing.subtitle',
                {},
                {
                  defaultValue:
                    'Every plan includes the survey builder, public share links, and NPS analytics. No credit card required to start.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 6 }),
              cm.when({ from: 'sm' }).gridColumns(3),
              cm.alignItems('start'),
            )}
          >
            {PRICING_PLANS.map((plan) => (
              <div
                key={plan.key}
                data-testid={`pricing-plan-${plan.key}`}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 5 }),
                  cm.sp('p', 8),
                  cm.h('full'),
                  cm.cornerRadius({ px: 24 }),
                  cm.bgColor('surface'),
                  cm.transition('all'),
                  plan.highlighted
                    ? cm.cn('ambient-shadow', cm.borderWidth(2), cm.borderColor('primary'))
                    : cm.cn(cm.borderWidth(), cm.borderColor('outline-variant')),
                )}
              >
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
                  <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 2 }))}>
                    <span
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(plan.nameKey, {}, { defaultValue: plan.name })}
                    </span>
                    {plan.highlighted && (
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.fontWeight('bold'),
                          cm.roundedFull,
                          cm.bgColor('primary-fixed'),
                          cm.sp('py', 1),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('primary'),
                        )}
                      >
                        {t('landing.pricing.popular', {}, { defaultValue: 'Most popular' })}
                      </span>
                    )}
                  </div>
                  <div className={cm.cn(cm.flex({ align: 'baseline', gap: 1 }))}>
                    <span
                      className={cm.cn(
                        cm.textSize('4xl'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {plan.price}
                    </span>
                    <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t('landing.pricing.perMonth', {}, { defaultValue: '/mo' })}
                    </span>
                  </div>
                  {plan.yearly && plan.yearlyKey && (
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(plan.yearlyKey, {}, { defaultValue: plan.yearly })}
                    </span>
                  )}
                </div>
                <ul className={cm.cn(cm.flex({ direction: 'col', gap: 3 }), cm.flex1)}>
                  {plan.featureKeys.map((feature) => (
                    <li key={feature.key} className={cm.cn(cm.flex({ align: 'start', gap: 2 }))}>
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                        style={{ fontSize: 18 }}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      <span
                        className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                      >
                        {t(feature.key, {}, { defaultValue: feature.text })}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/signup"
                  data-testid={`pricing-cta-${plan.key}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.transition('all'),
                    plan.highlighted
                      ? cm.cn(
                          cm.gradientDirection('br'),
                          cm.gradientFrom('primary'),
                          cm.gradientTo('secondary'),
                          cm.textColor('on-primary'),
                          cm.shadow('md'),
                          cm.when({ on: 'hover' }).opacity(90),
                        )
                      : cm.cn(
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        ),
                  )}
                >
                  {t(plan.ctaKey, {}, { defaultValue: plan.cta })}
                </Link>
              </div>
            ))}
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  )
}

export default Landing
