import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { VaultHeroCard } from '../components/VaultHeroCard.js'

const HERO_CHIPS = [
  { icon: 'lock', labelKey: 'landing.chips.aes', defaultLabel: 'AES-256' },
  { icon: 'visibility_off', labelKey: 'landing.chips.zero', defaultLabel: 'Zero-knowledge' },
  { icon: 'policy', labelKey: 'landing.chips.soc2', defaultLabel: 'SOC 2 Certified' },
]

const FEATURES = [
  {
    icon: 'auto_awesome',
    titleKey: 'landing.features.generator.title',
    titleDefault: 'Unguessable in one tap',
    bodyKey: 'landing.features.generator.body',
    bodyDefault:
      'Generate AES-256 keys, passphrases, and PINs entirely on-device — never logged, never synced in the clear.',
  },
  {
    icon: 'shield_lock',
    titleKey: 'landing.features.zero.title',
    titleDefault: 'Zero-knowledge by design',
    bodyKey: 'landing.features.zero.body',
    bodyDefault:
      'Your master password derives the encryption key locally. {{appName}} servers can never read your vault.',
  },
  {
    icon: 'group',
    titleKey: 'landing.features.share.title',
    titleDefault: 'Share without exposing',
    bodyKey: 'landing.features.share.body',
    bodyDefault:
      'Per-user envelope encryption, granular roles, and a tamper-proof audit trail for every shared vault.',
  },
]

const TRUST = [
  { value: '294M+', labelKey: 'landing.trust.items', defaultLabel: 'Items sealed' },
  { value: '0', labelKey: 'landing.trust.breaches', defaultLabel: 'Master breaches' },
  { value: '99.99%', labelKey: 'landing.trust.uptime', defaultLabel: 'Uptime' },
  { value: '11ms', labelKey: 'landing.trust.unlock', defaultLabel: 'Avg unlock' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface-container-low', 30),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('primary-light', undefined, 40),
        )}
      >
        <BrandWordmark size="lg" />
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            // AFTER cm.flex: twMerge keeps the last display class, so this
            // must come second or `flex` overrides `hidden` at every width.
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <a
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            href="#features"
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <a
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            href="#security"
          >
            {t('nav.security', {}, { defaultValue: 'Security' })}
          </a>
          <Link
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            to="/pricing"
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          {isAuthenticated ? (
            <Link
              to="/vault"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.bgColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.textColor('white'),
                cm.cornerRadius('lg'),
                cm.shadow('sm'),
                cm.transition('colors'),
                cm.when({ on: 'active' }).scale(95),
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
                  cm.fontWeight('semibold'),
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('inline'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.nav.signIn', {}, { defaultValue: 'Sign In' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.bgColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.textColor('white'),
                  cm.cornerRadius('lg'),
                  cm.shadow('sm'),
                  cm.transition('colors'),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                {t(
                  'landing.nav.cta',
                  { appName: APP_NAME },
                  { defaultValue: 'Get {{appName}} Free' },
                )}
              </Link>
            </>
          )}
        </div>
      </nav>

      <section
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 16),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.display('grid'),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.gap(12),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.maxW('2xl'))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.roundedFull,
                cm.alignSelf('start'),
                cm.bgColor('primary-light'),
                cm.textColor('primary-dark'),
                cm.borderWidth(),
                cm.borderColor('primary-light'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
                verified_user
              </span>
              {t('landing.hero.eyebrow', {}, { defaultValue: 'Trust-first password security' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.letterSpacing({ em: -0.02 }),
                cm.lineHeight({ ratio: 0.95 }),
                cm.textColor('on-surface'),
                cm.fontFamily('headline'),
                cm.fontWeight('bold'),
              )}
            >
              <span className={cm.fontWeight('extrabold')}>
                {t('landing.hero.headline.line1', {}, { defaultValue: 'Your secrets,' })}
              </span>
              <br />
              <span className={cm.fontWeight('extrabold')}>
                {t('landing.hero.headline.line2', {}, { defaultValue: 'sealed.' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('lg'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.hero.body',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Protect your digital life with zero-knowledge encryption. {{appName}} generates, stores, and auto-fills your passwords across every device — without ever holding the keys.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ gap: 'sm' }),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.bgColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.textColor('white'),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 20),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
              >
                {t(
                  'landing.hero.primaryCta',
                  { appName: APP_NAME },
                  { defaultValue: 'Get {{appName}} Free' },
                )}
              </Link>
              <a
                href="#features"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.bgColor('surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.textColor('primary'),
                  cm.borderWidth(),
                  cm.borderColor('primary-light'),
                  cm.cornerRadius('xl'),
                  cm.transition('all'),
                )}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  play_circle
                </span>
                {t('landing.hero.secondaryCta', {}, { defaultValue: 'See how it works' })}
              </a>
            </div>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }), cm.flexWrap('wrap'))}>
              {HERO_CHIPS.map((chip) => (
                <span
                  key={chip.icon}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor({ var: '--color-accent-emerald' }),
                      cm.textSize({ px: 18 }),
                    )}
                    aria-hidden="true"
                  >
                    {chip.icon}
                  </span>
                  {t(chip.labelKey, {}, { defaultValue: chip.defaultLabel })}
                </span>
              ))}
            </div>
          </div>
          <div className={cm.cn(cm.position('relative'))}>
            <VaultHeroCard
              itemCount={294}
              strengthScore={92}
              syncedLabel={t(
                'landing.hero.preview.synced',
                {},
                { defaultValue: 'Last sync 2 min ago · Mac, iPhone, Web' },
              )}
            />
            <div
              className={cm.cn(
                cm.sp('p', 5),
                cm.sp('mt', 4),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('primary-light', undefined, 40),
                cm.shadow('md'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                shield
              </span>
              <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    'landing.hero.preview.title',
                    {},
                    { defaultValue: 'Re-encrypted locally on every change' },
                  )}
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {APP_TAGLINE}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="features"
        className={cm.cn(cm.sp('px', 6), cm.sp('py', 16), cm.bgColor('surface'))}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.textCenter,
              cm.sp('mb', 12),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('common.whatYouGet', {}, { defaultValue: 'What you get' })}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.features.heading',
                {},
                { defaultValue: 'Crystalline security, surfaced as software.' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {FEATURES.map((f) => (
              <article
                key={f.icon}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.flex({ direction: 'col', gap: 'sm' }),
                  cm.accentCard({ tone: 'primary' }),
                  cm.bgColor('surface-container-low', 60),
                  cm.cornerRadius('2xl'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('p', 3),
                    cm.alignSelf('start'),
                    cm.bgColor('primary-light'),
                    cm.textColor('primary'),
                    cm.cornerRadius('xl'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}
                    aria-hidden="true"
                  >
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(f.titleKey, {}, { defaultValue: f.titleDefault })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(f.bodyKey, { appName: APP_NAME }, { defaultValue: f.bodyDefault })}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="security"
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.bgColor('primary-dark'),
          cm.textColor('white'),
        )}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'))}>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 6))}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor({ var: '--color-accent-emerald' }))}
              aria-hidden="true"
            >
              analytics
            </span>
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary-light'),
              )}
            >
              {t('landing.trust.heading', {}, { defaultValue: 'Trust by the numbers' })}
            </h3>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.divider('x'),
              cm.dividerColor('white', 10),
            )}
          >
            {TRUST.map((stat, i) => (
              <div
                key={stat.labelKey}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'xs' }),
                  cm.sp('px', 4),
                  i === 0 && cm.sp('pl', 0),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                    cm.textColor('primary-light', 70),
                  )}
                >
                  {t(stat.labelKey, {}, { defaultValue: stat.defaultLabel })}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('white'),
                  )}
                >
                  {stat.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.bgColor('surface'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('primary-light', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('mx', 'auto'),
            cm.gap(6),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <BrandWordmark size="sm" footer />
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'landing.footer.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} Security. All rights reserved.' },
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
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }), cm.flexWrap('wrap'))}>
            <Link
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              to="/privacy"
            >
              {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              to="/terms"
            >
              {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              to="/pricing"
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
