import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { ArcanumBrandMark } from '../components/ArcanumBrandMark.js'
import { SecretRow } from '../components/SecretRow.js'
import { SecretStatusPill } from '../components/SecretStatusPill.js'
import { VaultCard, type VaultCardData } from '../components/VaultCard.js'

const SAMPLE_VAULTS: VaultCardData[] = [
  {
    id: 'sample-prod',
    name: 'acme-prod',
    path: 'acme/prod/payments',
    environment: 'production',
    secretCount: 184,
    memberCount: 6,
    nextRotation: 'in 3 days',
    rotationTone: 'expiring',
    lastEvent: 'Rotated 2h ago',
  },
  {
    id: 'sample-staging',
    name: 'acme-staging',
    path: 'acme/staging/api',
    environment: 'staging',
    secretCount: 92,
    memberCount: 11,
    nextRotation: 'in 27 days',
    rotationTone: 'active',
    lastEvent: 'Locked 14m ago',
  },
  {
    id: 'sample-dev',
    name: 'acme-dev',
    path: 'acme/dev/local',
    environment: 'dev',
    secretCount: 47,
    memberCount: 23,
    nextRotation: 'never',
    rotationTone: 'inherited',
    lastEvent: 'Updated 4d ago',
  },
]

const SAMPLE_SECRETS = [
  {
    id: 'demo-stripe',
    key: 'STRIPE_SECRET_KEY',
    path: 'acme/prod/payments',
    value: 'sk_live_4eC39HqLyjWDarjtT1zdp7dc',
    status: 'active' as const,
    lastRotated: '3 days ago',
  },
  {
    id: 'demo-db',
    key: 'DATABASE_URL',
    path: 'acme/prod/db',
    value: 'postgres://prod:<redacted>@db.acme.internal:5432/core',
    status: 'expiring' as const,
    lastRotated: '88 days ago',
  },
  {
    id: 'demo-jwt',
    key: 'JWT_SIGNING_KEY',
    path: 'acme/prod/auth',
    value: 'mol_jwt_8d2fa6b31abc44e09c1f5e72a13b48e6',
    status: 'active' as const,
    lastRotated: '12 days ago',
  },
  {
    id: 'demo-deprecated',
    key: 'LEGACY_S3_KEY',
    path: 'acme/prod/legacy',
    value: 'AKIAIOSFODNN7EXAMPLEDEPRECATED',
    status: 'revoked' as const,
    lastRotated: '180 days ago',
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.minH('screen'),
        cm.overflow('hidden'),
        cm.bgColor('background'),
        cm.fontFamily('body'),
        cm.antialiased,
        'text-text',
      )}
    >
      <div className="glow-emerald" aria-hidden="true" />
      <div className="glow-violet" aria-hidden="true" />

      <header
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('flex'),
          cm.h(14),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('border', undefined, 60),
          cm.bgColor('surface', 40),
          cm.sp('px', 6),
          cm.backdropBlur('md'),
        )}
      >
        <Link to="/" className={cm.cn(cm.display('inline-flex'), cm.alignItems('baseline'))}>
          <ArcanumBrandMark size="md" />
        </Link>
        <nav
          className={cm.cn(
            cm.display('hidden'),
            cm.alignItems('center'),
            cm.gap(6),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            'text-muted',
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <a href="#vaults" className={cm.cn(cm.transition('colors'), 'hover:text-text')}>
            {t('landing.nav.vaults', {}, { defaultValue: 'Vaults' })}
          </a>
          <a href="#rotations" className={cm.cn(cm.transition('colors'), 'hover:text-text')}>
            {t('landing.nav.rotations', {}, { defaultValue: 'Rotations' })}
          </a>
          <a href="#audit" className={cm.cn(cm.transition('colors'), 'hover:text-text')}>
            {t('landing.nav.audit', {}, { defaultValue: 'Audit' })}
          </a>
          <Link to="/pricing" className={cm.cn(cm.transition('colors'), 'hover:text-text')}>
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
        </nav>
        <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
          {isAuthenticated ? (
            <Link
              to="/vaults"
              data-mol-id="landing-nav-dashboard"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(8),
                cm.alignItems('center'),
                cm.gap(1),
                cm.cornerRadius('default'),
                cm.bgColor('primary'),
                cm.sp('px', 3),
                cm.fontFamily('headline'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('on-primary'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                arrow_forward
              </span>
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.h(8),
                  cm.alignItems('center'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('surface'),
                  cm.sp('px', 3),
                  cm.fontFamily('headline'),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  'text-text',
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.h(8),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.cornerRadius('default'),
                  cm.bgColor('primary'),
                  cm.sp('px', 3),
                  cm.fontFamily('headline'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-primary'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                >
                  arrow_forward
                </span>
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mx', 'auto'),
          cm.maxW('6xl'),
          cm.sp('px', 6),
          cm.sp('pt', 20),
          cm.sp('pb', 12),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.alignItems('center'),
            cm.gap(6),
            cm.textAlign('center'),
          )}
        >
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 30),
              cm.bgColor('primary', 10),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
              shield_lock
            </span>
            {t(
              'landing.kicker',
              {},
              { defaultValue: 'Zero-knowledge secrets · AES-256 · Audit-ready' },
            )}
          </span>
          <h1
            className={cm.cn(
              cm.maxW('4xl'),
              cm.textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.lineHeight({ ratio: 0.95 }),
              cm.letterSpacing('tight'),
              'text-text',
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.when({ from: 'lg' }).textSize('7xl'),
            )}
          >
            {t('landing.heroLine1', {}, { defaultValue: 'Secrets die' })}{' '}
            <span className={cm.cn(cm.textColor('primary'))}>
              {t('landing.heroLine2', {}, { defaultValue: 'in the open.' })}
            </span>
          </h1>
          <p
            className={cm.cn(
              cm.maxW('2xl'),
              cm.fontFamily('body'),
              cm.textSize('base'),
              'text-muted',
              cm.when({ from: 'md' }).textSize('lg'),
            )}
          >
            {t(
              'landing.subhead',
              { appName: APP_NAME },
              {
                defaultValue:
                  '{{appName}} is a vault for the people who ship — encrypted secrets, signed rotations, and an audit trail your security team will actually read.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.sp('mt', 2),
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(3),
            )}
          >
            <Link
              to="/signup"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(11),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('md'),
                cm.bgColor('primary'),
                cm.sp('px', 5),
                cm.fontFamily('headline'),
                cm.fontWeight('bold'),
                cm.textColor('on-primary'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 20),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
              )}
            >
              {t('landing.cta', {}, { defaultValue: 'Create your vault' })}
              <span
                aria-hidden="true"
                className="material-symbols-outlined"
                style={{ fontSize: '1rem' }}
              >
                arrow_forward
              </span>
            </Link>
            <a
              href="#demo"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(11),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
                cm.sp('px', 5),
                cm.fontFamily('headline'),
                cm.fontWeight('semibold'),
                'text-text',
                cm.transition('colors'),
                cm.when({ on: 'hover' }).borderColor('primary'),
              )}
            >
              <span
                aria-hidden="true"
                className="material-symbols-outlined"
                style={{ fontSize: '1rem' }}
              >
                play_circle
              </span>
              {t('landing.watchDemo', {}, { defaultValue: 'Watch the 90s tour' })}
            </a>
          </div>
          <div
            className={cm.cn(
              cm.sp('mt', 2),
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.columnGap(6),
              cm.rowGap(2),
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted/80',
            )}
          >
            <span>{t('landing.proof.soc2', {}, { defaultValue: 'SOC 2 Type II' })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('landing.proof.iso', {}, { defaultValue: 'ISO 27001' })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('landing.proof.gdpr', {}, { defaultValue: 'GDPR-ready' })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('landing.proof.scim', {}, { defaultValue: 'SCIM 2.0' })}</span>
          </div>
        </div>
      </section>

      {/* Sample auth'd surface — gives logged-out visitors a peek at the inside. */}
      <section
        id="demo"
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mx', 'auto'),
          cm.maxW('6xl'),
          cm.sp('px', 6),
          cm.sp('pb', 16),
        )}
      >
        <div
          className={cm.cn(
            cm.overflow('hidden'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('border'),
            cm.bgColor('surface'),
            cm.shadow('2xl'),
          )}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('border'),
              cm.bgColor('surface-secondary'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.display('inline-block'),
                  cm.h(2),
                  cm.w(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('error'),
                )}
              />
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.display('inline-block'),
                  cm.h(2),
                  cm.w(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('warning'),
                )}
              />
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.display('inline-block'),
                  cm.h(2),
                  cm.w(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                )}
              />
              <span className={cm.cn(cm.sp('ml', 2))}>
                {t('landing.demo.path', {}, { defaultValue: 'arcanum › acme › prod › payments' })}
              </span>
            </div>
            <SecretStatusPill tone="production" />
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(3),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('border', undefined, 60),
              cm.sp('p', 4),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {SAMPLE_VAULTS.map((vault) => (
              <VaultCard key={vault.id} vault={vault} />
            ))}
          </div>
          <div className={cm.cn(cm.divider('y'), cm.dividerColor('border', 60))}>
            {SAMPLE_SECRETS.map((secret) => (
              <SecretRow key={secret.id} secret={secret} />
            ))}
          </div>
        </div>
      </section>

      {/* Feature triad */}
      <section
        id="vaults"
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mx', 'auto'),
          cm.maxW('6xl'),
          cm.sp('px', 6),
          cm.sp('pb', 20),
        )}
      >
        <div
          className={cm.cn(cm.display('grid'), cm.gap(4), cm.when({ from: 'md' }).gridColumns(3))}
        >
          {[
            {
              icon: 'lock',
              title: t(
                'landing.feature.vault.title',
                {},
                { defaultValue: 'Envelope-encrypted vaults' },
              ),
              body: t(
                'landing.feature.vault.body',
                {},
                {
                  defaultValue:
                    'Per-vault data keys wrapped by an AES-256 master. The server never sees your plaintext — even we cannot read your secrets.',
                },
              ),
            },
            {
              icon: 'autorenew',
              title: t('landing.feature.rotation.title', {}, { defaultValue: 'Signed rotations' }),
              body: t(
                'landing.feature.rotation.body',
                {},
                {
                  defaultValue:
                    'Schedule rotations per environment, ship signed webhooks to your CI, and watch every change land in the audit log.',
                },
              ),
            },
            {
              icon: 'history',
              title: t(
                'landing.feature.audit.title',
                {},
                { defaultValue: 'Audit trail you will read' },
              ),
              body: t(
                'landing.feature.audit.body',
                {},
                {
                  defaultValue:
                    'Who, when, from where, and why — every read, write, rotate, and revoke is searchable for seven years.',
                },
              ),
            },
          ].map((feature) => (
            <article
              key={feature.icon}
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(3),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
                cm.sp('p', 5),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).borderColor('primary', undefined, 50),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.h(9),
                  cm.w(9),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('md'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                )}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '1.25rem' }}>
                  {feature.icon}
                </span>
              </span>
              <h3
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  'text-text',
                )}
              >
                {feature.title}
              </h3>
              <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
                {feature.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Pricing teaser + CTA */}
      <section
        id="pricing"
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mx', 'auto'),
          cm.maxW('4xl'),
          cm.sp('px', 6),
          cm.sp('pb', 20),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.alignItems('center'),
            cm.gap(4),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('border'),
            cm.bgColor('surface'),
            cm.sp('p', 8),
            cm.textAlign('center'),
          )}
        >
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            {t(
              'landing.cta.kicker',
              {},
              { defaultValue: 'Free for 5 secrets · paid plans from $15/mo' },
            )}
          </span>
          <h2
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              'text-text',
              cm.when({ from: 'md' }).textSize('4xl'),
            )}
          >
            {t(
              'landing.cta.heading',
              {},
              { defaultValue: 'The vault your security team approves of.' },
            )}
          </h2>
          <Link
            to="/signup"
            className={cm.cn(
              cm.sp('mt', 2),
              cm.display('inline-flex'),
              cm.h(11),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('md'),
              cm.bgColor('primary'),
              cm.sp('px', 6),
              cm.fontFamily('headline'),
              cm.fontWeight('bold'),
              cm.textColor('on-primary'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 20),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
            )}
          >
            {t('landing.cta.button', {}, { defaultValue: 'Create your vault' })}
            <span
              aria-hidden="true"
              className="material-symbols-outlined"
              style={{ fontSize: '1rem' }}
            >
              arrow_forward
            </span>
          </Link>
        </div>
      </section>

      {/* Footer — the design's slate-950 three-part row: brand mark, mono
          uppercase links, © line. */}
      <footer
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mt', 24),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('primary', undefined, 10),
          cm.bgColor('surface', 60),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('mx', 'auto'),
            cm.display('flex'),
            cm.maxW('7xl'),
            cm.flexDirection('col'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.gap(4),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <Link to="/" className={cm.cn(cm.display('inline-flex'), cm.alignItems('baseline'))}>
            <ArcanumBrandMark size="md" />
          </Link>
          <nav
            className={cm.cn(
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(6),
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            <Link
              to="/about"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms' })}
            </Link>
          </nav>
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            {t(
              'landing.footer.copy',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '© {{year}} {{app}} · Fortified & encrypted.' },
            )}
            {' — Built with '}
            <a
              href="https://molecule.dev"
              target="_blank"
              rel="noopener noreferrer"
              className={cm.cn(
                cm.textTransform('normal'),
                cm.letterSpacing('normal'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.fontWeight('medium'),
              )}
            >
              Molecule.dev
            </a>
          </p>
        </div>
      </footer>
    </div>
  )
}

export default Landing
