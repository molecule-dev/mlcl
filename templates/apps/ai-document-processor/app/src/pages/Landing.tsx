import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE, BRAND_GRADIENT } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'ocr',
    defaultTitle: 'Upload anything, extract everything',
    defaultBody:
      'Upload PDFs, scans, or phone photos — high-fidelity OCR with confidence scoring on every extracted field.',
    icon: 'document_scanner',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'classify',
    defaultTitle: 'Classify automatically',
    defaultBody:
      'Invoices, receipts, contracts, and forms routed to the right folder by an AI that learns your filing rules.',
    icon: 'category',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
  {
    key: 'extract',
    defaultTitle: 'Structured fields, on tap',
    defaultBody:
      'Vendor, totals, tax, due dates — every relevant field extracted to a clean schema, ready to export to CSV or your ERP.',
    icon: 'data_object',
    get tint() {
      return getClassMap().textColor('tertiary')
    },
  },
  {
    key: 'audit',
    defaultTitle: 'Reviewable on every step',
    defaultBody:
      'Per-page provenance, confidence colors, and full audit history so a teammate can verify any decision in seconds.',
    icon: 'fact_check',
    get tint() {
      return getClassMap().textColor('info')
    },
  },
] as const

const PROOF_POINTS = [
  { key: 'pages', defaultLabel: 'Pages processed', defaultValue: '12.4M+' },
  { key: 'accuracy', defaultLabel: 'Average accuracy', defaultValue: '96.2%' },
  { key: 'time', defaultLabel: 'Saved per invoice', defaultValue: '4.7 min' },
] as const

const EXTRACTED_FIELDS = [
  {
    key: 'vendor',
    defaultLabel: 'Vendor name',
    defaultValue: 'Acme Corporation',
    confidence: '99%',
    get tone() {
      return getClassMap().cn(
        getClassMap().textColor('primary'),
        getClassMap().bgColor('primary', 10),
      )
    },
  },
  {
    key: 'date',
    defaultLabel: 'Invoice date',
    defaultValue: 'Oct 24, 2026',
    confidence: '95%',
    get tone() {
      return getClassMap().cn(
        getClassMap().textColor('primary'),
        getClassMap().bgColor('primary', 10),
      )
    },
  },
  {
    key: 'total',
    defaultLabel: 'Total amount',
    defaultValue: '$12,450.00',
    confidence: '88%',
    get tone() {
      return getClassMap().cn(
        getClassMap().textColor('tertiary'),
        getClassMap().bgColor('tertiary', 10),
      )
    },
  },
] as const

const LINE_ITEMS = [
  { key: 'hosting', defaultLabel: 'Server hosting (Q3)', defaultValue: '$4,500' },
  { key: 'license', defaultLabel: 'Database license', defaultValue: '$2,100' },
  { key: 'consulting', defaultLabel: 'Consulting hours', defaultValue: '$5,850' },
] as const

const TRUST_AVATARS = ['OM', 'JT', 'AS'] as const

function ExtractionPreview() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.position('relative'),
        cm.minH({ px: 420 }),
        cm.when({ from: 'lg' }).minH({ px: 600 }),
        cm.cornerRadius({ rem: 2 }),
        cm.bgColor('surface-container'),
        'shadow-lift',
        cm.sp('p', 6),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('mb', 6),
          cm.sp('pb', 4),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 20),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
          <div
            className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'), cm.bgColor('error', 50))}
          />
          <div
            className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'), cm.bgColor('tertiary', 50))}
          />
          <div
            className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'), cm.bgColor('primary', 50))}
          />
        </div>
        <div
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('md'),
          )}
        >
          {t('landing.preview.fileName', {}, { defaultValue: 'processing_invoice_492.pdf' })}
        </div>
      </div>
      <div
        className={cm.cn(cm.flex1, cm.display('grid'), cm.gridColumns(5), cm.gap(6), cm.minH(0))}
      >
        {/* Document page with field highlights */}
        <div
          className={cm.cn(
            cm.columnSpan(2),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            cm.sp('p', 4),
            cm.shadow('sm'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.w('full'),
              cm.h(8),
              cm.bgColor('surface-variant', 30),
              cm.cornerRadius('default'),
              cm.sp('mb', 4),
            )}
          />
          <div
            className={cm.cn(
              cm.w('3/4'),
              cm.h(4),
              cm.bgColor('surface-variant', 30),
              cm.cornerRadius('default'),
              cm.sp('mb', 2),
            )}
          />
          <div
            className={cm.cn(
              cm.w('1/2'),
              cm.h(4),
              cm.bgColor('surface-variant', 30),
              cm.cornerRadius('default'),
              cm.sp('mb', 8),
            )}
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 20),
              cm.offset('left', 4),
              cm.offset('right', 8),
              cm.h(8),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 40),
              cm.bgColor('primary', 5),
              cm.cornerRadius('md'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 36),
              cm.offset('left', 4),
              cm.offset('right', 12),
              cm.h(24),
              cm.borderWidth(),
              cm.borderColor('tertiary', undefined, 40),
              cm.bgColor('tertiary', 5),
              cm.cornerRadius('md'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', 16),
              cm.offset('right', 4),
              cm.w(32),
              cm.h(10),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 40),
              cm.bgColor('primary', 5),
              cm.cornerRadius('md'),
            )}
          />
        </div>
        {/* Extraction results */}
        <div
          className={cm.cn(
            cm.columnSpan(3),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(3),
            cm.minH(0),
          )}
        >
          {EXTRACTED_FIELDS.map((field) => (
            <div
              key={field.key}
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
                cm.shadow('sm'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
              )}
            >
              <div className={cm.flex({ direction: 'col' })}>
                <span
                  className={cm.cn(
                    cm.fontFamily('label'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t(
                    `landing.preview.${field.key}.label`,
                    {},
                    { defaultValue: field.defaultLabel },
                  )}
                </span>
                <span
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    `landing.preview.${field.key}.value`,
                    {},
                    { defaultValue: field.defaultValue },
                  )}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.cornerRadius('default'),
                  field.tone,
                )}
              >
                {field.confidence}
              </div>
            </div>
          ))}
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.flexFactor(1),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              cm.sp('p', 3),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
              cm.minH(0),
            )}
          >
            <span
              className={cm.cn(
                cm.fontFamily('label'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 2),
                cm.display('block'),
              )}
            >
              {t(
                'landing.preview.lineItems',
                { count: LINE_ITEMS.length },
                { defaultValue: 'Line items (3)' },
              )}
            </span>
            <div className={cm.spaceBetween(2, 'vertical')}>
              {LINE_ITEMS.map((item) => (
                <div
                  key={item.key}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.justifyContent('between'),
                    cm.alignItems('center'),
                    cm.textSize('xs'),
                    cm.sp('pb', 2),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('surface-container'),
                    cm.when({ last: true }).borderWidth(0, 'bottom'),
                    cm.when({ last: true }).sp('pb', 0),
                  )}
                >
                  <span className={cm.textColor('on-surface')}>
                    {t(
                      `landing.preview.lineItem.${item.key}`,
                      {},
                      { defaultValue: item.defaultLabel },
                    )}
                  </span>
                  <span
                    className={cm.cn(cm.fontFamily('mono'), cm.textColor('on-surface-variant'))}
                  >
                    {t(
                      `landing.preview.lineItem.${item.key}.amount`,
                      {},
                      { defaultValue: item.defaultValue },
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.flexWrap('wrap'),
            cm.columnGap(4),
            cm.rowGap(2),
            cm.mxAuto,
          )}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.minW(0),
              cm.whiteSpace('nowrap'),
              cm.flexShrink(0),
            )}
          >
            <BrandWordmark as="span" />
          </Link>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW(0))}>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
                cm.whiteSpace('nowrap'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.cornerRadius('xl'),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
                style={{ background: BRAND_GRADIENT }}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.whiteSpace('nowrap'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.whiteSpace('nowrap'),
                    cm.flexShrink(0),
                    cm.cornerRadius('xl'),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                  style={{ background: BRAND_GRADIENT }}
                >
                  {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — left copy + right document-extraction preview */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary', 5),
              cm.gradientTo('surface-container-high', 20),
              cm.cornerRadius({ rem: 3 }),
              cm.blur('3xl'),
              cm.opacity(50),
              cm.pointerEvents('none'),
              cm.sp('mx', 4),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.when({ from: 'md' }).sp('py', 28),
              cm.when({ from: 'lg' }).sp('py', 32),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(2),
                cm.gap(12),
                cm.when({ from: 'lg' }).gap(24),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.maxW('2xl'))}>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mb', 4),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                  )}
                >
                  {t('landing.eyebrow', {}, { defaultValue: 'OCR · Extraction · AI filing' })}
                </p>
                <h1
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize({ px: 64 }),
                    cm.fontWeight('extrabold'),
                    cm.lineHeight({ ratio: 1.1 }),
                    cm.letterSpacing({ em: -0.02 }),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    'landing.heroTitle',
                    { tagline: APP_TAGLINE },
                    { defaultValue: '{{tagline}}' },
                  )}
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mb', 10),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    { app: APP_NAME },
                    {
                      defaultValue:
                        'Drop in a stack of invoices, receipts, contracts, or forms. {{app}} classifies, extracts, and files them — with confidence colors so your team only reviews what really needs a human.',
                    },
                  )}
                </p>
                <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.textSize('lg'),
                      cm.cornerRadius('xl'),
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).opacity(90),
                      cm.transition('opacity'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      'shadow-lift',
                    )}
                    style={{ background: BRAND_GRADIENT }}
                  >
                    {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </Link>
                  <Link
                    to="/login"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.textSize('lg'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      login
                    </span>
                    {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                  </Link>
                </div>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.sp('mt', 12))}>
                  <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-3, 'horizontal'))}>
                    {TRUST_AVATARS.map((initials) => (
                      <span
                        key={initials}
                        aria-hidden="true"
                        className={cm.cn(
                          cm.w(10),
                          cm.h(10),
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.cornerRadius('full'),
                          cm.borderWidth(2),
                          cm.borderColor('surface-container-lowest'),
                          cm.shadow('sm'),
                          cm.bgColor('primary-container'),
                          cm.textColor('on-primary-container'),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                        )}
                      >
                        {initials}
                      </span>
                    ))}
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.fontWeight('medium'),
                    )}
                  >
                    {t(
                      'landing.trustedBy',
                      {},
                      { defaultValue: 'Trusted by ops teams at 200+ companies' },
                    )}
                  </p>
                </div>
              </div>

              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(1))}>
                <ExtractionPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Stats band */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 20),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 10))}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(8),
                cm.textAlign('center'),
                cm.divider('y'),
                cm.when({ from: 'md' }).divider('y', 0),
                cm.when({ from: 'md' }).divider('x'),
                cm.dividerColor('outline-variant', 20),
              )}
            >
              {PROOF_POINTS.map((p) => (
                <div
                  key={p.key}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 2 }),
                    cm.sp('py', 4),
                    cm.when({ from: 'md' }).sp('py', 0),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('4xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.letterSpacing('tight'),
                      cm.tabularNumbers,
                    )}
                  >
                    {t(`landing.proof.${p.key}.value`, {}, { defaultValue: p.defaultValue })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                      cm.fontWeight('medium'),
                    )}
                  >
                    {t(`landing.proof.${p.key}.label`, {}, { defaultValue: p.defaultLabel })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textCenter,
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'Document intelligence that explains itself' },
            )}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.when({ on: 'hover' }).shadowColor('primary', 10),
                  cm.transition('all'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.display('inline-flex'),
                    cm.bgColor('surface'),
                    cm.cornerRadius('xl'),
                    cm.shadow('sm'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    f.tint,
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                    cm.fontWeight('bold'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 16),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 4),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'Stop typing receipts. Start filing them.' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 8),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    '14-day trial. No card needed. Cancel any time. Built for ops teams that move fast and audit slow.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.textSize('lg'),
                cm.cornerRadius('xl'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                'shadow-lift',
              )}
              style={{ background: BRAND_GRADIENT }}
            >
              {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 8),
          cm.textCenter,
          cm.textSize('sm'),
          cm.bgColor('surface'),
          cm.textColor('on-surface-variant'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <p>
          {t(
            'landing.copyright',
            { year: new Date().getFullYear(), app: APP_NAME },
            { defaultValue: '© {{year}} {{app}}. Built for ops teams that audit every page.' },
          )}
        </p>
      </footer>
    </div>
  )
}
