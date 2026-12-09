import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { NimbusBrandMark } from '../components/NimbusBrandMark.js'

interface FeatureCard {
  glyph: string
  titleKey: string
  bodyKey: string
  defaultTitle: string
  defaultBody: string
}

const FEATURES: FeatureCard[] = [
  {
    glyph: 'cloud_sync',
    titleKey: 'landing.features.sync.title',
    bodyKey: 'landing.features.sync.body',
    defaultTitle: 'Continuous sync, zero spinners',
    defaultBody:
      'Files appear on every signed-in device the instant you save them — no refresh dance, no half-uploaded ghosts.',
  },
  {
    glyph: 'lock',
    titleKey: 'landing.features.encryption.title',
    bodyKey: 'landing.features.encryption.body',
    defaultTitle: 'End-to-end encryption',
    defaultBody:
      'Every byte is sealed in transit and at rest with a unique key only you control. We never see your files.',
  },
  {
    glyph: 'workspaces',
    titleKey: 'landing.features.collab.title',
    bodyKey: 'landing.features.collab.body',
    defaultTitle: 'Spaces, not folders',
    defaultBody:
      'Group teammates around a campaign, a quarter, a launch. Permissions follow the work, not the file tree.',
  },
  {
    glyph: 'visibility',
    titleKey: 'landing.features.preview.title',
    bodyKey: 'landing.features.preview.body',
    defaultTitle: 'Preview anything, instantly',
    defaultBody:
      'PDFs, decks, raw video, RAW photos — they all render inline in the browser without a download round-trip.',
  },
]

interface TrustMetric {
  glyph: string
  valueKey: string
  defaultValue: string
  labelKey: string
  defaultLabel: string
}

const TRUST_METRICS: TrustMetric[] = [
  {
    glyph: 'cloud_done',
    valueKey: 'landing.trust.uptime.value',
    defaultValue: '99.99%',
    labelKey: 'landing.trust.uptime.label',
    defaultLabel: 'Uptime SLA',
  },
  {
    glyph: 'lock',
    valueKey: 'landing.trust.encryption.value',
    defaultValue: 'AES-256',
    labelKey: 'landing.trust.encryption.label',
    defaultLabel: 'End-to-end encrypted',
  },
  {
    glyph: 'public',
    valueKey: 'landing.trust.regions.value',
    defaultValue: '14 regions',
    labelKey: 'landing.trust.regions.label',
    defaultLabel: 'Global edge network',
  },
  {
    glyph: 'verified',
    valueKey: 'landing.trust.compliance.value',
    defaultValue: 'SOC 2 + HIPAA',
    labelKey: 'landing.trust.compliance.label',
    defaultLabel: 'Audited & compliant',
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.overflow('hidden', 'x'),
        cm.position('relative'),
      )}
    >
      {/* Atmospheric glows (Stitch design: nimbus-glow teal top-right, blue mid-left) */}
      <div
        aria-hidden="true"
        className={cm.cn(cm.pointerEvents('none'), cm.position('absolute'), cm.zIndex(-10))}
        style={{
          width: 600,
          height: 600,
          top: -100,
          right: -100,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--color-tertiary-fixed) 15%, transparent) 0%, transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className={cm.cn(cm.pointerEvents('none'), cm.position('absolute'), cm.zIndex(-10))}
        style={{
          width: 600,
          height: 600,
          bottom: '20%',
          left: -200,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--color-primary) 5%, transparent) 0%, transparent 70%)',
        }}
      />
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.h(20),
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('left', 0),
          cm.offset('right', 0),
          cm.zIndex(50),
          cm.maxW({ px: 1440 }),
          cm.sp('mx', 'auto'),
          cm.bgColor('surface', 80),
          cm.backdropBlur('xl'),
        )}
      >
        <Link
          to="/"
          data-mol-id="landing-logo"
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}
        >
          <NimbusBrandMark size="sm" showIcon />
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.textSize('sm'),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <a
            href="#features"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <a
            href="#pricing"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </a>
          <Link
            to="/about"
            data-mol-id="landing-nav-about"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          {isAuthenticated ? (
            <Link
              to="/files"
              data-mol-id="landing-go-dashboard"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('tertiary-container'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                data-mol-id="landing-signin"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('inline'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.nav.logIn', {}, { defaultValue: 'Log In' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="landing-signup"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('tertiary-container'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('common.getStarted', {}, { defaultValue: 'Get started' })}
              </Link>
            </>
          )}
        </div>
      </nav>

      <main
        className={cm.cn(
          cm.sp('pt', 24),
          cm.sp('pb', 24),
          cm.sp('pt', 32),
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 12),
          cm.maxW({ px: 1440 }),
          cm.sp('mx', 'auto'),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 16 }),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.roundedFull,
                cm.fontWeight('semibold'),
                cm.display('inline-flex'),
                cm.w('fit'),
                cm.bgColor('surface-container-low'),
                cm.textColor('primary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>auto_awesome</span>
              {t(
                'landing.hero.eyebrow',
                { appName: APP_NAME },
                { defaultValue: 'Introducing {{appName}} v2' },
              )}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 0.95 }),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.hero.titleLead', {}, { defaultValue: 'Everything in' })}{' '}
              <span
                className={cm.cn(
                  cm.textColor('transparent'),
                  cm.bgClip('text'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('tertiary-container'),
                )}
              >
                {t('landing.hero.titleAccent', {}, { defaultValue: 'reach.' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.maxW('lg'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.hero.body',
                { tagline: APP_TAGLINE },
                {
                  defaultValue:
                    'The weightless archive for your digital life. Unified cloud storage that feels like breathing fresh air. No clutter, just clarity.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-cta-primary"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('tertiary-container'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 20),
                )}
              >
                {t('landing.hero.primaryCta', {}, { defaultValue: 'Start free — 15 GB' })}
                <span className="material-symbols-outlined">arrow_forward</span>
              </Link>
              <a
                href="#features"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-high'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-variant'),
                  cm.transition('colors'),
                )}
              >
                <span className="material-symbols-outlined">play_circle</span>
                {t('landing.hero.secondaryCta', {}, { defaultValue: 'See how it works' })}
              </a>
            </div>
          </div>

          <div className={cm.position('relative')}>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.gradientDirection('tr'),
                cm.gradientFrom('primary-container', 20),
                cm.gradientTo('tertiary-fixed', 20),
                cm.blur('3xl'),
                cm.cornerRadius({ rem: 3 }),
                cm.rotate(3),
              )}
            />
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.position('relative'),
                cm.zIndex(10),
                cm.cornerRadius({ rem: 2 }),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.shadow('2xl'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('pb', 4),
                  cm.sp('px', 2),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('surface-container-high', undefined, 50),
                  cm.sp('mb', 4),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(3),
                    cm.h(3),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-high'),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.w(3),
                    cm.h(3),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-high'),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.w(3),
                    cm.h(3),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-high'),
                  )}
                />
              </div>
              <div
                className={cm.cn(
                  cm.grid({ cols: 12, gap: 4 }),
                  cm.h('auto'),
                  cm.when({ from: 'lg' }).h({ px: 400 }),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'xs' }),
                    cm.sp('p', 3),
                    cm.columnSpan(3),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('p', 2),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-highest'),
                      cm.textColor('primary'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      folder_open
                    </span>
                    {t('landing.preview.myArchive', {}, { defaultValue: 'My Archive' })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('p', 2),
                      cm.textSize('sm'),
                      cm.cornerRadius('lg'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>group</span>
                    {t('status.shared', {}, { defaultValue: 'Shared' })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('p', 2),
                      cm.textSize('sm'),
                      cm.cornerRadius('lg'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>star</span>
                    {t('status.starred', {}, { defaultValue: 'Starred' })}
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'md' }),
                    cm.columnSpan(9),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('p', 3),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                    <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
                      {t('landing.preview.recentFiles', {}, { defaultValue: 'Recent Files' })}
                    </h3>
                    <div className={cm.cn(cm.flex({ gap: 'xs' }))}>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('on-surface-variant'),
                          cm.bgColor('surface-container-low'),
                          cm.sp('p', 1.5),
                          cm.cornerRadius('lg'),
                        )}
                      >
                        grid_view
                      </span>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('outline'),
                          cm.bgColor('surface-container-lowest'),
                          cm.sp('p', 1.5),
                          cm.cornerRadius('lg'),
                        )}
                      >
                        view_list
                      </span>
                    </div>
                  </div>
                  <div className={cm.cn(cm.grid({ cols: 3, gap: 3 }))}>
                    {[
                      {
                        glyph: 'image',
                        tile: cm.cn(cm.bgColor('primary-container', 10), cm.textColor('primary')),
                        name: 'Q3_Campaign.png',
                        meta: '2.4 MB',
                      },
                      {
                        glyph: 'description',
                        tile: cm.cn(cm.bgColor('tertiary-container', 10), cm.textColor('tertiary')),
                        name: 'Project_Brief.pdf',
                        meta: '1.1 MB',
                      },
                      {
                        glyph: 'folder',
                        tile: cm.cn(
                          cm.bgColor('secondary-container', 20),
                          cm.textColor('secondary'),
                        ),
                        name: 'Brand Assets',
                        meta: '12 items',
                      },
                    ].map((file) => (
                      <div
                        key={file.name}
                        className={cm.cn(
                          cm.flex({ direction: 'col', justify: 'between' }),
                          cm.sp('p', 3),
                          cm.h(32),
                          cm.when({ from: 'sm' }).h('auto'),
                          cm.when({ from: 'sm' }).aspectRatio('square'),
                          cm.cornerRadius('xl'),
                          cm.bgColor('surface-container-low'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                          cm.transition('colors'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.w(10),
                            cm.h(10),
                            cm.cornerRadius('lg'),
                            file.tile,
                          )}
                        >
                          <span
                            className="material-symbols-outlined"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                          >
                            {file.glyph}
                          </span>
                        </span>
                        <div>
                          <p
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('semibold'),
                              cm.textTruncate,
                            )}
                          >
                            {file.name}
                          </p>
                          <p
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.sp('mt', 1),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            {file.meta}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Social proof (Stitch design: grayscale logo band) */}
      <section
        className={cm.cn(
          cm.sp('py', 12),
          cm.bgColor('surface'),
          cm.w('full'),
          cm.borderWidth(undefined, 'y'),
          cm.borderColor('outline-variant', undefined, 20),
        )}
        data-mol-id="landing-social-proof"
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center' }),
            cm.maxW({ px: 1440 }),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.sp('mb', 8),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('outline'),
            )}
          >
            {t('landing.socialProof', {}, { defaultValue: 'Trusted by weightless teams' })}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
              cm.gap(12),
              cm.when({ from: 'md' }).gap(24),
              cm.opacity(50),
              cm.grayscale(),
            )}
          >
            {[
              { glyph: 'api', name: 'Acme Corp' },
              { glyph: 'public', name: 'Globex' },
              { glyph: 'layers', name: 'Soylent' },
              { glyph: 'token', name: 'Initech' },
            ].map((logo) => (
              <span
                key={logo.name}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  {logo.glyph}
                </span>
                {logo.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section
        id="features"
        className={cm.cn(cm.sp('py', 16), cm.bgColor('surface-container-low'), cm.w('full'))}
      >
        <div
          className={cm.cn(
            cm.maxW({ px: 1440 }),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.textCenter,
              cm.sp('mb', 12),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
              )}
            >
              {t(
                'landing.features.eyebrow',
                { appName: APP_NAME },
                { defaultValue: 'Why {{appName}}' },
              )}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.features.title',
                {},
                { defaultValue: 'Storage that gets out of your way.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.maxW('xl'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.features.body',
                {},
                {
                  defaultValue:
                    'Built for individuals and teams who want their files to feel weightless — fast to find, safe to share, and a joy to organise.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 6 }),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.titleKey}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'sm' }),
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('all'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.sp('mb', 2),
                    cm.cornerRadius('xl'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('tertiary-container'),
                    cm.textColor('on-primary'),
                    cm.textSize('2xl'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">{f.glyph}</span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(f.titleKey, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(f.bodyKey, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={cm.cn(cm.sp('py', 12), cm.bgColor('surface'), cm.w('full'))}>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
            cm.maxW({ px: 1440 }),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 4),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('semibold'),
              cm.textColor('outline'),
            )}
          >
            {t(
              'landing.trustHeadline',
              {},
              { defaultValue: 'Built for teams who measure twice and ship once' },
            )}
          </p>
          <div
            className={cm.cn(
              cm.grid({ cols: 2, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.w('full'),
            )}
          >
            {TRUST_METRICS.map((m) => (
              <div
                key={m.valueKey}
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
                  cm.sp('p', 4),
                  cm.textCenter,
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('primary'))}
                  aria-hidden="true"
                >
                  {m.glyph}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.tabularNumbers,
                  )}
                >
                  {t(m.valueKey, {}, { defaultValue: m.defaultValue })}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(m.labelKey, {}, { defaultValue: m.defaultLabel })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="pricing"
        className={cm.cn(
          cm.sp('py', 16),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('tertiary-container'),
          cm.textColor('on-primary'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
            cm.textCenter,
            cm.maxW({ px: 1440 }),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.cta.title', {}, { defaultValue: 'Lift the clutter. Keep the work.' })}
          </h2>
          <p className={cm.cn(cm.textSize('lg'), cm.maxW('xl'), cm.textColor('on-primary', 85))}>
            {t(
              'landing.cta.body',
              { appName: APP_NAME },
              {
                defaultValue:
                  'Start with 15 GB free. Upgrade to Pro for 200 GB or invite your team to a shared space — all with the same fluid {{appName}} experience.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'md' }),
              cm.when({ from: 'sm' }).flexDirection('row'),
            )}
          >
            <Link
              to="/signup"
              data-mol-id="landing-cta-bottom"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.bgColor('on-primary'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              {t('landing.cta.primary', {}, { defaultValue: 'Create your archive' })}
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('on-primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('on-primary', 10),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </div>
        </div>
      </section>

      <footer className={cm.cn(cm.sp('py', 12), cm.bgColor('surface-container-low'), cm.w('full'))}>
        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.w('full'),
            cm.maxW({ px: 1440 }),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
          )}
        >
          <div
            className={cm.cn(cm.stack(2), cm.columnSpan(2), cm.when({ from: 'md' }).columnSpan(1))}
          >
            <NimbusBrandMark size="sm" showIcon />
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.footer.copyright',
                { year: new Date().getFullYear(), appName: APP_NAME },
                { defaultValue: '© {{year}} {{appName}}. Built for the weightless.' },
              )}
            </p>
          </div>
          <div className={cm.cn(cm.stack(2))}>
            <h4 className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
              {t('landing.footer.legal', {}, { defaultValue: 'Legal' })}
            </h4>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.privacy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.terms', {}, { defaultValue: 'Terms of Service' })}
            </Link>
          </div>
          <div className={cm.cn(cm.stack(2))}>
            <h4 className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
              {t('landing.footer.product', {}, { defaultValue: 'Product' })}
            </h4>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div className={cm.cn(cm.stack(2))}>
            <h4 className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
              {t('landing.footer.connect', {}, { defaultValue: 'Connect' })}
            </h4>
            <a
              href="https://molecule.dev"
              target="_blank"
              rel="noopener noreferrer"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.builtWith', {}, { defaultValue: 'Built with Molecule.dev' })}
            </a>
            <Link
              to="/signup"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('common.getStarted', {}, { defaultValue: 'Get started' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
