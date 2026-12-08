import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'speed',
    icon: 'bolt',
    get iconTint() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-light'),
        getClassMap().textColor('primary-dark'),
      )
    },
    defaultTitle: 'Run payroll in minutes',
    defaultBody:
      'Automate the heavy lifting. Review discrepancies instantly and process payroll across all states with a single click.',
  },
  {
    key: 'tax',
    icon: 'account_balance',
    get iconTint() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-light'),
        getClassMap().textColor('secondary-dark'),
      )
    },
    defaultTitle: 'Tax filings automated',
    defaultBody:
      'We calculate, file, and pay your federal, state, and local payroll taxes automatically. Guaranteed accurate.',
  },
  {
    key: 'audit',
    icon: 'fact_check',
    get iconTint() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container-high'),
        getClassMap().textColor('on-surface'),
      )
    },
    defaultTitle: 'Audit trail built in',
    defaultBody:
      'Every change is logged. Generate complete historical reports for compliance and audits effortlessly.',
  },
] as const

const STATS = [
  { value: '$2.4B', key: 'processed', defaultLabel: 'Processed' },
  { value: '12k+', key: 'employers', defaultLabel: 'Employers' },
  { value: '99.98%', key: 'uptime', defaultLabel: 'Uptime' },
  { value: '50', key: 'states', defaultLabel: 'States Covered' },
] as const

const TRUST_LOGOS = [
  { icon: 'domain', labelKey: 'landing.trustLogos.one', defaultLabel: 'Northwind' },
  { icon: 'corporate_fare', labelKey: 'landing.trustLogos.two', defaultLabel: 'Acme Corp' },
  { icon: 'apartment', labelKey: 'landing.trustLogos.three', defaultLabel: 'Globex' },
  { icon: 'business_center', labelKey: 'landing.trustLogos.four', defaultLabel: 'Initech' },
] as const

const MOCK_NAV = [
  {
    icon: 'dashboard',
    labelKey: 'landing.mockup.nav.dashboard',
    defaultLabel: 'Dashboard',
    active: true,
  },
  {
    icon: 'payments',
    labelKey: 'landing.mockup.nav.payroll',
    defaultLabel: 'Payroll',
    active: false,
  },
  {
    icon: 'people',
    labelKey: 'landing.mockup.nav.employees',
    defaultLabel: 'Employees',
    active: false,
  },
  {
    icon: 'receipt_long',
    labelKey: 'landing.mockup.nav.taxes',
    defaultLabel: 'Taxes',
    active: false,
  },
  {
    icon: 'description',
    labelKey: 'landing.mockup.nav.reports',
    defaultLabel: 'Reports',
    active: false,
  },
] as const

const MOCK_KPIS = [
  {
    icon: 'account_balance',
    labelKey: 'landing.mockup.kpi.payroll.label',
    defaultLabel: 'Total Payroll',
    value: '$142,850.00',
  },
  {
    icon: 'groups',
    labelKey: 'landing.mockup.kpi.employees.label',
    defaultLabel: 'Employees Paid',
    value: '48',
  },
  {
    icon: 'account_balance_wallet',
    labelKey: 'landing.mockup.kpi.taxes.label',
    defaultLabel: 'Taxes Withheld',
    value: '$38,452.12',
  },
] as const

const MOCK_ROWS = [
  {
    nameKey: 'landing.mockup.rows.one.name',
    defaultName: 'Sarah Jenkins',
    roleKey: 'landing.mockup.rows.one.role',
    defaultRole: 'Engineering Lead',
    gross: '$6,250.00',
    taxes: '-$1,875.00',
    net: '$4,375.00',
    ready: true,
  },
  {
    nameKey: 'landing.mockup.rows.two.name',
    defaultName: 'Marcus Chen',
    roleKey: 'landing.mockup.rows.two.role',
    defaultRole: 'Product Designer',
    gross: '$4,800.00',
    taxes: '-$1,344.00',
    net: '$3,456.00',
    ready: true,
  },
  {
    nameKey: 'landing.mockup.rows.three.name',
    defaultName: 'Elena Rodriguez',
    roleKey: 'landing.mockup.rows.three.role',
    defaultRole: 'Marketing Mgr',
    gross: '$5,100.00',
    taxes: '-$1,428.00',
    net: '$3,672.00',
    ready: true,
  },
  {
    nameKey: 'landing.mockup.rows.four.name',
    defaultName: 'David Kim',
    roleKey: 'landing.mockup.rows.four.role',
    defaultRole: 'Sales Exec',
    gross: '$7,500.00',
    taxes: '-$2,400.00',
    net: '$5,100.00',
    ready: false,
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.flexWrap('wrap'),
            cm.columnGap(6),
            cm.rowGap(2),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }), cm.minW(0))}>
            <BrandWordmark size="lg" />
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                // AFTER cm.flex: twMerge keeps the last display class, so this
                // must come second or `flex` overrides `hidden` at every width.
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
              )}
            >
              <a
                href="#features"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.whiteSpace('nowrap'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.features', {}, { defaultValue: 'Features' })}
              </a>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.whiteSpace('nowrap'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
              <a
                href="#stats"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.whiteSpace('nowrap'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.nav.auditing', {}, { defaultValue: 'Auditing' })}
              </a>
              <Link
                to="/about"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.whiteSpace('nowrap'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'About' })}
              </Link>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.minW(0),
              cm.flexWrap('wrap'),
            )}
          >
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('lg'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                  cm.shadow('sm'),
                )}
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
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('block'),
                    cm.whiteSpace('nowrap'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign In' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.cornerRadius('lg'),
                    cm.whiteSpace('nowrap'),
                    cm.flexShrink(0),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                    cm.shadow('sm'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Get Started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className={cm.sp('pt', 8)}>
        {/* Hero — centered, per design */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 24),
            cm.when({ from: 'lg' }).sp('pt', 24),
            cm.when({ from: 'lg' }).sp('pb', 32),
            cm.textAlign('center'),
          )}
        >
          <h1
            className={cm.cn(
              cm.sp('mb', 6),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('7xl'),
              cm.fontWeight('black'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.fontFamily('headline'),
            )}
          >
            {t('landing.heroLine1', {}, { defaultValue: 'Every cycle,' })}{' '}
            <span
              className={cm.cn(
                cm.textColor('primary-dark'),
                cm.when({ dark: true }).textColor('primary'),
              )}
            >
              {t('landing.heroLine2', {}, { defaultValue: 'covered.' })}
            </span>
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.sp('mb', 10),
              cm.when({ from: 'md' }).textSize('2xl'),
              cm.textColor('on-surface-variant'),
              cm.maxW('3xl'),
              cm.sp('mx', 'auto'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'landing.heroSubtitle',
              { appName: APP_NAME },
              {
                defaultValue:
                  'Automated payroll, tax filings, and bulletproof compliance. Built for modern businesses that demand precise, reliable, and auditable financial operations.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }),
            )}
          >
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 3.5),
                cm.fontWeight('medium'),
                cm.cornerRadius('lg'),
                cm.textSize('lg'),
                cm.w('full'),
                cm.when({ from: 'sm' }).w('auto'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.transition('colors'),
                cm.shadow('sm'),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start free trial' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 3.5),
                cm.fontWeight('medium'),
                cm.cornerRadius('lg'),
                cm.textSize('lg'),
                cm.w('full'),
                cm.when({ from: 'sm' }).w('auto'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'hover' }).borderColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('landing.heroCtaSecondary', {}, { defaultValue: 'See pricing' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.sp('mt', 16),
              cm.sp('pt', 10),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 60),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.sp('mb', 6),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t(
                'landing.trustLogos.heading',
                {},
                { defaultValue: 'Trusted by fast-growing companies' },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'lg', wrap: 'wrap' }),
                // #475569 on #ffffff = 7.58:1 (was `opacity-50` on text: #0f172a
                // at 50% blends to #878b95 on white = 3.41:1, axe serious).
                cm.textColor('on-surface-variant'),
                cm.grayscale(),
              )}
            >
              {TRUST_LOGOS.map((logo) => (
                <div
                  key={logo.labelKey}
                  className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.fontWeight('bold'))}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                    {logo.icon}
                  </span>
                  <span className={cm.textSize('lg')}>
                    {t(logo.labelKey, {}, { defaultValue: logo.defaultLabel })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Product mockup — sidebar + KPIs + pay-run table, per design */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('mb', 32))}>
          <div
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.overflow('hidden'),
              cm.shadow('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.bgColor('surface-container-low'),
              cm.minH({ px: 600 }),
            )}
          >
            {/* Sidebar */}
            <div
              className={cm.cn(
                cm.w('full'),
                cm.when({ from: 'md' }).w(64),
                cm.flexShrink(0),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.bgColor({ var: '--color-sidebar' }),
                cm.textColor('white', 70),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('white', undefined, 10),
                )}
              >
                <span
                  className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('white'))}
                >
                  {t('landing.mockup.company', {}, { defaultValue: 'Acme Corp' })}
                </span>
              </div>
              <nav
                aria-label={t(
                  'landing.mockup.navLabel',
                  {},
                  { defaultValue: 'Product preview navigation' },
                )}
                className={cm.cn(cm.sp('p', 2), cm.spaceBetween(1, 'vertical'), cm.flexFactor(1))}
              >
                {MOCK_NAV.map((item) => (
                  <span
                    key={item.labelKey}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.cornerRadius('lg'),
                      cm.fontWeight(item.active ? 'medium' : 'normal'),
                      item.active
                        ? cm.cn(cm.bgColor('white', 10), cm.textColor('white'))
                        : cm.when({ on: 'hover' }).bgColor('white', 5),
                    )}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      {item.icon}
                    </span>
                    {t(item.labelKey, {}, { defaultValue: item.defaultLabel })}
                  </span>
                ))}
              </nav>
            </div>
            {/* Main content */}
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'lg' }),
                cm.sp('p', 6),
                cm.flexFactor(1),
                cm.bgColor('surface-container-low'),
              )}
            >
              <div className={cm.cn(cm.flex({ justify: 'between', align: 'end' }))}>
                <div>
                  <h2
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('landing.mockup.heading', {}, { defaultValue: 'Payroll Overview' })}
                  </h2>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {t('landing.mockup.period', {}, { defaultValue: 'Pay Period: Oct 1 – Oct 15' })}
                  </p>
                </div>
                <span
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                  )}
                >
                  {t('landing.mockup.runPayroll', {}, { defaultValue: 'Run Payroll' })}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.grid({ gap: 'md' }),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(3),
                )}
              >
                {MOCK_KPIS.map((kpi) => (
                  <div
                    key={kpi.labelKey}
                    className={cm.cn(
                      cm.sp('p', 5),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.shadow('sm'),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.sp('mb', 1),
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                        aria-hidden="true"
                      >
                        {kpi.icon}
                      </span>
                      {t(kpi.labelKey, {}, { defaultValue: kpi.defaultLabel })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('3xl'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                        cm.tabularNumbers,
                      )}
                    >
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>
              <div
                className={cm.cn(
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.shadow('sm'),
                  cm.overflow('hidden'),
                  cm.flexFactor(1),
                )}
              >
                <div className={cm.overflow('auto', 'x')}>
                  <table
                    className={cm.cn(
                      cm.w('full'),
                      cm.textAlign('left'),
                      cm.tableBorders('collapse'),
                    )}
                  >
                    <thead>
                      <tr
                        className={cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.borderWidth(undefined, 'bottom'),
                          cm.borderColor('outline-variant'),
                          cm.textSize('xs'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.textColor('on-surface-variant'),
                          cm.fontWeight('semibold'),
                        )}
                      >
                        <th className={cm.sp('px', 6) + ' ' + cm.sp('py', 3)}>
                          {t('landing.mockup.table.employee', {}, { defaultValue: 'Employee' })}
                        </th>
                        <th className={cm.sp('px', 6) + ' ' + cm.sp('py', 3)}>
                          {t('landing.mockup.table.role', {}, { defaultValue: 'Role' })}
                        </th>
                        <th
                          className={
                            cm.sp('px', 6) + ' ' + cm.cn(cm.sp('py', 3), cm.textAlign('right'))
                          }
                        >
                          {t('landing.mockup.table.gross', {}, { defaultValue: 'Gross Pay' })}
                        </th>
                        <th
                          className={
                            cm.sp('px', 6) + ' ' + cm.cn(cm.sp('py', 3), cm.textAlign('right'))
                          }
                        >
                          {t('landing.mockup.table.taxes', {}, { defaultValue: 'Taxes' })}
                        </th>
                        <th
                          className={
                            cm.sp('px', 6) + ' ' + cm.cn(cm.sp('py', 3), cm.textAlign('right'))
                          }
                        >
                          {t('landing.mockup.table.net', {}, { defaultValue: 'Net Pay' })}
                        </th>
                        <th
                          className={
                            cm.sp('px', 6) + ' ' + cm.cn(cm.sp('py', 3), cm.textAlign('center'))
                          }
                        >
                          {t('landing.mockup.table.status', {}, { defaultValue: 'Status' })}
                        </th>
                      </tr>
                    </thead>
                    <tbody
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.tabularNumbers,
                        cm.divider('y'),
                        cm.dividerColor('outline-variant', 60),
                      )}
                    >
                      {MOCK_ROWS.map((row) => (
                        <tr
                          key={row.nameKey}
                          className={cm.when({ on: 'hover' }).bgColor('surface-container-low', 60)}
                        >
                          <td
                            className={
                              cm.sp('px', 6) +
                              ' ' +
                              cm.cn(
                                cm.sp('py', 4),
                                cm.fontWeight('medium'),
                                cm.textColor('on-surface'),
                                cm.whiteSpace('nowrap'),
                              )
                            }
                          >
                            {t(row.nameKey, {}, { defaultValue: row.defaultName })}
                          </td>
                          <td
                            className={
                              cm.sp('px', 6) +
                              ' ' +
                              cm.cn(
                                cm.sp('py', 4),
                                cm.textColor('on-surface-variant'),
                                cm.whiteSpace('nowrap'),
                              )
                            }
                          >
                            {t(row.roleKey, {}, { defaultValue: row.defaultRole })}
                          </td>
                          <td
                            className={
                              cm.sp('px', 6) + ' ' + cm.cn(cm.sp('py', 4), cm.textAlign('right'))
                            }
                          >
                            {row.gross}
                          </td>
                          <td
                            className={
                              cm.sp('px', 6) +
                              ' ' +
                              cm.cn(
                                cm.sp('py', 4),
                                cm.textAlign('right'),
                                cm.textColor('on-surface-variant'),
                              )
                            }
                          >
                            {row.taxes}
                          </td>
                          <td
                            className={
                              cm.sp('px', 6) +
                              ' ' +
                              cm.cn(
                                cm.sp('py', 4),
                                cm.textAlign('right'),
                                cm.fontWeight('medium'),
                                cm.textColor('on-surface'),
                              )
                            }
                          >
                            {row.net}
                          </td>
                          <td
                            className={
                              cm.sp('px', 6) + ' ' + cm.cn(cm.sp('py', 4), cm.textAlign('center'))
                            }
                          >
                            <span
                              className={cm.cn(
                                cm.display('inline-flex'),
                                cm.alignItems('center'),
                                cm.sp('px', 2),
                                cm.sp('py', 0.5),
                                cm.cornerRadius('default'),
                                cm.textSize('xs'),
                                cm.fontWeight('medium'),
                                row.ready
                                  ? cm.cn(
                                      cm.bgColor('secondary-light'),
                                      cm.textColor('secondary-dark'),
                                    )
                                  : cm.cn(
                                      cm.bgColor('surface-container-high'),
                                      cm.textColor('on-surface-variant'),
                                    ),
                              )}
                            >
                              {row.ready
                                ? t('landing.mockup.status.ready', {}, { defaultValue: 'Ready' })
                                : t(
                                    'landing.mockup.status.pending',
                                    {},
                                    { defaultValue: 'Pending' },
                                  )}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('mb', 32))}
        >
          <div className={cm.textCenter + ' ' + cm.sp('mb', 16)}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 4),
                cm.fontFamily('headline'),
              )}
            >
              {t(
                'landing.featuresHeading',
                {},
                { defaultValue: 'Precision engineered for finance teams' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.featuresSubheading',
                {},
                {
                  defaultValue:
                    'Everything you need to run payroll accurately, on time, every time.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('lg'),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('mb', 6),
                    f.iconTint,
                  )}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 3),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}>
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Stats band */}
        <section
          id="stats"
          className={cm.cn(
            cm.bgColor('primary-light', 40),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('primary-light'),
            cm.sp('py', 20),
            cm.sp('mb', 32),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(4),
                cm.textAlign('center'),
                cm.divider('x'),
                cm.dividerColor('primary-dark', 10),
              )}
            >
              {STATS.map((stat) => (
                <div key={stat.key} className={cm.sp('px', 4)}>
                  <p
                    className={cm.cn(
                      cm.textSize('4xl'),
                      cm.when({ from: 'md' }).textSize('5xl'),
                      cm.fontWeight('black'),
                      cm.textColor('primary-dark'),
                      cm.when({ dark: true }).textColor('primary'),
                      cm.tabularNumbers,
                      cm.sp('mb', 2),
                      cm.fontFamily('headline'),
                    )}
                  >
                    {stat.value}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      // #0a5e75 on #ecfdff (primary-light/40 over white) = 6.99:1
                      // (was /70: blends to #4e8e9e = 3.52:1, axe serious).
                      cm.textColor('primary-dark'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t(`landing.stats.${stat.key}`, {}, { defaultValue: stat.defaultLabel })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA strip */}
        <section
          className={cm.cn(
            cm.maxW('5xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pb', 24),
            cm.textAlign('center'),
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize('3xl'),
              cm.sp('mb', 4),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('headline'),
            )}
          >
            {t(
              'landing.ctaHeading',
              { appName: APP_NAME },
              { defaultValue: 'Run your next cycle on {{appName}}' },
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
                  'Free for 30 days. No credit card. Switch any time without losing your audit trail.',
              },
            )}
          </p>
          <Link
            to="/signup"
            className={cm.cn(
              cm.sp('px', 10),
              cm.sp('py', 4),
              cm.fontWeight('medium'),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.transition('colors'),
              cm.shadow('sm'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            {t('landing.heroCta', {}, { defaultValue: 'Start free trial' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 12),
          cm.sp('px', 6),
          cm.textSize('sm'),
          cm.bgColor('surface-container-low'),
          cm.textColor('on-surface-variant'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.flex({ direction: 'col', align: 'center', justify: 'between', gap: 'md' }),
            cm.rowGap(4),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
              cm.when({ from: 'md' }).alignItems('start'),
            )}
          >
            <BrandWordmark as="span" size="sm" footer />
            <p>
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}. Precise. Reliable. Auditable.' },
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
          </div>
          <nav
            aria-label={t('landing.footer.navLabel', {}, { defaultValue: 'Footer navigation' })}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
            )}
          >
            <Link
              to="/about"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}

export default Landing
