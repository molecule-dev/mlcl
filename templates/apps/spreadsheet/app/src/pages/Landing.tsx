import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { FormulaPlayground } from '../components/FormulaPlayground.js'
import { GridPreview } from '../components/GridPreview.js'

const FEATURES = [
  {
    icon: 'function',
    titleKey: 'landing.features.formulas.title',
    titleDefault: 'Formulas that read like English',
    descKey: 'landing.features.formulas.desc',
    descDefault:
      '350+ functions, named ranges, structured references, recalculation in under 50 ms across million-row workbooks.',
  },
  {
    icon: 'view_kanban',
    titleKey: 'landing.features.views.title',
    titleDefault: 'Five views, one source of truth',
    descKey: 'landing.features.views.desc',
    descDefault:
      'Grid, Form, Kanban, Gallery, Calendar — switch in a keystroke without ever forking your data.',
  },
  {
    icon: 'group',
    titleKey: 'landing.features.collab.title',
    titleDefault: 'Real-time, presence-aware',
    descKey: 'landing.features.collab.desc',
    descDefault:
      'See teammate cursors and selections live. Cell-level comments, mentions, and version history.',
  },
  {
    icon: 'bolt',
    titleKey: 'landing.features.automations.title',
    titleDefault: 'Automations without scripting',
    descKey: 'landing.features.automations.desc',
    descDefault:
      'When-this-then-that triggers across every column type. Webhook in, webhook out, no glue code required.',
  },
]

const SAMPLE_GRID = {
  columns: [
    { id: 'name', label: 'Name', type: 'text' as const, width: 180 },
    { id: 'team', label: 'Team', type: 'select' as const, width: 130 },
    { id: 'mrr', label: 'MRR', type: 'currency' as const, width: 120 },
    { id: 'growth', label: 'Growth', type: 'percent' as const, width: 110 },
    { id: 'next', label: 'Next review', type: 'date' as const, width: 140 },
  ],
  rows: [
    [
      { display: 'Northwind Co.', type: 'text' as const },
      { display: 'Finance', type: 'select' as const, tint: 'emerald' as const },
      { display: '$48,200', type: 'currency' as const, numeric: true },
      { display: '+12.4%', type: 'percent' as const, numeric: true },
      { display: 'Apr 30', type: 'date' as const },
    ],
    [
      { display: 'Lumina Labs', type: 'text' as const },
      { display: 'Product', type: 'select' as const, tint: 'primary' as const },
      { display: '$31,750', type: 'currency' as const, numeric: true, selected: true },
      { display: '+5.1%', type: 'percent' as const, numeric: true },
      { display: 'May 02', type: 'date' as const },
    ],
    [
      { display: 'Borealis Inc.', type: 'text' as const },
      { display: 'Marketing', type: 'select' as const, tint: 'rose' as const },
      { display: '=SUM(C2:C3)', type: 'formula' as const, numeric: true },
      { display: '−2.3%', type: 'percent' as const, numeric: true },
      { display: 'May 09', type: 'date' as const },
    ],
    [
      { display: 'Polaris Group', type: 'text' as const },
      { display: 'Ops', type: 'select' as const, tint: 'amber' as const },
      { display: '$22,140', type: 'currency' as const, numeric: true },
      { display: '+8.9%', type: 'percent' as const, numeric: true },
      { display: 'May 14', type: 'date' as const },
    ],
  ],
}

const FORMULA_EXAMPLES = [
  {
    cell: 'C7',
    formula: '=SUMIF(Team,"Finance",MRR)',
    result: '$48,200',
    note: 'Sum every row where Team equals "Finance".',
  },
  {
    cell: 'D9',
    formula: '=ARRAYFORMULA( (C:C - C:C{1}) / C:C{1} )',
    result: '+12.4%, +5.1%, −2.3%, +8.9%',
    note: 'Vectorized growth — no dragging cells.',
  },
  {
    cell: 'F2',
    formula: '=LOOKUP(Customers, "id", $A2)',
    result: '✓ Linked → 312 customers',
    note: 'Linked records resolve names automatically.',
  },
]

/* Formula showcase strip chips (design: "Native Syntax" band). */
const SYNTAX_CHIPS = ['SUM', 'VLOOKUP', 'IF', 'INDEX', 'FILTER', 'SORT']

/* Co-editor avatars in the mock window chrome (design hero visual).
   Tailwind palette utilities — the mock window is mode-independent chrome. */
const CO_EDITORS = [
  {
    initials: 'JD',
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('amber-100'),
        getClassMap().textColor('amber-700'),
      )
    },
  },
  {
    initials: 'AW',
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('pink-100'),
        getClassMap().textColor('pink-700'),
      )
    },
  },
  {
    initials: 'RL',
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('violet-100'),
        getClassMap().textColor('violet-700'),
      )
    },
  },
  {
    initials: 'ST',
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('teal-100'),
        getClassMap().textColor('teal-700'),
      )
    },
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('surface', 80),
          cm.backdropBlur('xl'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <Link
          to="/"
          data-mol-id="nav-brand"
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}
        >
          <BrandWordmark as="span" size="md" />
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline-block'),
              cm.borderWidth(undefined, 'left'),
              cm.borderColor('outline-variant'),
              cm.sp('pl', 2),
            )}
          >
            {t('landing.nav.tagline', {}, { defaultValue: 'Structure your thinking' })}
          </span>
        </Link>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <a
            href="#features"
            className={cm.cn(
              cm.display('inline-block'),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <a
            href="#formulas"
            className={cm.cn(
              cm.display('inline-block'),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('landing.nav.formulas', {}, { defaultValue: 'Formulas' })}
          </a>
          <Link
            to="/templates"
            className={cm.cn(
              cm.display('inline-block'),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.templates', {}, { defaultValue: 'Templates' })}
          </Link>
        </nav>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          {isAuthenticated ? (
            <Link
              to="/workbooks"
              data-mol-id="nav-dashboard"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-primary'),
                cm.cornerRadius('md'),
                cm.bgColor('primary'),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).brightness(110),
                cm.transition('all'),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                data-mol-id="nav-signin"
                className={cm.cn(
                  cm.display('hidden'),
                  cm.when({ from: 'sm' }).display('inline-flex'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="nav-signup-cta"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('md'),
                  cm.bgColor('primary'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).brightness(110),
                  cm.transition('all'),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero — split copy / mock spreadsheet window */}
      <section
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('pt', 16),
          cm.sp('pb', 16),
          cm.when({ from: 'md' }).sp('pt', 24),
          cm.when({ from: 'md' }).sp('pb', 20),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.gap(16),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.hero.headlineLead', {}, { defaultValue: 'Structure your thinking in ' })}
              <span className={cm.textColor('primary')}>
                {t('landing.hero.wordCells', {}, { defaultValue: 'cells' })}
              </span>
              {', '}
              <span className={cm.textColor('formula')}>
                {t('landing.hero.wordFormulas', {}, { defaultValue: 'formulas' })}
              </span>
              {t('landing.hero.headlineTail', {}, { defaultValue: ', and views.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
                cm.maxW('lg'),
              )}
            >
              {t(
                'landing.hero.subhead',
                { tagline: APP_TAGLINE, name: APP_NAME },
                {
                  defaultValue:
                    '{{name}} is the spreadsheet built for precision — formula-first, multi-view, and real-time, designed for the way analysts and structured thinkers operate.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                cm.sp('pt', 4),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-cta"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.textSize('base'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('md'),
                  cm.bgColor('primary'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).brightness(110),
                  cm.transition('all'),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/templates"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.textSize('base'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                  cm.cornerRadius('md'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.hero.openTemplate', {}, { defaultValue: 'Open a template' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                cm.sp('pt', 4),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {[
                { key: 'check1', def: 'Tabular nums' },
                { key: 'check2', def: 'JetBrains Mono' },
                { key: 'check3', def: 'Keyboard fluent' },
              ].map((c) => (
                <span key={c.key} className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    check
                  </span>
                  {t(`landing.hero.${c.key}`, {}, { defaultValue: c.def })}
                </span>
              ))}
            </div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.sp('pt', 2),
              )}
            >
              {t(
                'landing.hero.socialProof',
                {},
                { defaultValue: 'Trusted by 14,000+ analysts · CFO-approved · SOC 2 Type II' },
              )}
            </p>
          </div>

          {/* Mock spreadsheet window — real GridPreview inside design chrome */}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.w('full'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
              cm.shadow('xl'),
              cm.overflow('hidden'),
              cm.userSelect('none'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-low'),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textColor('on-surface-variant'),
                    cm.textSize('xl'),
                  )}
                  aria-hidden="true"
                >
                  description
                </span>
                <span
                  className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  Q3_Analysis_Final.clct
                </span>
              </div>
              <div
                className={cm.cn(cm.flex({ align: 'center' }), cm.spaceBetween(-2, 'horizontal'))}
                aria-hidden="true"
              >
                {CO_EDITORS.map((e) => (
                  <span
                    key={e.initials}
                    className={cm.cn(
                      cm.w(7),
                      cm.h(7),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.position('relative'),
                      cm.zIndex(10),
                      e.cls,
                    )}
                  >
                    {e.initials}
                  </span>
                ))}
              </div>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.bgColor('surface-container'),
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.cornerRadius('default'),
                )}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                B11
              </span>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('formula'),
                  cm.fontWeight('bold'),
                  cm.italic,
                )}
                style={{ fontFamily: 'var(--font-mono)' }}
                aria-hidden="true"
              >
                fx
              </span>
              <span
                className={cm.cn(cm.flexFactor(1), cm.textColor('on-surface'))}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <span className={cm.textColor('on-surface-variant')}>=</span>
                <span className={cm.cn(cm.textColor('formula'), cm.fontWeight('semibold'))}>
                  SUM
                </span>
                <span className={cm.textColor('on-surface-variant')}>(</span>
                {/* primary-dark: #1d4ed8 = 5.49:1 on bg-primary-light #dbeafe
                    (text-primary #2563eb was 4.23:1 — axe color-contrast fail) */}
                <span
                  className={cm.cn(
                    cm.textColor('primary-dark'),
                    cm.bgColor('primary-light'),
                    cm.sp('px', 0.5),
                    cm.cornerRadius('default'),
                  )}
                >
                  B2:B10
                </span>
                <span className={cm.textColor('on-surface-variant')}>)</span>
              </span>
            </div>
            <GridPreview
              {...SAMPLE_GRID}
              formula='=SUMIF(Team,"Finance",MRR)'
              selectedCellRef="C3"
            />
          </div>
        </div>
      </section>

      {/* Formula syntax strip (design band) */}
      <section
        data-mol-id="landing-syntax-strip"
        className={cm.cn(
          cm.borderWidth(undefined, 'y'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-low'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 8),
            cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.flexShrink(0),
            )}
          >
            {t('landing.syntaxLabel', {}, { defaultValue: 'Native syntax' })}
          </span>
          <div className={cm.cn(cm.flex({ gap: 'md', wrap: 'wrap' }))}>
            {SYNTAX_CHIPS.map((fn) => (
              <span
                key={fn}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.shadow('sm'),
                  cm.textSize('sm'),
                )}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <span className={cm.textColor('on-surface-variant')}>=</span>
                <span className={cm.cn(cm.textColor('formula'), cm.fontWeight('bold'))}>{fn}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      <section
        id="features"
        className={cm.cn(cm.sp('px', 6), cm.sp('py', 24), cm.bgColor('surface'))}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.3 }),
              cm.textColor('primary'),
              cm.textAlign('center'),
              cm.sp('mb', 3),
            )}
          >
            {t(
              'landing.features.eyebrow',
              {},
              { defaultValue: 'Built for analysts, not accountants' },
            )}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.textCenter,
              cm.sp('mb', 16),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.features.headline',
              {},
              { defaultValue: 'Four ideas, executed obsessively.' },
            )}
          </h2>
          <div className={cm.cn(cm.grid({ cols: 4, gap: 'lg' }))}>
            {FEATURES.map((feat) => (
              <div
                key={feat.icon}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.transition('transform'),
                  cm.duration(300),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(11),
                    cm.h(11),
                    cm.sp('mb', 4),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary-light'),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">{feat.icon}</span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.sp('mb', 2),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(feat.titleKey, {}, { defaultValue: feat.titleDefault })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(feat.descKey, {}, { defaultValue: feat.descDefault })}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="formulas"
        className={cm.cn(cm.sp('px', 6), cm.sp('py', 24), cm.bgColor('surface-container-low'))}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto)}>
          <FormulaPlayground examples={FORMULA_EXAMPLES} />
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 20),
          cm.bgColor('surface'),
          cm.textAlign('center'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 4),
          )}
        >
          {t('landing.cta.headline', {}, { defaultValue: 'Stop wrangling. Start analysing.' })}
        </h2>
        <p
          className={cm.cn(
            cm.maxW('xl'),
            cm.mxAuto,
            cm.sp('mb', 8),
            cm.textSize('lg'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'landing.cta.subhead',
            {},
            {
              defaultValue:
                'A 30-second sign-up. A workspace that grows with your team. No credit card.',
            },
          )}
        </p>
        <Link
          to="/signup"
          data-mol-id="landing-cta-band-button"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.textSize('base'),
            cm.fontWeight('medium'),
            cm.textColor('on-primary'),
            cm.cornerRadius('md'),
            cm.bgColor('primary'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).brightness(110),
            cm.transition('all'),
          )}
        >
          {t('auth.signup.createYourWorkspace', {}, { defaultValue: 'Create your workspace' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </section>

      <footer
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 10),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.25 }),
            )}
          >
            {t(
              'landing.footer.copy',
              { year: new Date().getFullYear(), name: APP_NAME },
              { defaultValue: '© {{year}} {{name}}' },
            )}
            {' — Built with '}
            <a
              href="https://molecule.dev"
              target="_blank"
              rel="noopener noreferrer"
              className={cm.cn(
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.fontWeight('medium'),
              )}
            >
              Molecule.dev
            </a>
          </p>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
            {/* No opacity-* on these links: axe composites it — on-surface-variant
                #475569 at 80% over #f1f5f9 = #697586 = 4.26:1 (axe fail). Full
                opacity is 6.92:1. */}
            <Link
              to="/login"
              className={cm.cn(
                cm.textSize('xs'),
                cm.textDecoration('underline'),
                cm.underlineOffset(4),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link
              to="/signup"
              className={cm.cn(
                cm.textSize('xs'),
                cm.textDecoration('underline'),
                cm.underlineOffset(4),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
            </Link>
            <a
              href="mailto:hello@calcite.dev"
              className={cm.cn(
                cm.textSize('xs'),
                cm.textDecoration('underline'),
                cm.underlineOffset(4),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.contact', {}, { defaultValue: 'Contact' })}
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
