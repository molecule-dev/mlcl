import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { SAMPLE_PHOTOS } from '../lib/sample-photos.js'

/**
 * Landing — translated from reference/flagship-apps-designs/design-photo-sharing-landing.html
 * ("Obscura" editorial photography journal): fixed blurred-paper nav with an
 * italic-serif brand, a 4/8 hero split (italic Newsreader headline left, large
 * stage-toned "print" with a hover EXIF overlay right), a border-t "Featured
 * this week" trio with an italic pull-quote, a full-bleed primary sign-up
 * band, and a mono-uppercase footer. Sample photographs render as
 * stage-toned gradient stand-ins (the template ships no raster assets) —
 * see `.photo-tone-*` in theme.css.
 */

const FEATURED = [
  { photo: SAMPLE_PHOTOS[1], tone: 'photo-tone-warm' },
  { photo: SAMPLE_PHOTOS[2], tone: 'photo-tone-cool' },
  { photo: SAMPLE_PHOTOS[4], tone: 'photo-tone-stage' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const heroPhoto = SAMPLE_PHOTOS[0]
  const year = new Date().getFullYear()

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
          cm.bgColor('background', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.flexWrap('wrap'),
            cm.columnGap(6),
            cm.rowGap(2),
            cm.mxAuto,
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }), cm.minW(0))}>
            <BrandWordmark size="lg" />
            <div
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
                cm.flex({ gap: 'lg' }),
              )}
            >
              <Link
                to="/explore"
                className={cm.cn(
                  cm.textColor('primary'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('primary'),
                  cm.sp('pb', 1),
                  cm.fontWeight('medium'),
                  cm.transition('all'),
                  cm.duration(200),
                )}
              >
                {t('landing.navCurated', {}, { defaultValue: 'Curated' })}
              </Link>
              <Link
                to="/galleries"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('opacity'),
                  cm.duration(300),
                )}
              >
                {t('landing.navGalleries', {}, { defaultValue: 'Galleries' })}
              </Link>
              <Link
                to="/pricing"
                data-mol-id="nav-pricing"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('opacity'),
                  cm.duration(300),
                )}
              >
                {t('landing.pricingLink', {}, { defaultValue: 'Pricing' })}
              </Link>
            </div>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW(0))}>
            {isAuthenticated ? (
              <Link
                to="/explore"
                className={cm.cn(
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('default'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.whiteSpace('nowrap'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('opacity'),
                    cm.duration(300),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.whiteSpace('nowrap'),
                    cm.flexShrink(0),
                    cm.sp('px', 6),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('default'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.getStarted', { app: APP_NAME }, { defaultValue: 'Join {{app}}' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — 4/8 split: italic serif headline left, stage print with EXIF overlay right */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(12),
            cm.alignItems('center'),
            cm.sp('py', 16),
            cm.when({ from: 'lg' }).sp('py', 24),
          )}
        >
          <div
            className={cm.cn(cm.when({ from: 'lg' }).columnSpan(4), cm.spaceBetween(8, 'vertical'))}
          >
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'lg' }).textSize('6xl'),
                cm.when({ from: 'xl' }).textSize('7xl'),
                cm.italic,
                cm.fontWeight('light'),
                cm.lineHeight('tight'),
                cm.textColor('on-surface'),
              )}
              style={{ fontFamily: 'var(--font-headline)' }}
            >
              {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                { app: APP_NAME },
                {
                  defaultValue:
                    '{{app}} is a quiet, gallery-grade place for photographers. Share albums with intact metadata, browse curator-led editorial galleries, and let the photographs breathe.',
                },
              )}
            </p>
            <div className={cm.sp('pt', 4)}>
              <Link
                to="/signup"
                data-mol-id="hero-cta"
                className={cm.cn(
                  cm.display('inline-block'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('on-surface'),
                  cm.sp('pb', 1),
                  cm.textColor('on-surface'),
                  cm.fontWeight('medium'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Start sharing' })}
              </Link>
            </div>
          </div>

          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(8),
              cm.position('relative'),
              'group',
            )}
          >
            <div
              className={cm.cn(
                'photo-tone-warm',
                cm.w('full'),
                cm.aspectRatio([3, 2]),
                cm.cornerRadius('default'),
                cm.shadow('xl'),
                cm.position('relative'),
                cm.overflow('hidden'),
              )}
              role="img"
              aria-label={heroPhoto.title}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.sp('m', 'auto'),
                  cm.w('fit'),
                  cm.h('fit'),
                  cm.textSize('8xl'),
                  cm.textColor('white', 25),
                  cm.when({ group: 'hover' }).scale(105),
                  cm.transition('transform'),
                  cm.duration(700),
                )}
                aria-hidden="true"
              >
                image
              </span>
            </div>
            {/* EXIF overlay */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 6),
                cm.offset('right', 6),
                cm.bgColor('stage', 80),
                cm.backdropBlur('sm'),
                cm.sp('p', 4),
                cm.cornerRadius('default'),
                cm.textColor('white', 90),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.shadow('lg'),
                cm.opacity(0),
                cm.when({ group: 'hover' }).opacity(100),
                cm.transition('opacity'),
                cm.duration(300),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(2),
                  cm.columnGap(6),
                  cm.rowGap(2),
                  cm.textAlign('left'),
                )}
              >
                <span className={cm.textColor('exif')}>
                  {t('photo.exif.camera', {}, { defaultValue: 'Camera' })}
                </span>
                <span>{heroPhoto.exif.camera}</span>
                <span className={cm.textColor('exif')}>
                  {t('photo.exif.lens', {}, { defaultValue: 'Lens' })}
                </span>
                <span>{heroPhoto.exif.lens}</span>
                <span className={cm.textColor('exif')}>
                  {t('landing.exifSettings', {}, { defaultValue: 'Settings' })}
                </span>
                <span>
                  {heroPhoto.exif.aperture} · {heroPhoto.exif.shutter_speed} · {heroPhoto.exif.iso}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Featured this week — italic pull-quote + 3-up editorial grid */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 20),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 60),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ justify: 'between', align: 'end' }),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.sp('mb', 12),
            )}
          >
            <div className={cm.maxW('xl')}>
              <h2
                className={cm.cn(cm.textSize('3xl'), cm.textColor('on-surface'), cm.sp('mb', 4))}
                style={{ fontFamily: 'var(--font-headline)' }}
              >
                {t('landing.featuredHeading', {}, { defaultValue: 'Featured this week' })}
              </h2>
              <p
                className={cm.cn(
                  cm.italic,
                  cm.textSize('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.borderWidth(2, 'left'),
                  cm.borderColor('primary'),
                  cm.sp('pl', 4),
                )}
                style={{ fontFamily: 'var(--font-headline)' }}
              >
                {t(
                  'landing.featuredQuote',
                  {},
                  {
                    defaultValue:
                      '"Photography takes an instant out of time, altering life by holding it still."',
                  },
                )}
              </p>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(8),
            )}
          >
            {FEATURED.map(({ photo, tone }, i) => (
              <Link
                key={photo.id}
                to="/signup"
                data-mol-id={i === 0 ? 'featured-photo-card' : undefined}
                className={cm.cn('group', cm.display('block'), cm.cursor('pointer'))}
              >
                <div
                  className={cm.cn(
                    cm.overflow('hidden'),
                    cm.cornerRadius('default'),
                    cm.sp('mb', 4),
                    cm.bgColor('background-secondary'),
                    cm.aspectRatio([4, 5]),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  <div
                    className={cm.cn(
                      tone,
                      cm.w('full'),
                      cm.h('full'),
                      cm.when({ group: 'hover' }).scale(105),
                      cm.transition('transform'),
                      cm.duration(700),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('6xl'),
                        cm.textColor('white', 25),
                      )}
                      aria-hidden="true"
                    >
                      image
                    </span>
                  </div>
                </div>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <span
                    className={cm.cn(
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.textTransform('uppercase'),
                      cm.flexShrink(0),
                    )}
                    aria-hidden="true"
                  >
                    {photo.author.slice(0, 1)}
                  </span>
                  <div className={cm.minW(0)}>
                    <h3
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.textColor('on-surface'),
                        cm.when({ group: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                        cm.textTruncate,
                      )}
                      style={{ fontFamily: 'var(--font-headline)' }}
                    >
                      {photo.title}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.textTruncate,
                      )}
                    >
                      {photo.author}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Sign-up band — full-bleed primary */}
        <section
          className={cm.cn(
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.sp('py', 20),
            cm.sp('mt', 12),
          )}
        >
          <div className={cm.cn(cm.maxW('4xl'), cm.mxAuto, cm.sp('px', 6), cm.textAlign('center'))}>
            <h2
              className={cm.cn(cm.italic, cm.textSize('4xl'), cm.sp('mb', 6))}
              style={{ fontFamily: 'var(--font-headline)' }}
            >
              {t('landing.joinHeading', { app: APP_NAME }, { defaultValue: 'Join {{app}}' })}
            </h2>
            {/* Full on-primary, not /80: white at 80% over bronze #996013 = 3.96:1 (axe fail); full white = 5.20:1 */}
            <p
              className={cm.cn(
                cm.textColor('on-primary'),
                cm.sp('mb', 8),
                cm.maxW('lg'),
                cm.sp('mx', 'auto'),
                cm.textSize('lg'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Free for your first 5 photos and 5 albums. Pro plans start at $15/month. No ad networks, no model training, no surprises.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="cta-signup"
              className={cm.cn(
                cm.display('inline-block'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.cornerRadius('default'),
                cm.fontWeight('medium'),
                cm.when({ on: 'hover' }).bgColor('background-secondary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.ctaButton', {}, { defaultValue: 'Create your portfolio' })}
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.bgColor('background'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 60),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.justifyContent('between'),
            cm.alignItems('center'),
            cm.gap(8),
            cm.sp('py', 12),
          )}
        >
          <BrandWordmark as="span" size="sm" footer />
          <div
            className={cm.cn(
              cm.flex({ gap: 'md' }),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
              cm.gap(6),
            )}
          >
            <Link
              to="/galleries"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('landing.navGalleries', {}, { defaultValue: 'Galleries' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footerPrivacy', {}, { defaultValue: 'Privacy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footerTerms', {}, { defaultValue: 'Terms' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.textAlign('center'),
            )}
          >
            {/* App-scoped key: the shared `common.copyrightBuiltWithMolecule`
                already contains ". Built with Molecule.dev", which duplicated
                the sibling link below. */}
            {t(
              'landing.copyright',
              { year, app: APP_NAME },
              { defaultValue: '© {{year}} {{app}}' },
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
          </div>
        </div>
      </footer>
    </div>
  )
}
