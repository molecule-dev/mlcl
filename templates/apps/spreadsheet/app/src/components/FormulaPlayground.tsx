import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface FormulaExample {
  /** Cell reference, e.g. "C7". */
  cell: string
  /** Raw formula text. */
  formula: string
  /** Computed display value. */
  result: string
  /** Optional one-line explanation under the result. */
  note?: string
}

interface FormulaPlaygroundProps {
  examples: FormulaExample[]
  /** Eyebrow above the headline. */
  eyebrow?: string
  /** Headline copy. */
  headline?: string
  /** Subheadline copy. */
  subheadline?: string
}

/**
 * Dark dev-tools-style formula playground — terminal chrome (red/amber/
 * emerald dots), syntax-highlighted formulas, frosted-glass tile stack.
 *
 * Translated from api-documentation's EndpointPlaygroundHero.tsx (catalog
 * §1.3 + §10 terminal recipe). Reframed for spreadsheet vocabulary —
 * cell refs replace HTTP methods, computed values replace JSON responses.
 */
export function FormulaPlayground({
  examples,
  eyebrow,
  headline,
  subheadline,
}: FormulaPlaygroundProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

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
      style={{ backgroundColor: '#0c1222', minHeight: '420px' }}
    >
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 35%, rgba(37, 99, 235, 0.32) 0%, transparent 38%),' +
            'radial-gradient(circle at 75% 65%, rgba(124, 58, 237, 0.28) 0%, transparent 35%),' +
            'linear-gradient(135deg, #0c1222 0%, #1a2332 100%)' /* fixed dark showcase — not themed */,
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.opacity(15))}
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(96, 165, 250, 0.6) 1px, transparent 1px)',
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
          cm.bgColor('primary', 30),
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
          cm.sp('p', 8),
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(8),
          cm.alignItems('start'),
        )}
      >
        <div className={cm.when({ from: 'lg' }).columnSpan(5)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('blue-300'),
              cm.fontFamily('mono'),
            )}
          >
            {eyebrow ||
              t('formulaPlayground.eyebrow', {}, { defaultValue: 'Formula Engine · v3.2' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
              cm.sp('mt', 2),
            )}
          >
            {headline ||
              t(
                'formulaPlayground.headline',
                {},
                { defaultValue: 'Formulas that read like English' },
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
            {subheadline ||
              t(
                'formulaPlayground.subheadline',
                {},
                {
                  defaultValue:
                    '350+ functions, named ranges, structured references, and live recalculation in under 50ms across million-row workbooks.',
                },
              )}
          </p>
          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }), cm.sp('mt', 6))}
          >
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('white', 85),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('base'),
                  cm.textColor('emerald-300'),
                )}
                aria-hidden="true"
              >
                bolt
              </span>
              {t('formulaPlayground.feature.live', {}, { defaultValue: 'Live recalc' })}
            </span>
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('white', 85),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('blue-300'))}
                aria-hidden="true"
              >
                function
              </span>
              {t('formulaPlayground.feature.functions', {}, { defaultValue: '350+ functions' })}
            </span>
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('white', 85),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('violet-300'))}
                aria-hidden="true"
              >
                link
              </span>
              {t('formulaPlayground.feature.linkedRecords', {}, { defaultValue: 'Linked records' })}
            </span>
          </div>
        </div>
        <div
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7), cm.spaceBetween(3, 'vertical'))}
        >
          {examples.map((ex, idx) => (
            <div
              key={idx}
              className={cm.cn(
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.shadowColor('black', 40),
                cm.overflow('hidden'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 10),
              )}
              style={
                // Fixed dark terminal card to match the fixed dark showcase section —
                // the hardcoded white/emerald text inside was invisible (1.02:1) when
                // var(--color-code-bg) flipped to #f8fafc in light mode.
                { backgroundColor: '#0d1117' }
              }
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
                    cm.bgColor('rose-400', 70),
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
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t(
                    'formulaPlayground.cellLabel',
                    { cell: ex.cell },
                    { defaultValue: 'cell {{cell}}' },
                  )}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 12 }),
                  cm.lineHeight('relaxed'),
                  cm.spaceBetween(1.5, 'vertical'),
                )}
              >
                <div className={cm.cn(cm.display('flex'), cm.alignItems('baseline'), cm.gap(2))}>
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
                    style={{
                      backgroundColor: 'var(--color-formula-light)',
                      color: 'var(--color-code-formula-text)',
                    }}
                  >
                    fx
                  </span>
                  <code className={cm.cn(cm.textColor('white', 95), cm.wordBreak('all'))}>
                    {ex.formula}
                  </code>
                </div>
                <div
                  className={cm.cn(
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('surface', undefined, 10),
                    cm.sp('my', 2),
                  )}
                />
                <p
                  className={cm.cn(
                    cm.textColor('emerald-300'),
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                  )}
                >
                  {ex.result}
                </p>
                {ex.note && (
                  <p
                    className={cm.cn(cm.textColor('white', 55), cm.italic, cm.textSize({ px: 11 }))}
                  >
                    {ex.note}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
