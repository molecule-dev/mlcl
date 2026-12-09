import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { PublicNav } from '../components/PublicNav.js'

const FEATURES = [
  {
    key: 'tracks',
    defaultTitle: 'Unlimited tracks',
    defaultBody:
      'Layer audio, MIDI, and instrument lanes. Mute, solo, and arm with single keystrokes.',
    icon: 'view_stream',
    get tint() {
      return getClassMap().textColor('violet-400')
    },
  },
  {
    key: 'samples',
    defaultTitle: '20k royalty-free samples',
    defaultBody:
      'Loops, one-shots, vocals, foley. Tag by key and BPM, drag straight onto the timeline.',
    icon: 'library_music',
    get tint() {
      return getClassMap().textColor('pink-400')
    },
  },
  {
    key: 'mixer',
    defaultTitle: 'Studio-grade mixer',
    defaultBody:
      'Channel strips, send routing, FX racks, and meter visualisation that updates at 60 Hz.',
    icon: 'tune',
    get tint() {
      return getClassMap().textColor('cyan-400')
    },
  },
  {
    key: 'collab',
    defaultTitle: 'Live collaboration',
    defaultBody: 'Co-write in real time. See cursors, hear edits, never overwrite a take.',
    icon: 'group',
    get tint() {
      return getClassMap().textColor('emerald-400')
    },
  },
] as const

const STATS = [
  {
    key: 'producers',
    defaultLabel: 'Producers',
    value: '120k',
    get tint() {
      return getClassMap().textColor('on-surface')
    },
  },
  {
    key: 'projects',
    defaultLabel: 'Tracks shipped',
    value: '4.7M',
    get tint() {
      return getClassMap().textColor({ var: '--daw-track-audio' })
    },
  },
  {
    key: 'plugins',
    defaultLabel: 'Built-in FX',
    value: '60',
    get tint() {
      return getClassMap().textColor({ var: '--daw-secondary-hover' })
    },
  },
]

/** Hero mockup tracks — colored clips echoing the editor timeline (decorative). */
const MOCKUP_TRACKS = [
  {
    name: 'Synth',
    get tint() {
      return getClassMap().textColor({ var: '--daw-primary-hover' })
    },
    clips: [
      {
        get left() {
          return getClassMap().offset('left', 4)
        },
        get width() {
          return getClassMap().w(32)
        },
        get tint() {
          return getClassMap().cn(
            getClassMap().bgColor({ var: '--daw-primary' }, 40),
            getClassMap().borderColor({ var: '--daw-primary' }, undefined, 50),
          )
        },
      },
      {
        get left() {
          return getClassMap().offset('left', 40)
        },
        get width() {
          return getClassMap().w(48)
        },
        get tint() {
          return getClassMap().cn(
            getClassMap().bgColor({ var: '--daw-primary' }, 40),
            getClassMap().borderColor({ var: '--daw-primary' }, undefined, 50),
          )
        },
      },
    ],
  },
  {
    name: 'Bass',
    get tint() {
      return getClassMap().textColor({ var: '--daw-track-audio' })
    },
    clips: [
      {
        get left() {
          return getClassMap().offset('left', 10)
        },
        get width() {
          return getClassMap().w(64)
        },
        get tint() {
          return getClassMap().cn(
            getClassMap().bgColor({ var: '--daw-track-audio' }, 40),
            getClassMap().borderColor({ var: '--daw-track-audio' }, undefined, 50),
          )
        },
      },
    ],
  },
  {
    name: 'Drums',
    get tint() {
      return getClassMap().textColor('orange-400')
    },
    clips: [
      {
        get left() {
          return getClassMap().offset('left', 4)
        },
        get width() {
          return getClassMap().w(16)
        },
        get tint() {
          return getClassMap().cn(
            getClassMap().bgColor('orange-400', 40),
            getClassMap().borderColor('orange-400', undefined, 50),
          )
        },
      },
      {
        get left() {
          return getClassMap().offset('left', 24)
        },
        get width() {
          return getClassMap().w(16)
        },
        get tint() {
          return getClassMap().cn(
            getClassMap().bgColor('orange-400', 40),
            getClassMap().borderColor('orange-400', undefined, 50),
          )
        },
      },
      {
        get left() {
          return getClassMap().offset('left', 44)
        },
        get width() {
          return getClassMap().w(16)
        },
        get tint() {
          return getClassMap().cn(
            getClassMap().bgColor('orange-400', 40),
            getClassMap().borderColor('orange-400', undefined, 50),
          )
        },
      },
    ],
  },
  {
    name: 'Vocals',
    get tint() {
      return getClassMap().textColor('emerald-400')
    },
    clips: [
      {
        get left() {
          return getClassMap().offset('left', 48)
        },
        get width() {
          return getClassMap().w(40)
        },
        get tint() {
          return getClassMap().cn(
            getClassMap().bgColor('emerald-400', 40),
            getClassMap().borderColor('emerald-400', undefined, 50),
          )
        },
      },
    ],
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <PublicNav />

      <main>
        {/* Hero — violet grid wash over the ink gradient, split copy/mockup */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.gradientDirection('b'),
              cm.gradientFrom({ var: '--fugue-bg' }),
              cm.gradientTo({ var: '--fugue-surface' }),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), 'fugue-hero-grid')}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.sp('pt', 20),
              cm.sp('pb', 24),
              cm.when({ from: 'md' }).sp('pt', 24),
              cm.when({ from: 'md' }).sp('pb', 32),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(2),
                cm.gap(16),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.spaceBetween(8, 'vertical'))}>
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.bgColor({ var: '--daw-primary' }, 12),
                    cm.textColor({ var: '--daw-primary-hover' }),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    graphic_eq
                  </span>
                  {t(
                    'landing.eyebrow',
                    {},
                    { defaultValue: 'Browser DAW · multi-track · sample library' },
                  )}
                </div>
                <h1
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('black'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight('tight'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textColor('transparent'),
                      cm.bgClip('text'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom({ var: '--daw-primary-hover' }),
                      cm.gradientTo({ var: '--daw-secondary-hover' }),
                    )}
                  >
                    {t('landing.heroTitleLead', {}, { defaultValue: 'Layer' })}
                  </span>{' '}
                  {t('landing.heroTitleRest', {}, { defaultValue: 'everything, lose nothing.' })}
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.when({ from: 'md' }).textSize('xl'),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('lg'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    {},
                    {
                      defaultValue:
                        'A studio-grade browser DAW. Layer audio, MIDI, and FX without leaving the tab — every edit non-destructive, every render in the cloud.',
                    },
                  )}
                </p>
                <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                  <Link
                    to="/signup"
                    data-mol-id="landing-hero-cta"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('bold'),
                      cm.whiteSpace('nowrap'),
                      cm.cornerRadius('full'),
                      cm.transition('all'),
                      cm.bgColor({ var: '--daw-primary' }),
                      cm.textColor({ var: '--color-on-primary' }),
                      cm.shadow({
                        x: 0,
                        y: 0,
                        blur: 20,
                        color: { var: '--daw-primary' },
                        alpha: 50,
                      }),
                      cm.when({ on: 'hover' }).bgColor({ var: '--daw-primary-hover' }),
                    )}
                  >
                    {t(
                      'landing.heroCta',
                      {},
                      { defaultValue: 'Start producing — free for 14 days' },
                    )}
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
                      cm.fontWeight('bold'),
                      cm.cornerRadius('full'),
                      cm.transition('all'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                      cm.when({ on: 'hover' }).bgColor({ var: '--color-on-surface' }, 5),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      play_circle
                    </span>
                    {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'lg' }),
                    cm.sp('pt', 4),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor({ var: '--daw-primary' }))}
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                    {t('landing.heroCheckWebAudio', {}, { defaultValue: 'Web Audio API' })}
                  </div>
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor({ var: '--daw-secondary' }))}
                      aria-hidden="true"
                    >
                      sync
                    </span>
                    {t('landing.heroCheckSync', {}, { defaultValue: 'Real-time sync' })}
                  </div>
                </div>
              </div>

              {/* DAW window mockup — toolbar, colored track clips, glowing playhead */}
              <div className={cm.cn(cm.position('relative'))} aria-hidden="true">
                <div
                  className={cm.cn(
                    cm.cornerRadius('xl'),
                    cm.overflow('hidden'),
                    cm.borderWidth(),
                    cm.borderColor('white', undefined, 5),
                    cm.shadow('2xl'),
                    cm.bgColor({ var: '--fugue-panel' }),
                    cm.shadow({ x: 0, y: 20, blur: 50, color: 'black', alpha: 50 }),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h(12),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.sp('px', 4),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('white', undefined, 5),
                      cm.bgColor({ var: '--fugue-bg' }),
                    )}
                  >
                    <div className={cm.cn(cm.display('flex'), cm.gap(2))}>
                      <div
                        className={cm.cn(
                          cm.w(3),
                          cm.h(3),
                          cm.cornerRadius('full'),
                          cm.bgColor('red-500', 20),
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.w(3),
                          cm.h(3),
                          cm.cornerRadius('full'),
                          cm.bgColor('yellow-500', 20),
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.w(3),
                          cm.h(3),
                          cm.cornerRadius('full'),
                          cm.bgColor('green-500', 20),
                        )}
                      />
                    </div>
                    <div
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('widest'),
                        cm.textColor({ var: '--daw-track-audio' }),
                      )}
                    >
                      00:42.16
                    </div>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>play_arrow</span>
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>stop</span>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('lg'),
                          cm.textColor('red-500'),
                        )}
                      >
                        fiber_manual_record
                      </span>
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.sp('p', 4),
                      cm.spaceBetween(2, 'vertical'),
                    )}
                  >
                    {/* Playhead */}
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', 0),
                        cm.offset('bottom', 0),
                        cm.offset('left', { percent: 40 }),
                        cm.w('px'),
                        cm.bgColor({ var: '--daw-track-audio' }),
                        cm.zIndex(10),
                        cm.shadow({
                          x: 0,
                          y: 0,
                          blur: 8,
                          color: { var: '--daw-track-audio' },
                          alpha: 80,
                        }),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('top', -1),
                          cm.offset('left', -1.5),
                          cm.w(0),
                          cm.h(0),
                          cm.borderWidth({ px: 6 }, 'left'),
                          cm.borderColor('transparent', 'left'),
                          cm.borderWidth({ px: 6 }, 'right'),
                          cm.borderColor('transparent', 'right'),
                          cm.borderWidth({ px: 8 }, 'top'),
                          cm.borderColor({ var: '--daw-track-audio' }, 'top'),
                        )}
                      />
                    </div>
                    {MOCKUP_TRACKS.map((track) => (
                      <div
                        key={track.name}
                        className={cm.cn(
                          cm.display('flex'),
                          cm.h(16),
                          cm.bgColor('white', 5),
                          cm.cornerRadius('md'),
                          cm.overflow('hidden'),
                        )}
                      >
                        <div
                          className={cm.cn(
                            cm.w(24),
                            cm.bgColor('white', 5),
                            cm.sp('p', 2),
                            cm.display('flex'),
                            cm.flexDirection('col'),
                            cm.justifyContent('center'),
                            cm.borderWidth(undefined, 'right'),
                            cm.borderColor('white', undefined, 5),
                          )}
                        >
                          <span
                            className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), track.tint)}
                          >
                            {track.name}
                          </span>
                        </div>
                        <div
                          className={cm.cn(
                            cm.flexFactor(1),
                            cm.position('relative'),
                            cm.sp('p', 2),
                          )}
                        >
                          {track.clips.map((clip, i) => (
                            <div
                              key={i}
                              className={cm.cn(
                                cm.position('absolute'),
                                cm.h(10),
                                cm.cornerRadius('default'),
                                cm.borderWidth(),
                                clip.left,
                                clip.width,
                                clip.tint,
                              )}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stats band — divided, mono values per the Stitch design */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor({ var: '--fugue-bg' }),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 12),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(8),
              cm.textAlign('center'),
              cm.divider('y'),
              cm.when({ from: 'md' }).divider('y', 0),
              cm.when({ from: 'md' }).divider('x'),
              cm.dividerColor('outline-variant', 40),
            )}
          >
            {STATS.map((s) => (
              <div key={s.key} className={cm.sp('py', 4)}>
                <p
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('4xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.tabularNumbers,
                    cm.sp('mb', 2),
                    s.tint,
                  )}
                >
                  {s.value}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wide'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('black'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'Built for producers who actually finish' },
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
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 6),
                  cm.borderWidth(),
                  cm.borderColor('white', undefined, 5),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('all'),
                  'group',
                  cm.bgColor({ var: '--fugue-panel' }),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.shadow('sm'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    cm.bgColor({ var: '--color-on-surface' }, 5),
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
                    cm.fontWeight('bold'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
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

        {/* Final CTA — radial violet glow, gradient headline, white pill */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.bgColor({ var: '--fugue-surface' }),
          )}
        >
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), 'fugue-cta-glow')}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.sp('py', 24),
              cm.when({ from: 'md' }).sp('py', 32),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 8),
                cm.textColor('transparent'),
                cm.bgClip('text'),
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--daw-secondary-hover' }),
                cm.gradientTo({ var: '--daw-primary' }),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Hit play on your next track' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    '14 days free. No credit card. Export every project, no watermarks.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-final-cta"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 10),
                cm.sp('py', 5),
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.whiteSpace('nowrap'),
                cm.cornerRadius('full'),
                cm.transition('colors'),
                cm.bgColor({ var: '--color-on-surface' }),
                cm.textColor({ var: '--color-surface' }),
                cm.shadow({ x: 0, y: 0, blur: 30, color: 'on-surface', alpha: 20 }),
                cm.when({ on: 'hover' }).opacity(90),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start producing — free for 14 days' })}
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('white', undefined, 5),
          cm.bgColor({ var: '--fugue-bg' }),
          cm.textColor('on-surface-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 8),
            cm.sp('py', 12),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.gap(8),
            cm.textSize('sm'),
          )}
        >
          <div>
            <div className={cm.cn(cm.sp('mb', 4))}>
              <BrandWordmark as="span" size="sm" footer />
            </div>
            <p>
              {t(
                'landing.footer.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}. Built for the web.' },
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
          <div>
            <h3
              className={cm.cn(
                cm.textColor('on-surface'),
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.textSize('sm'),
              )}
            >
              {t('landing.footer.productHeading', {}, { defaultValue: 'Product' })}
            </h3>
            <ul className={cm.spaceBetween(2, 'vertical')}>
              <li>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor({ var: '--daw-secondary-hover' }),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Open the studio' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor({ var: '--daw-secondary-hover' }),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/samples"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor({ var: '--daw-secondary-hover' }),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footer.samplesLink', {}, { defaultValue: 'Sample library' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3
              className={cm.cn(
                cm.textColor('on-surface'),
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.textSize('sm'),
              )}
            >
              {t('landing.footer.legalHeading', {}, { defaultValue: 'Legal' })}
            </h3>
            <ul className={cm.spaceBetween(2, 'vertical')}>
              <li>
                <Link
                  to="/about"
                  aria-label={t(
                    'footer.about',
                    { appName: APP_NAME },
                    { defaultValue: 'About {{appName}}' },
                  )}
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor({ var: '--daw-secondary-hover' }),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor({ var: '--daw-secondary-hover' }),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor({ var: '--daw-secondary-hover' }),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
