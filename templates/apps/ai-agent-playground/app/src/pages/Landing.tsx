// Pattern source: bespoke per Neuron DESIGN.md (Stitch design language).
// Public landing — terminal hero, social-proof band, illustrated features,
// live demo split, pricing tiers.
import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'

type Cm = ReturnType<typeof getClassMap>

type FeatureIll = 'nodes' | 'trace' | 'registry'

interface Feature {
  ill: FeatureIll
  hoverBorder: string
  titleKey: string
  defaultTitle: string
  bodyKey: string
  defaultBody: string
}

interface Segment {
  key: string
  defaultValue: string
  tone?: string
  chip?: boolean
}

interface LogLine {
  time: string
  segments: Segment[]
}

interface CodeLine {
  segments: Segment[]
}

interface Perk {
  key: string
  defaultValue: string
}

interface Tier {
  id: string
  nameKey: string
  defaultName: string
  priceKey: string
  defaultPrice: string
  periodKey: string
  defaultPeriod: string
  popular: boolean
  perkTone: string
  perks: Perk[]
  ctaKey: string
  defaultCta: string
}

const FEATURES: Feature[] = [
  {
    ill: 'nodes',
    get hoverBorder() {
      return getClassMap().when({ on: 'hover' }).borderColor('brand-cyan', undefined, 30)
    },
    titleKey: 'landing.feature1Title',
    defaultTitle: 'Compose every loop',
    bodyKey: 'landing.feature1Body',
    defaultBody:
      'A visual agent builder for mapping complex logic flows: drag prompts, tools, and providers onto one canvas that compiles to deterministic agent graphs — swap models without touching downstream contracts.',
  },
  {
    ill: 'registry',
    get hoverBorder() {
      return getClassMap().when({ on: 'hover' }).borderColor('brand-purple', undefined, 30)
    },
    titleKey: 'landing.feature2Title',
    defaultTitle: 'Watch every step',
    bodyKey: 'landing.feature2Body',
    defaultBody:
      'A typed tool registry for custom functions and third-party integrations. Trace tool calls, token spend, and latency live — inspect failures with a full execution log instead of a stack trace.',
  },
  {
    ill: 'trace',
    get hoverBorder() {
      return getClassMap().when({ on: 'hover' }).borderColor('brand-orange', undefined, 30)
    },
    titleKey: 'landing.feature3Title',
    defaultTitle: 'Ship with evidence',
    bodyKey: 'landing.feature3Body',
    defaultBody:
      'Datasets, regression runs, and deployment gates ride alongside your agents — promote when the trace is green.',
  },
]

const TRUSTED_BY: Perk[] = [
  { key: 'landing.trust.logo1', defaultValue: 'Acme Corp' },
  { key: 'landing.trust.logo2', defaultValue: 'Globex' },
  { key: 'landing.trust.logo3', defaultValue: 'Soylent' },
  { key: 'landing.trust.logo4', defaultValue: 'Initech' },
  { key: 'landing.trust.logo5', defaultValue: 'Umbrella' },
  { key: 'landing.trust.logo6', defaultValue: 'Massive Dynamic' },
]

const TIERS: Tier[] = [
  {
    id: 'hobby',
    nameKey: 'landing.tier.hobby.name',
    defaultName: 'Hobby',
    priceKey: 'landing.tier.hobby.price',
    defaultPrice: 'Free',
    periodKey: 'landing.tier.perthousand',
    defaultPeriod: '/mo',
    popular: false,
    get perkTone() {
      return getClassMap().textColor('brand-cyan')
    },
    perks: [
      { key: 'landing.tier.hobby.perk1', defaultValue: '1,000 requests / mo' },
      { key: 'landing.tier.hobby.perk2', defaultValue: 'Community support' },
      { key: 'landing.tier.hobby.perk3', defaultValue: '5 active agents' },
    ],
    ctaKey: 'landing.tier.hobby.cta',
    defaultCta: 'Get started',
  },
  {
    id: 'pro',
    nameKey: 'landing.tier.pro.name',
    defaultName: 'Pro',
    priceKey: 'landing.tier.pro.price',
    defaultPrice: '$39',
    periodKey: 'landing.tier.perthousand',
    defaultPeriod: '/mo',
    popular: true,
    get perkTone() {
      return getClassMap().textColor('brand-orange')
    },
    perks: [
      { key: 'landing.tier.pro.perk1', defaultValue: '100,000 requests / mo' },
      { key: 'landing.tier.pro.perk2', defaultValue: 'Priority support' },
      { key: 'landing.tier.pro.perk3', defaultValue: 'Unlimited agents' },
      { key: 'landing.tier.pro.perk4', defaultValue: 'Advanced execution traces' },
    ],
    ctaKey: 'landing.tier.pro.cta',
    defaultCta: 'Upgrade to Pro',
  },
  {
    id: 'team',
    nameKey: 'landing.tier.team.name',
    defaultName: 'Team',
    priceKey: 'landing.tier.team.price',
    defaultPrice: '$99',
    periodKey: 'landing.tier.perthousand',
    defaultPeriod: '/mo',
    popular: false,
    get perkTone() {
      return getClassMap().textColor('brand-cyan')
    },
    perks: [
      { key: 'landing.tier.team.perk1', defaultValue: '1M requests / mo' },
      { key: 'landing.tier.team.perk2', defaultValue: 'Shared workspaces' },
      { key: 'landing.tier.team.perk3', defaultValue: 'SSO integration' },
    ],
    ctaKey: 'landing.tier.team.cta',
    defaultCta: 'Contact sales',
  },
]

const LOG_LINES: LogLine[] = [
  {
    time: '[14:02:11]',
    segments: [
      {
        key: 'landing.log.line1',
        defaultValue: 'Initializing agent environment...',
        get tone() {
          return getClassMap().textColor('brand-cyan')
        },
      },
    ],
  },
  {
    time: '[14:02:12]',
    segments: [
      { key: 'landing.log.line2a', defaultValue: 'Connecting to Anthropic API... ' },
      {
        key: 'landing.log.line2b',
        defaultValue: 'SUCCESS',
        get tone() {
          return getClassMap().textColor('brand-green')
        },
      },
    ],
  },
  {
    time: '[14:02:13]',
    segments: [{ key: 'landing.log.line3', defaultValue: 'Evaluating query intentions...' }],
  },
  {
    time: '[14:02:13]',
    segments: [
      {
        key: 'landing.log.line4a',
        defaultValue: '→ Tool Call: ',
        get tone() {
          return getClassMap().textColor('brand-purple')
        },
      },
      {
        key: 'landing.log.line4b',
        defaultValue: 'web-search',
        get tone() {
          return getClassMap().textColor('tertiary')
        },
        chip: true,
      },
      {
        key: 'landing.log.line4c',
        defaultValue: ' (query: "latest developments in AI alignment")',
        get tone() {
          return getClassMap().textColor('brand-purple')
        },
      },
    ],
  },
  {
    time: '[14:02:15]',
    segments: [{ key: 'landing.log.line5', defaultValue: 'Parsing 3 search results...' }],
  },
  {
    time: '[14:02:16]',
    segments: [
      { key: 'landing.log.line6a', defaultValue: 'Synthesizing final response... ' },
      {
        key: 'landing.log.line6b',
        defaultValue: 'STREAMING',
        get tone() {
          return getClassMap().textColor('brand-green')
        },
      },
    ],
  },
]

const CODE_LINES: CodeLine[] = [
  {
    segments: [
      {
        key: 'landing.demo.kwImport',
        defaultValue: 'import',
        get tone() {
          return getClassMap().textColor('brand-purple')
        },
      },
      { key: 'landing.demo.ws', defaultValue: ' { Agent } ' },
      {
        key: 'landing.demo.kwFrom',
        defaultValue: 'from',
        get tone() {
          return getClassMap().textColor('brand-purple')
        },
      },
      {
        key: 'landing.demo.impSource',
        defaultValue: " '@neuron/core';",
        get tone() {
          return getClassMap().textColor('brand-green')
        },
      },
    ],
  },
  { segments: [{ key: 'landing.demo.blank', defaultValue: ' ' }] },
  {
    segments: [
      {
        key: 'landing.demo.kwConst',
        defaultValue: 'const',
        get tone() {
          return getClassMap().textColor('brand-purple')
        },
      },
      { key: 'landing.demo.agentDecl', defaultValue: ' researcher = ' },
      {
        key: 'landing.demo.kwNew',
        defaultValue: 'new',
        get tone() {
          return getClassMap().textColor('brand-purple')
        },
      },
      {
        key: 'landing.demo.agentCtor',
        defaultValue: ' Agent({',
        get tone() {
          return getClassMap().textColor('brand-purple')
        },
      },
    ],
  },
  {
    segments: [
      {
        key: 'landing.demo.propName',
        defaultValue: '  name: ',
        get tone() {
          return getClassMap().textColor('brand-cyan')
        },
      },
      {
        key: 'landing.demo.valName',
        defaultValue: "'DeepResearcher',",
        get tone() {
          return getClassMap().textColor('brand-green')
        },
      },
    ],
  },
  {
    segments: [
      {
        key: 'landing.demo.propModel',
        defaultValue: '  model: ',
        get tone() {
          return getClassMap().textColor('brand-cyan')
        },
      },
      {
        key: 'landing.demo.valModel',
        defaultValue: "'claude-3-opus',",
        get tone() {
          return getClassMap().textColor('brand-green')
        },
      },
    ],
  },
  {
    segments: [
      {
        key: 'landing.demo.propPrompt',
        defaultValue: '  systemPrompt: ',
        get tone() {
          return getClassMap().textColor('brand-cyan')
        },
      },
      {
        key: 'landing.demo.valPrompt',
        defaultValue: '`You are a meticulous research assistant.',
        get tone() {
          return getClassMap().textColor('brand-orange')
        },
      },
    ],
  },
  {
    segments: [
      {
        key: 'landing.demo.valPrompt2',
        defaultValue: 'Always verify facts using the web-search tool before answering.`',
        get tone() {
          return getClassMap().textColor('brand-orange')
        },
      },
    ],
  },
  {
    segments: [
      {
        key: 'landing.demo.propTools',
        defaultValue: '  tools: ',
        get tone() {
          return getClassMap().textColor('brand-cyan')
        },
      },
      {
        key: 'landing.demo.valTools',
        defaultValue: '[webSearch, summarizeDoc],',
        get tone() {
          return getClassMap().textColor('brand-cyan')
        },
      },
    ],
  },
  {
    segments: [
      {
        key: 'landing.demo.propSteps',
        defaultValue: '  maxSteps: ',
        get tone() {
          return getClassMap().textColor('brand-cyan')
        },
      },
      {
        key: 'landing.demo.valSteps',
        defaultValue: '10',
        get tone() {
          return getClassMap().textColor('brand-purple')
        },
      },
    ],
  },
  {
    segments: [
      {
        key: 'landing.demo.close',
        defaultValue: '});',
        get tone() {
          return getClassMap().textColor('brand-purple')
        },
      },
    ],
  },
  { segments: [{ key: 'landing.demo.blank2', defaultValue: ' ' }] },
  {
    segments: [
      {
        key: 'landing.demo.kwAwait',
        defaultValue: 'await',
        get tone() {
          return getClassMap().textColor('brand-purple')
        },
      },
      { key: 'landing.demo.runCall', defaultValue: ' researcher.run(' },
      {
        key: 'landing.demo.runArg',
        defaultValue: '"Analyze Q3 market trends"',
        get tone() {
          return getClassMap().textColor('brand-green')
        },
      },
      { key: 'landing.demo.runEnd', defaultValue: ');' },
    ],
  },
]

const TIMELINE: Array<{
  id: string
  icon: string
  ring: string
  iconTone: string
  titleKey: string
  defaultTitle: string
  titleTone?: string
  detailKey: string
  defaultDetail: string
  detailTone?: string
  pulse?: boolean
}> = [
  {
    id: 'input',
    icon: 'check',
    get ring() {
      return getClassMap().borderColor('brand-green')
    },
    get iconTone() {
      return getClassMap().textColor('brand-green')
    },
    titleKey: 'landing.timeline.inputTitle',
    defaultTitle: 'User input received',
    detailKey: 'landing.timeline.inputDetail',
    defaultDetail: '"Analyze Q3 market trends"',
  },
  {
    id: 'tool',
    icon: 'build',
    get ring() {
      return getClassMap().borderColor('brand-purple')
    },
    get iconTone() {
      return getClassMap().textColor('brand-purple')
    },
    titleKey: 'landing.timeline.toolTitle',
    defaultTitle: 'Tool executing: webSearch',
    get titleTone() {
      return getClassMap().textColor('secondary')
    },
    detailKey: 'landing.timeline.toolDetail',
    defaultDetail: 'Querying: "Q3 2026 economic market trends analysis"',
  },
  {
    id: 'inference',
    icon: '',
    get ring() {
      return getClassMap().borderColor('brand-orange')
    },
    get iconTone() {
      return getClassMap().bgColor('brand-orange')
    },
    titleKey: 'landing.timeline.inferenceTitle',
    defaultTitle: 'Model inference',
    get titleTone() {
      return getClassMap().textColor('brand-orange')
    },
    detailKey: 'landing.timeline.inferenceDetail',
    defaultDetail: 'Synthesizing 5 document sources...',
    get detailTone() {
      return getClassMap().opacity(70)
    },
    pulse: true,
  },
]

function FeatureIllustration({ ill }: { ill: FeatureIll }) {
  const cm = getClassMap()
  if (ill === 'nodes') {
    return (
      <div
        className={cm.cn(
          cm.h(40),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('lg'),
          cm.sp('mb', 6),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 10),
          cm.sp('p', 4),
          cm.position('relative'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
        )}
      >
        <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
          <div
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.bgColor('surface-container'),
              cm.cornerRadius('default'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('brand-cyan'), cm.textSize('sm'))}
            >
              api
            </span>
          </div>
          <div className={cm.cn(cm.w(8), cm.h('px'), cm.bgColor('outline-variant', 30))} />
          <div
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.bgColor('surface-container'),
              cm.cornerRadius('default'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('brand-purple'), cm.textSize('sm'))}
            >
              functions
            </span>
          </div>
          <div className={cm.cn(cm.w(8), cm.h('px'), cm.bgColor('outline-variant', 30))} />
          <div
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.bgColor('surface-container'),
              cm.cornerRadius('default'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('brand-green'), cm.textSize('sm'))}
            >
              check
            </span>
          </div>
        </div>
      </div>
    )
  }
  if (ill === 'registry') {
    return (
      <div
        className={cm.cn(
          cm.h(40),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('lg'),
          cm.sp('mb', 6),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 10),
          cm.sp('p', 4),
          cm.position('relative'),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.justifyContent('center'),
        )}
      >
        <div
          className={cm.cn(
            cm.spaceBetween(2, 'vertical'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
          )}
        >
          <div
            className={cm.cn(
              cm.bgColor('surface-container'),
              cm.sp('p', 2),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
              cm.display('flex'),
              cm.justifyContent('between'),
            )}
          >
            <span className={cm.textColor('brand-cyan')}>web_search</span>
            <span className={cm.textColor('on-surface-variant')}>v1.2.0</span>
          </div>
          <div
            className={cm.cn(
              cm.bgColor('surface-container'),
              cm.sp('p', 2),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
              cm.display('flex'),
              cm.justifyContent('between'),
            )}
          >
            <span className={cm.textColor('on-surface-variant')}>read_file</span>
            <span className={cm.textColor('on-surface-variant')}>v2.0.1</span>
          </div>
          <div
            className={cm.cn(
              cm.bgColor('surface-container'),
              cm.sp('p', 2),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
              cm.display('flex'),
              cm.justifyContent('between'),
            )}
          >
            <span className={cm.textColor('tertiary')}>execute_sql</span>
            <span className={cm.textColor('tertiary')}>v0.9.beta</span>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div
      className={cm.cn(
        cm.h(40),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('lg'),
        cm.sp('mb', 6),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.sp('p', 4),
        cm.position('relative'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.justifyContent('center'),
      )}
    >
      <div className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(3), cm.sp('mb', 3))}>
        <div
          className={cm.cn(
            cm.w(2),
            cm.h(2),
            cm.cornerRadius('full'),
            cm.bgColor('brand-green'),
            cm.sp('mt', 1),
          )}
        />
        <div
          className={cm.cn(
            cm.flexGrow(),
            cm.bgColor('surface-container'),
            cm.h(8),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
          )}
        />
      </div>
      <div className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(3), cm.sp('mb', 3))}>
        <div
          className={cm.cn(
            cm.w(2),
            cm.h(2),
            cm.cornerRadius('full'),
            cm.bgColor('brand-purple'),
            cm.sp('mt', 1),
          )}
        />
        <div
          className={cm.cn(
            cm.flexGrow(),
            cm.bgColor('surface-container'),
            cm.h(12),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
          )}
        />
      </div>
      <div className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(3))}>
        <div
          className={cm.cn(
            cm.w(2),
            cm.h(2),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('brand-orange'),
            cm.sp('mt', 1),
          )}
        />
        <div
          className={cm.cn(
            cm.w('2/3'),
            cm.bgColor('surface-container'),
            cm.h(4),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
          )}
        />
      </div>
    </div>
  )
}

function TerminalLogLines({ cm }: { cm: Cm }) {
  const { t } = useTranslation()
  return (
    <>
      {LOG_LINES.map((line) => (
        <div
          key={line.time + line.segments[0].key}
          className={cm.cn(cm.flex({ gap: 4 }), cm.sp('mb', 1), cm.textColor('on-surface-variant'))}
        >
          <span className={cm.cn(cm.w(20), cm.flexShrink(0))}>{line.time}</span>
          <span>
            {line.segments.map((segment) => (
              <span
                key={segment.key}
                className={
                  segment.chip
                    ? cm.cn(
                        cm.bgColor('surface-container'),
                        cm.sp('px', 1.5),
                        cm.cornerRadius('default'),
                        segment.tone,
                      )
                    : segment.tone
                }
              >
                {t(segment.key, {}, { defaultValue: segment.defaultValue })}
              </span>
            ))}
          </span>
        </div>
      ))}
    </>
  )
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-lowest'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
      )}
    >
      <Header />
      <main className={cm.flex1}>
        {/* Hero — headline, subtext, CTAs, terminal preview card */}
        <section
          className={cm.cn(
            cm.maxW('5xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 24),
            cm.textAlign('center'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 4),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('brand-orange'),
            )}
          >
            {t('landing.eyebrow', {}, { defaultValue: '// agent development workbench' })}
          </p>
          <h1
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize({ px: 56 }),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
              cm.sp('mb', 6),
            )}
          >
            {t(
              'landing.headline',
              { brand: APP_NAME },
              { defaultValue: '{{brand}} — wire intelligence, watch it run' },
            )}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('xl'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('body'),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
              cm.sp('mb', 8),
            )}
          >
            {t(
              'landing.subhead',
              {},
              {
                defaultValue:
                  'Build, test, and observe AI agents in one workbench. Compose tool graphs, swap providers, and ship traceable production agents.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', gap: 4, align: 'center' }),
              cm.sp('mb', 8),
            )}
          >
            {isAuthenticated ? (
              <Link
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.flex({ align: 'center', gap: 2 }),
                  'btn-brand',
                  cm.textColor('white'),
                  cm.cornerRadius('lg'),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale(95),
                )}
                data-mol-id="landing-go-to-dashboard"
                to="/dashboard"
              >
                <span>{t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}</span>
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  arrow_forward
                </span>
              </Link>
            ) : (
              <>
                <Link
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.flex({ align: 'center', gap: 2 }),
                    'btn-brand',
                    cm.textColor('white'),
                    cm.cornerRadius('lg'),
                    cm.transition('all'),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                  data-mol-id="landing-cta-signup"
                  to="/signup"
                >
                  <span>{t('landing.ctaPrimary', {}, { defaultValue: 'Start building' })}</span>
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                    arrow_forward
                  </span>
                </Link>
                <Link
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.textColor('on-surface'),
                    cm.fontFamily('body'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.when({ on: 'hover' }).borderColor('outline-variant'),
                    cm.transition('colors'),
                  )}
                  data-mol-id="landing-cta-login"
                  to="/login"
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </>
            )}
          </div>
          {/* Terminal preview — command bar + live run log */}
          <div
            className={cm.cn(
              cm.maxW('3xl'),
              cm.sp('mx', 'auto'),
              cm.textAlign('left'),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(-4),
                'hero-glow',
                cm.cornerRadius({ rem: 2 }),
                cm.opacity(50),
                cm.zIndex(0),
                cm.pointerEvents('none'),
              )}
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.shadow('2xl'),
                cm.overflow('hidden'),
                cm.display('flex'),
                cm.flexDirection('col'),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.bgColor('surface-container'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.position('relative'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textColor('brand-orange'),
                    cm.fontFamily('mono'),
                    cm.sp('mr', 3),
                  )}
                >
                  $
                </span>
                <div
                  className={cm.cn(
                    cm.flexGrow(),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface'),
                    cm.textSize('sm'),
                    cm.overflow('hidden'),
                  )}
                >
                  <span>neuron run my-agent --tool web-search --provider anthropic</span>
                  <span
                    className={cm.cn(
                      cm.display('inline-block'),
                      cm.w(2),
                      cm.h(4),
                      cm.bgColor('on-surface'),
                      cm.sp('ml', 1),
                      'cursor-blink',
                    )}
                  />
                </div>
                <button
                  className={cm.cn(
                    cm.sp('ml', 4),
                    'btn-brand glow-brand',
                    cm.textColor('white'),
                    cm.sp('px', 4),
                    cm.sp('py', 1),
                    cm.cornerRadius('default'),
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.transition('colors'),
                  )}
                  data-mol-id="landing-terminal-run"
                  type="button"
                >
                  {t('landing.terminal.run', {}, { defaultValue: 'RUN' })}
                </button>
              </div>
              <div
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 5),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.when({ from: 'sm' }).textSize('sm'),
                  cm.lineHeight('relaxed'),
                  cm.overflow('auto', 'x'),
                  cm.minH({ px: 200 }),
                )}
              >
                <TerminalLogLines cm={cm} />
              </div>
            </div>
          </div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 6),
              cm.fontFamily('mono'),
              cm.textColor('tertiary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('landing.tagline', {}, { defaultValue: APP_TAGLINE })}
          </p>
        </section>

        {/* Social-proof band */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 10),
          )}
        >
          <p
            className={cm.cn(
              cm.textAlign('center'),
              cm.textSize('sm'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 8),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('landing.trust.heading', {}, { defaultValue: 'Powering next-gen workflows' })}
          </p>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
              cm.alignItems('center'),
              cm.gap(8),
              cm.when({ from: 'md' }).gap(16),
              cm.opacity(40),
              cm.grayscale(),
            )}
          >
            {TRUSTED_BY.map((logo) => (
              <div
                key={logo.key}
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(logo.key, {}, { defaultValue: logo.defaultValue })}
              </div>
            ))}
          </div>
        </section>

        {/* Features grid — illustrated cards */}
        <section
          className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 24))}
        >
          <h2
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.sp('mb', 12),
              cm.textAlign('center'),
            )}
          >
            {t('landing.featuresHeading', {}, { defaultValue: 'Engineered for precision' })}
          </h2>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(6),
            )}
          >
            {FEATURES.map((feature) => (
              <div
                key={feature.titleKey}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 10),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  'group',
                  cm.transition('colors'),
                  feature.hoverBorder,
                )}
              >
                <FeatureIllustration ill={feature.ill} />
                <h3
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('lg'),
                    cm.sp('mb', 2),
                    cm.fontFamily('headline'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(feature.titleKey, {}, { defaultValue: feature.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(feature.bodyKey, {}, { defaultValue: feature.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Live demo split — config editor + execution timeline */}
        <section
          className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 24))}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(8),
              cm.alignItems('stretch'),
            )}
          >
            <div
              className={cm.cn(
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.overflow('hidden'),
                cm.display('flex'),
                cm.flexDirection('col'),
              )}
            >
              <div
                className={cm.cn(
                  cm.bgColor('surface-container'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('landing.demo.fileName', {}, { defaultValue: 'agent_config.ts' })}
                </span>
                <div className={cm.cn(cm.display('flex'), cm.gap(1.5))}>
                  <div
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('outline-variant', 30),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('outline-variant', 30),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('outline-variant', 30),
                    )}
                  />
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  cm.lineHeight('loose'),
                  cm.overflow('auto', 'x'),
                  cm.bgColor('surface-container-lowest'),
                  cm.flexGrow(),
                )}
              >
                <pre>
                  <code>
                    {CODE_LINES.map((line) => (
                      <span
                        key={line.segments[0].key}
                        className={cm.cn(cm.display('block'), cm.whiteSpace('pre'))}
                      >
                        {line.segments.map((segment) => (
                          <span key={segment.key} className={segment.tone}>
                            {t(segment.key, {}, { defaultValue: segment.defaultValue })}
                          </span>
                        ))}
                      </span>
                    ))}
                  </code>
                </pre>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.sp('p', 6),
                cm.display('flex'),
                cm.flexDirection('col'),
              )}
            >
              <h3
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.fontWeight('semibold'),
                  cm.textSize('lg'),
                  cm.sp('mb', 6),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.timeline.heading', {}, { defaultValue: 'Live execution' })}
              </h3>
              <div className={cm.cn(cm.flexGrow(), cm.spaceBetween(6), cm.position('relative'))}>
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0, 'y'),
                    cm.offset('left', { px: 11 }),
                    cm.w({ px: 2 }),
                    cm.bgColor('outline-variant', 10),
                  )}
                />
                {TIMELINE.map((step) => (
                  <div
                    key={step.id}
                    className={cm.cn(
                      cm.position('relative'),
                      cm.display('flex'),
                      cm.alignItems('start'),
                      cm.gap(4),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.w(6),
                        cm.h(6),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface-container'),
                        cm.borderWidth(2),
                        cm.zIndex(10),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.sp('mt', 1),
                        cm.flexShrink(0),
                        step.ring,
                      )}
                    >
                      {step.pulse ? (
                        <span
                          className={cm.cn(
                            cm.w(2),
                            cm.h(2),
                            cm.cornerRadius('full'),
                            cm.animation('pulse'),
                            step.iconTone,
                          )}
                        />
                      ) : (
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize({ px: 12 }),
                            step.iconTone,
                          )}
                        >
                          {step.icon}
                        </span>
                      )}
                    </div>
                    <div>
                      <div
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize('sm'),
                          cm.textColor('on-surface'),
                          cm.sp('mb', 1),
                          step.titleTone,
                        )}
                      >
                        {t(step.titleKey, {}, { defaultValue: step.defaultTitle })}
                      </div>
                      <div
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.bgColor('surface-container-lowest'),
                          cm.sp('p', 2),
                          cm.cornerRadius('default'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant', undefined, 10),
                          step.detailTone,
                        )}
                      >
                        {t(step.detailKey, {}, { defaultValue: step.defaultDetail })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Pricing tiers */}
        <section
          className={cm.cn(cm.maxW('6xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 24))}
        >
          <div className={cm.cn(cm.textAlign('center'), cm.sp('mb', 16))}>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 4),
              )}
            >
              {t('landing.pricingHeading', {}, { defaultValue: 'Pricing for builders' })}
            </h2>
            <p className={cm.textColor('on-surface-variant')}>
              {t(
                'landing.pricingSubhead',
                {},
                { defaultValue: 'Start free, scale when you need to.' },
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
            {TIERS.map((tier) => (
              <div
                key={tier.id}
                className={
                  tier.popular
                    ? cm.cn(
                        cm.bgColor('surface-container'),
                        cm.cornerRadius('xl'),
                        cm.sp('p', 8),
                        cm.borderWidth(),
                        cm.borderColor('brand-orange', undefined, 50),
                        'glow-brand-soft',
                        cm.display('flex'),
                        cm.flexDirection('col'),
                        cm.position('relative'),
                        cm.when({ from: 'md' }).translateY(-4),
                      )
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.cornerRadius('xl'),
                        cm.sp('p', 8),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 15),
                        cm.display('flex'),
                        cm.flexDirection('col'),
                      )
                }
              >
                {tier.popular ? (
                  <div
                    className={cm.cn(
                      'badge-brand',
                      cm.position('absolute'),
                      cm.offset('top', 0),
                      cm.offset('left', '1/2'),
                      cm.translateX('-1/2'),
                      cm.translateY('-1/2'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t('landing.tier.popularBadge', {}, { defaultValue: 'Most popular' })}
                  </div>
                ) : null}
                <h3
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.textSize('xl'),
                    cm.sp('mb', 2),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(tier.nameKey, {}, { defaultValue: tier.defaultName })}
                </h3>
                <div
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.fontFamily('headline'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(tier.priceKey, {}, { defaultValue: tier.defaultPrice })}
                  {tier.id === 'hobby' ? null : (
                    <span
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.textColor('on-surface-variant'),
                        cm.fontWeight('normal'),
                      )}
                    >
                      {t(tier.periodKey, {}, { defaultValue: tier.defaultPeriod })}
                    </span>
                  )}
                </div>
                <ul
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.fontFamily('body'),
                    cm.flexGrow(),
                    tier.popular
                      ? cm.cn(
                          cm.spaceBetween(4, 'vertical'),
                          cm.sp('mb', 8),
                          cm.sp('mt', 5),
                          cm.textColor('on-surface'),
                        )
                      : cm.cn(cm.spaceBetween(4, 'vertical'), cm.sp('mb', 8)),
                  )}
                >
                  {tier.perks.map((perk) => (
                    <li key={perk.key} className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('sm'),
                          cm.flexShrink(0),
                          tier.perkTone,
                        )}
                      >
                        check_circle
                      </span>
                      {t(perk.key, {}, { defaultValue: perk.defaultValue })}
                    </li>
                  ))}
                </ul>
                <Link
                  className={
                    tier.popular
                      ? cm.cn(
                          'btn-brand glow-brand',
                          cm.textColor('white'),
                          cm.w('full'),
                          cm.sp('py', 2),
                          cm.cornerRadius('lg'),
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.transition('colors'),
                          cm.textAlign('center'),
                        )
                      : cm.cn(
                          cm.w('full'),
                          cm.sp('py', 2),
                          cm.cornerRadius('lg'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant', undefined, 30),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                          cm.transition('colors'),
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.textAlign('center'),
                          cm.display('block'),
                        )
                  }
                  data-mol-id={`landing-tier-${tier.id}-cta`}
                  to={tier.popular ? '/signup' : '/pricing'}
                >
                  {t(tier.ctaKey, {}, { defaultValue: tier.defaultCta })}
                </Link>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default Landing
