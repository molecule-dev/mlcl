import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'

interface RecentWorkbook {
  id: string
  title: string
  updated_at: string
}

/**
 * Calcite 404 — riff on the spreadsheet metaphor: a "cell-not-found"
 * formula error rendered in monospaced cells with primary blue accents
 * and recovery actions.
 */
export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [recent, setRecent] = useState<RecentWorkbook[]>([])

  // Best-effort recovery strip: the design's 404 offers the user's recent
  // workbooks as one-click destinations. Anonymous visitors (or a failed
  // fetch) simply don't see the section.
  useEffect(() => {
    let cancelled = false
    http
      .get<unknown>('/spreadsheets')
      .then((res) => {
        if (cancelled) return
        const rows = Array.isArray(res.data) ? (res.data as RecentWorkbook[]) : []
        setRecent(
          rows
            .slice()
            .sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))
            .slice(0, 4),
        )
      })
      .catch(() => {
        /* tolerate — section stays hidden */
      })
    return () => {
      cancelled = true
    }
  }, [http])

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.bgColor('surface-container-low'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -32),
          cm.offset('top', -32),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -32),
          cm.offset('bottom', -32),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />

      <main
        className={cm.cn(
          cm.maxW('xl'),
          cm.w('full'),
          cm.textCenter,
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.sp('mb', 8),
          )}
        >
          <BrandWordmark as="span" size="lg" />
        </Link>

        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-low'),
            )}
          >
            <span
              className={cm.cn(
                cm.w(7),
                cm.h(7),
                cm.cornerRadius('lg'),
                cm.bgColor('formula-light'),
                cm.textColor('formula'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-hidden="true"
              style={{
                backgroundColor: 'var(--color-formula-light)',
                color: 'var(--color-formula)',
              }}
            >
              fx
            </span>
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('error'),
                cm.fontWeight('bold'),
                cm.borderWidth(undefined, 'right'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.sp('pr', 3),
              )}
            >
              {t('notFound.cellRef', {}, { defaultValue: '#REF!' })}
            </span>
            <code
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 13 }),
                cm.textColor('on-surface-variant'),
                cm.flexFactor(1),
                cm.textAlign('left'),
              )}
            >
              {t(
                'notFound.formula',
                {},
                { defaultValue: '=LOOKUP(REQUEST.url, "routes", "page")' },
              )}
            </code>
          </div>
          <div className={cm.cn(cm.sp('p', 10), cm.stack(6))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.3 }),
                cm.textColor('error'),
              )}
            >
              {t('notFound.eyebrow', {}, { defaultValue: 'Error 404 · cell not found' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('notFound.headline', {}, { defaultValue: 'This row never existed.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('on-surface-variant'),
                cm.maxW('md'),
                cm.sp('mx', 'auto'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'notFound.subhead',
                {},
                {
                  defaultValue:
                    'The address you typed doesn’t resolve to a workbook, sheet, or named range. Maybe it was deleted, or you copied a stale link.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'sm', wrap: 'wrap' }),
              )}
            >
              <Link
                to="/"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('full'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-dark'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 20),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.transition('transform'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  home
                </span>
                {t('auth.backToHome', {}, { defaultValue: 'Back to home' })}
              </Link>
              <Link
                to="/workbooks"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  grid_on
                </span>
                {t('notFound.toWorkbooks', {}, { defaultValue: 'My workbooks' })}
              </Link>
            </div>
          </div>
        </div>

        {recent.length > 0 && (
          <section
            data-testid="notfound-recent"
            aria-labelledby="notfound-recent-title"
            className={cm.cn(
              cm.sp('mt', 10),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.sp('pt', 8),
              cm.textAlign('left'),
            )}
          >
            <h2
              id="notfound-recent-title"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 4),
                cm.textColor('on-surface'),
              )}
            >
              {t('notFound.recent.heading', {}, { defaultValue: 'Recent workbooks' })}
            </h2>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(4),
                cm.gap(4),
              )}
            >
              {recent.map((wb) => (
                <Link
                  key={wb.id}
                  to={`/workbooks/${wb.id}`}
                  data-mol-id="notfound-recent-workbook"
                  className={cm.cn(
                    'group',
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.h({ px: 100 }),
                    cm.cornerRadius('lg'),
                    cm.sp('p', 3),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 50),
                    cm.bgColor('surface-container-lowest'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.when({ on: 'hover' }).shadow('sm'),
                    cm.transition('all'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.w(8),
                      cm.h(8),
                      cm.display('grid'),
                      cm.gridColumns(3),
                      cm.gridRows(3),
                      cm.gap({ px: 1 }),
                      cm.cornerRadius('default'),
                      cm.overflow('hidden'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.flexShrink(0),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.bgColor('surface-container-high')} />
                    <span className={cm.bgColor('primary-fixed')} />
                    <span className={cm.bgColor('surface-container-high')} />
                    <span className={cm.bgColor('surface-container-high')} />
                    <span className={cm.bgColor('primary-fixed-dim')} />
                    <span className={cm.bgColor('surface-container-high')} />
                    <span className={cm.bgColor('primary', 15)} />
                    <span className={cm.bgColor('surface-container-high')} />
                    <span className={cm.bgColor('surface-container-high')} />
                  </span>
                  <span
                    className={cm.cn(
                      cm.sp('mt', 'auto'),
                      cm.display('block'),
                      cm.textSize({ px: 13 }),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                      cm.when({ group: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {wb.title}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 11 }),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                      cm.sp('mt', 0.5),
                    )}
                  >
                    {t(
                      'notFound.recent.edited',
                      { when: new Date(wb.updated_at).toLocaleDateString() },
                      { defaultValue: 'Edited {{when}}' },
                    )}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default NotFound
