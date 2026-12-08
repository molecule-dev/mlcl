import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface RecentScan {
  code: string
  kind: 'order' | 'sku' | 'bin' | 'unknown'
  detail: string
  at: string
  href?: string
}

interface ApiOrder {
  id: string
  externalOrderId?: string
  status?: string
  customerName?: string
}

interface ApiInventoryRow {
  id: string
  name?: string
  sku?: string
  bin?: string | null
}

interface ApiZone {
  id: string
  name?: string
  code?: string | null
  bins?: number | null
}

const STORAGE_KEY = 'wf-scanner-recent'

function readRecent(): RecentScan[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as RecentScan[]) : []
  } catch (_error) {
    // corrupt localStorage data — fall back to empty scan history
    return []
  }
}

function writeRecent(list: RecentScan[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 8)))
  } catch (_error) {
    // storage quota exceeded — recent scans are best-effort, safe to skip
  }
}

export function Scanner() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [recent, setRecent] = useState<RecentScan[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setRecent(readRecent())
  }, [])

  function pushRecent(scan: RecentScan) {
    const next = [scan, ...recent.filter((r) => r.code !== scan.code)].slice(0, 8)
    setRecent(next)
    writeRecent(next)
  }

  async function lookup(raw: string) {
    const q = raw.trim()
    if (!q) return
    setBusy(true)
    setError(null)
    try {
      const upper = q.toUpperCase()
      if (upper.startsWith('SO-') || upper.startsWith('ORD-')) {
        const ordersRes = await http.get<ApiOrder[]>(`/orders`)
        const orders = Array.isArray(ordersRes.data) ? ordersRes.data : []
        const match = orders.find((o) => (o.externalOrderId ?? '').toUpperCase() === upper)
        if (match) {
          pushRecent({
            code: upper,
            kind: 'order',
            detail: `${match.customerName ?? ''} · ${match.status ?? 'pending'}`,
            at: new Date().toISOString(),
            href: `/orders/${match.id}`,
          })
          navigate(`/orders/${match.id}`)
          return
        }
      }
      const invRes = await http.get<ApiInventoryRow[]>('/inventory')
      const inventory = Array.isArray(invRes.data) ? invRes.data : []
      const skuMatch = inventory.find((row) => (row.sku ?? '').toUpperCase() === upper)
      if (skuMatch) {
        pushRecent({
          code: upper,
          kind: 'sku',
          detail: `${skuMatch.name ?? ''} · Bin ${skuMatch.bin ?? '—'}`,
          at: new Date().toISOString(),
          href: `/inventory/${skuMatch.id}`,
        })
        navigate(`/inventory/${skuMatch.id}`)
        return
      }
      const zonesRes = await http.get<ApiZone[]>('/zones')
      const zones = Array.isArray(zonesRes.data) ? zonesRes.data : []
      const zoneMatch = zones.find(
        (z) => (z.code ?? '').toUpperCase() === upper || (z.name ?? '').toUpperCase() === upper,
      )
      if (zoneMatch) {
        pushRecent({
          code: upper,
          kind: 'bin',
          detail: `${zoneMatch.name ?? ''} · ${Number(zoneMatch.bins ?? 0)} bins`,
          at: new Date().toISOString(),
          href: '/locations',
        })
        navigate('/locations')
        return
      }
      setError(
        t(
          'scanner.notFound',
          { code: upper },
          { defaultValue: '"{{code}}" not found in orders, SKUs, or zones.' },
        ),
      )
      pushRecent({
        code: upper,
        kind: 'unknown',
        detail: 'Not found',
        at: new Date().toISOString(),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.textColor('white'))}
      style={{
        background:
          'radial-gradient(circle at 50% 0%, var(--color-primary-dark) 0%, var(--color-sidebar) 60%, var(--mol-color-background) 100%)',
      }}
      data-testid="scanner-page"
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
        )}
      >
        <Link
          to="/dashboard"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.display('inline-flex'),
            cm.minH({ px: 36 }),
            cm.alignItems('center'),
            cm.cornerRadius('md'),
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.22 }),
            cm.textColor('white', 70),
            cm.when({ on: 'hover' }).textColor('white'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} data-icon="arrow_back">
            arrow_back
          </span>
          {t('scanner.back', {}, { defaultValue: 'Exit scanner' })}
        </Link>
      </header>

      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'md' }),
          cm.sp('px', 6),
          cm.sp('py', 8),
          cm.flexFactor(1),
        )}
      >
        <div className={cm.cn(cm.stack(2), cm.textAlign('center'))}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.32 }),
              cm.textColor('secondary'),
            )}
          >
            {t('scanner.eyebrow', {}, { defaultValue: 'Scanner mode' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('scanner.title', {}, { defaultValue: 'Hold. Aim. Pull.' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 70), cm.maxW('md'))}>
            {t(
              'scanner.body',
              {},
              {
                defaultValue:
                  'Scan an order, SKU, or zone. We auto-detect and jump to the right page.',
              },
            )}
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault()
            await lookup(code)
            setCode('')
          }}
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.w('full'), cm.maxW('2xl'))}
          data-testid="scanner-form"
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.h(14),
              cm.flexFactor(1),
              cm.cornerRadius('xl'),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 15),
              cm.when({ on: 'focus-within' }).borderColor('secondary'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 20 }),
                cm.textColor('white', 60),
              )}
              data-icon="keyboard"
            >
              keyboard
            </span>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={t(
                'scanner.placeholder',
                {},
                { defaultValue: 'Enter SO-#, SKU, or zone code…' },
              )}
              data-testid="scanner-input"
              className={cm.cn(
                cm.w('full'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.outline('none'),
                cm.fontFamily('mono'),
                cm.textSize('lg'),
                cm.textColor('white'),
                cm.when({ part: 'placeholder' }).textColor('white', 50),
              )}
            />
          </div>
          <button
            type="submit"
            disabled={!code.trim() || busy}
            data-testid="scanner-submit"
            className={cm.cn(
              cm.h(14),
              cm.sp('px', 6),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.bgColor('secondary'),
              cm.textColor('on-secondary'),
              cm.shadow(),
              cm.shadowColor('secondary', 40),
              cm.when({ on: 'hover' }).opacity(95),
              cm.when({ on: 'disabled' }).opacity(50),
              cm.transition('all'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textSize('sm'),
            )}
          >
            {t('scanner.submit', {}, { defaultValue: 'Lookup' })}
          </button>
        </form>

        {error && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('rose-300'),
              cm.maxW('2xl'),
              cm.textAlign('center'),
            )}
            data-testid="scanner-error"
          >
            {error}
          </p>
        )}
      </main>

      <section
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('pb', 8),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.maxW('2xl'),
          cm.stack(3),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.22 }),
            cm.textColor('white', 50),
          )}
        >
          {t('scanner.recent.eyebrow', {}, { defaultValue: 'Recent scans' })}
        </p>
        {recent.length === 0 ? (
          <p
            className={cm.cn(cm.textSize('xs'), cm.textColor('white', 50))}
            data-testid="scanner-recent-empty"
          >
            {t('scanner.recent.empty', {}, { defaultValue: 'No scans yet — try one above.' })}
          </p>
        ) : (
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 5),
              cm.backdropBlur(),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 10),
              cm.divider('y'),
              cm.dividerColor('white', 10),
              cm.overflow('hidden'),
            )}
            data-testid="scanner-recent"
          >
            {recent.map((scan) => {
              const Inner = (
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}>
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.h(9),
                        cm.w(9),
                        cm.cornerRadius('full'),
                        cm.bgColor('secondary', 20),
                        cm.textColor('secondary'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                        data-icon="qr_code_2"
                      >
                        qr_code_2
                      </span>
                    </span>
                    <div className={cm.cn(cm.minW(0), cm.stack(0))}>
                      <p
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.textColor('white'),
                          cm.textTruncate,
                        )}
                      >
                        {scan.code}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.textColor('white', 60),
                          cm.textTruncate,
                        )}
                      >
                        {scan.detail}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.textColor('white', 55),
                    )}
                  >
                    {scan.kind}
                  </span>
                </div>
              )
              return scan.href ? (
                <Link
                  key={scan.code + scan.at}
                  to={scan.href}
                  className={cm.cn(
                    cm.display('block'),
                    cm.when({ on: 'hover' }).bgColor('surface', 5),
                  )}
                >
                  {Inner}
                </Link>
              ) : (
                <div key={scan.code + scan.at}>{Inner}</div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default Scanner
