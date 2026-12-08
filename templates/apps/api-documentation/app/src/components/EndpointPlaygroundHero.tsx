import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface EndpointPlaygroundHeroProps {
  endpointCount: number
  guideCount: number
  sdkCount: number
  uptimePct: number
  /** Optional sample request line for the terminal block (method + path). */
  sampleMethod?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  samplePath?: string
}

const METHOD_TINT: Record<
  NonNullable<EndpointPlaygroundHeroProps['sampleMethod']>,
  { bg: string; text: string }
> = {
  GET: {
    bg: 'color-mix(in srgb, var(--color-method-get) 20%, transparent)',
    text: 'var(--color-method-get)',
  },
  POST: {
    bg: 'color-mix(in srgb, var(--color-method-post) 20%, transparent)',
    text: 'var(--color-method-post)',
  },
  PUT: {
    bg: 'color-mix(in srgb, var(--color-method-put) 20%, transparent)',
    text: 'var(--color-method-put)',
  },
  DELETE: {
    bg: 'color-mix(in srgb, var(--color-method-delete) 20%, transparent)',
    text: 'var(--color-method-delete)',
  },
  PATCH: {
    bg: 'color-mix(in srgb, var(--color-method-patch) 20%, transparent)',
    text: 'var(--color-method-patch)',
  },
}

/**
 * Dark dev-tools hero — terminal-style background with a "Try it" code
 * block, syntax-highlighted method+URL line, faint scanlines / dotted
 * grid overlay. Translated from ai-chatbot-builder's BotAnalyticsKpiRow
 * gradient + lms's WelcomeBanner pattern, recoloured to Prism's deep-slate
 * + emerald-primary palette.
 */
export function EndpointPlaygroundHero({
  endpointCount,
  guideCount,
  sdkCount,
  uptimePct,
  sampleMethod = 'GET',
  samplePath = '/v3/accounts?limit=25',
}: EndpointPlaygroundHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tint = METHOD_TINT[sampleMethod]

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow('2xl'),
        cm.shadowColor('on-surface', 10),
      )}
      style={{ backgroundColor: 'var(--mol-color-secondary)', minHeight: '420px' }}
    >
      {/* Background gradient + dotted grid */}
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 35%, color-mix(in srgb, var(--color-method-get) 32%, transparent) 0%, transparent 38%),' +
            'radial-gradient(circle at 75% 65%, color-mix(in srgb, var(--color-method-patch) 28%, transparent) 0%, transparent 35%),' +
            'linear-gradient(135deg, var(--mol-color-secondary) 0%, var(--mol-color-surface) 100%)',
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.opacity(15))}
        style={{
          backgroundImage:
            'radial-gradient(circle, color-mix(in srgb, var(--color-method-get) 60%, transparent) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('emerald-500', 20),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('violet-500', 30),
          cm.blur('2xl'),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('p', 8),
          cm.when({ from: 'lg' }).sp('p', 10),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
          cm.alignItems('center'),
          cm.minH({ px: 420 }),
        )}
      >
        {/* Left: marketing-style headline */}
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span
              className={cm.cn(cm.position('relative'), cm.display('flex'), cm.h(3), cm.w(3))}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.display('inline-flex'),
                  cm.h('full'),
                  cm.w('full'),
                  cm.cornerRadius('full'),
                  cm.bgColor('emerald-400'),
                  cm.opacity(75),
                  cm.animation('ping'),
                )}
              />
              <span
                className={cm.cn(
                  cm.position('relative'),
                  cm.display('inline-flex'),
                  cm.cornerRadius('full'),
                  cm.h(3),
                  cm.w(3),
                  cm.bgColor('emerald-400'),
                )}
              />
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('emerald-300'),
              )}
            >
              {t(
                'endpointPlaygroundHero.live',
                { pct: uptimePct.toFixed(2) },
                { defaultValue: '{{pct}}% uptime · live' },
              )}
            </span>
          </div>

          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('emerald-300', 80),
              cm.sp('mt', 4),
              cm.sp('mb', 2),
              cm.fontFamily('mono'),
            )}
          >
            {t(
              'endpointPlaygroundHero.eyebrow',
              {},
              { defaultValue: 'API v3.2 · REST · OpenAPI 3.1' },
            )}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
            )}
          >
            {t(
              'endpointPlaygroundHero.headline',
              {},
              { defaultValue: 'Illuminate every endpoint' },
            )}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.when({ from: 'md' }).textSize('base'),
              cm.textColor('white', 85),
              cm.sp('mt', 3),
              cm.maxW('xl'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'endpointPlaygroundHero.subline',
              { count: endpointCount },
              {
                defaultValue:
                  '{{count}} endpoints. Live try-it console. Bring your bearer token, get a live response in under 100 ms.',
              },
            )}
          </p>

          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }), cm.sp('mt', 6))}
          >
            <Link
              to="/playground"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.bgColor('emerald-400'),
                cm.textColor('on-surface'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('emerald-300'),
                cm.transition('colors'),
                cm.shadow('lg'),
                cm.shadowColor('emerald-500', 30),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                play_arrow
              </span>
              {t('endpointPlaygroundHero.openPlayground', {}, { defaultValue: 'Open playground' })}
            </Link>
            <Link
              to="/docs/endpoints"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 20),
                cm.when({ on: 'hover' }).bgColor('surface', 10),
                cm.transition('colors'),
              )}
            >
              {t(
                'endpointPlaygroundHero.browseEndpoints',
                {},
                { defaultValue: 'Browse endpoints' },
              )}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>

          <div className={cm.cn(cm.grid({ cols: 4, gap: 'md' }), cm.sp('mt', 6), cm.maxW('xl'))}>
            <div
              className={cm.cn(
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                  cm.fontFamily('mono'),
                )}
              >
                {t('endpointPlaygroundHero.endpoints', {}, { defaultValue: 'Endpoints' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                  cm.fontFamily('mono'),
                  cm.textColor('emerald-300'),
                )}
              >
                {endpointCount}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                  cm.fontFamily('mono'),
                )}
              >
                {t('endpointPlaygroundHero.guides', {}, { defaultValue: 'Guides' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                  cm.fontFamily('mono'),
                  cm.textColor('violet-300'),
                )}
              >
                {guideCount}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                  cm.fontFamily('mono'),
                )}
              >
                {t('endpointPlaygroundHero.sdks', {}, { defaultValue: 'SDKs' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                  cm.fontFamily('mono'),
                  cm.textColor('cyan-300'),
                )}
              >
                {sdkCount}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                  cm.fontFamily('mono'),
                )}
              >
                {t('endpointPlaygroundHero.uptime', {}, { defaultValue: 'Uptime' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                  cm.fontFamily('mono'),
                  cm.textColor('emerald-300'),
                )}
              >
                {uptimePct.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>

        {/* Right: terminal-style request/response preview */}
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.shadow('2xl'),
              cm.shadowColor('black', 40),
              cm.overflow('hidden'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 10),
            )}
            style={{ backgroundColor: 'var(--mol-color-secondary)' }}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('surface', undefined, 10),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(3),
                  cm.h(3),
                  cm.cornerRadius('full'),
                  cm.bgColor('red-400', 70),
                )}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.w(3),
                  cm.h(3),
                  cm.cornerRadius('full'),
                  cm.bgColor('amber-400', 70),
                )}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.w(3),
                  cm.h(3),
                  cm.cornerRadius('full'),
                  cm.bgColor('emerald-400', 70),
                )}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.sp('ml', 3),
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                  cm.textColor('white', 50),
                )}
              >
                curl · live test
              </span>
            </div>
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.fontFamily('mono'),
                cm.textSize({ px: 12 }),
                cm.lineHeight('relaxed'),
                cm.spaceBetween(2, 'vertical'),
              )}
            >
              <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ backgroundColor: tint.bg, color: tint.text }}
                >
                  {sampleMethod}
                </span>
                <span className={cm.textColor('white', 90)}>{samplePath}</span>
              </div>
              <p className={cm.textColor('white', 70)}>
                $ Authorization:{' '}
                <span className={cm.textColor('emerald-300')}>Bearer prsm_•••••</span>
              </p>
              <div
                className={cm.cn(
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('surface', undefined, 10),
                  cm.sp('my', 2),
                )}
              />
              <p className={cm.textColor('emerald-300')}>
                200 OK{' '}
                <span className={cm.cn(cm.textColor('white', 70), cm.sp('ml', 2))}>
                  · 47ms · 2.3KB
                </span>
              </p>
              <pre
                className={cm.cn(
                  cm.textColor('white', 85),
                  cm.wordBreak('anywhere'),
                  cm.whiteSpace('pre-wrap'),
                )}
              >
                {`{
  "data": [
    {
      "id": "acc_8w2j",
      "type": "checking",
      "currency": "USD",
      "balance_cents": 142090,
      "status": "active"
    }
  ],
  "next_cursor": "Y3Jzcj0xMA"
}`}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
