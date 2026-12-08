import { useCallback, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

interface SeatedGuest {
  id: string
  name: string
  rsvp_status: string
  group_name: string | null
  side: string
}

interface WeddingTable {
  id: string
  name: string
  capacity: number
  guests: SeatedGuest[]
  seated_count: number
  over_capacity: boolean
}

interface SeatingResponse {
  tables: WeddingTable[]
  unassigned: SeatedGuest[]
}

export function SeatingChart() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [data, setData] = useState<SeatingResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tableName, setTableName] = useState('')
  const [tableCapacity, setTableCapacity] = useState('8')
  const [saving, setSaving] = useState(false)
  const [seating, setSeating] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get('/api/seating')
      setData(res.data as SeatingResponse)
    } catch (e) {
      setError((e as Error).message ?? 'Failed to load the seating chart')
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    load()
  }, [load])

  async function addTable(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await http.post('/api/seating/tables', {
        name: tableName.trim(),
        capacity: Math.max(1, Math.min(30, Number(tableCapacity) || 8)),
      })
      void track({
        name: 'seating.table_created',
        properties: { capacity: Number(tableCapacity) || 8 },
      })
      setTableName('')
      setTableCapacity('8')
      await load()
    } catch (e) {
      setError((e as Error).message ?? 'Could not add the table')
    } finally {
      setSaving(false)
    }
  }

  async function removeTable(id: string) {
    try {
      await http.delete(`/api/seating/tables/${id}`)
      void track({ name: 'seating.table_removed', properties: { table_id: id } })
      await load()
    } catch (e) {
      setError((e as Error).message ?? 'Could not remove the table')
    }
  }

  async function assign(guestId: string, tableId: string) {
    setSeating(guestId)
    setError(null)
    try {
      await http.post('/api/seating/assign', { guest_id: guestId, table_id: tableId })
      void track({
        name: 'seating.guest_seated',
        properties: { guest_id: guestId, table_id: tableId },
      })
      await load()
    } catch (e) {
      setError((e as Error).message ?? 'Could not seat the guest')
      await load()
    } finally {
      setSeating(null)
    }
  }

  async function unassign(guestId: string) {
    setSeating(guestId)
    setError(null)
    try {
      await http.delete(`/api/seating/unassign/${guestId}`)
      void track({ name: 'seating.guest_unseated', properties: { guest_id: guestId } })
      await load()
    } catch (e) {
      setError((e as Error).message ?? 'Could not unseat the guest')
      await load()
    } finally {
      setSeating(null)
    }
  }

  const inputCls = cm.cn(
    cm.w('full'),
    cm.cornerRadius('xl'),
    cm.borderWidth(),
    cm.borderColor('outline-variant', undefined, 60),
    cm.bgColor('input-background'),
    cm.sp('px', 3),
    cm.sp('py', 2),
    cm.when({ on: 'focus' }).outline('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 40),
  )

  const tables = data?.tables ?? []
  const pool = data?.unassigned ?? []
  const seatedCount = tables.reduce((sum, table) => sum + table.seated_count, 0)
  const totalCapacity = tables.reduce((sum, table) => sum + table.capacity, 0)

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.sp('px', 8),
        cm.maxW('6xl'),
        cm.w('full'),
        cm.sp('mx', 'auto'),
      )}
      data-mol-id="page-seating"
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
          style={{ color: 'var(--color-accent)' }}
        >
          {t('seating.eyebrow', {}, { defaultValue: 'Reception' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('seating.title', {}, { defaultValue: 'Seating Studio & Floorplan Arrangement' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.maxW('xl'),
          )}
        >
          {t(
            'seating.subtitle',
            { seated: seatedCount, capacity: totalCapacity, pool: pool.length },
            {
              defaultValue:
                '{{seated}} seated of {{capacity}} seats · {{pool}} guests waiting in the pool',
            },
          )}
        </p>
      </header>

      {error ? (
        <p
          className={cm.cn(
            cm.sp('p', 3),
            cm.sp('mt', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error-light'),
            cm.textColor('error'),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
          )}
          data-mol-id="seating-error"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div
        className={cm.cn(
          cm.sp('mt', 6),
          cm.display('grid'),
          cm.gap(6),
          cm.when({ from: 'lg' }).gridTemplate([{ fr: 1 }, { rem: 20 }]),
        )}
      >
        {/* Tables */}
        <div>
          <form
            onSubmit={addTable}
            data-mol-id="seating-add-table-form"
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('sm'),
              cm.flex({ align: 'end', gap: 'sm', wrap: 'wrap' }),
            )}
          >
            <label className={cm.cn(cm.stack(1), cm.flexFactor(1), cm.minW({ rem: 10 }))}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('seating.form.name', {}, { defaultValue: 'Table name' })}
              </span>
              <input
                type="text"
                required
                maxLength={120}
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                data-mol-id="seating-form-name"
                className={inputCls}
              />
            </label>
            <label className={cm.cn(cm.stack(1), cm.maxW({ rem: 7 }))}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('seating.form.capacity', {}, { defaultValue: 'Seats' })}
              </span>
              <input
                type="number"
                min={1}
                max={30}
                value={tableCapacity}
                onChange={(e) => setTableCapacity(e.target.value)}
                data-mol-id="seating-form-capacity"
                className={inputCls}
              />
            </label>
            <button
              type="submit"
              disabled={saving || !tableName.trim()}
              data-mol-id="seating-form-submit"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2.5),
                cm.cornerRadius('xl'),
                cm.fontWeight('bold'),
                cm.textColor('white'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              style={{ background: 'var(--color-primary)' }}
            >
              {saving
                ? t('seating.form.saving', {}, { defaultValue: 'Adding…' })
                : t('seating.form.submit', {}, { defaultValue: 'Add table' })}
            </button>
          </form>

          {loading ? (
            <p
              className={cm.cn(
                cm.sp('p', 6),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('common.loading', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : tables.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('p', 6),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'seating.emptyTables',
                {},
                { defaultValue: 'No tables yet — add your first table to start the chart.' },
              )}
            </p>
          ) : (
            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.display('grid'),
                cm.gap(4),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'xl' }).gridColumns(3),
              )}
            >
              {tables.map((table) => {
                const full = table.seated_count >= table.capacity
                return (
                  <section
                    key={table.id}
                    data-mol-id={`seating-table-${table.id}`}
                    className={cm.cn(
                      cm.sp('p', 4),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('surface'),
                      cm.borderWidth(2),
                      cm.shadow('sm'),
                    )}
                    style={{
                      borderColor: table.over_capacity
                        ? 'var(--color-error)'
                        : full
                          ? 'var(--color-tertiary)'
                          : 'var(--color-outline-variant)',
                    }}
                  >
                    <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                      <h2 className={cm.cn(cm.fontWeight('bold'))}>{table.name}</h2>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.tabularNumbers,
                        )}
                        style={{
                          background: table.over_capacity
                            ? 'var(--color-budget-over-bg)'
                            : 'var(--color-status-neutral-bg)',
                          color: table.over_capacity
                            ? 'var(--color-budget-over)'
                            : 'var(--color-status-neutral)',
                        }}
                      >
                        {table.seated_count}/{table.capacity}
                      </span>
                    </div>
                    <ul className={cm.cn(cm.stack(1), cm.sp('mt', 3))}>
                      {table.guests.length === 0 ? (
                        <li
                          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                        >
                          {t('seating.emptyTable', {}, { defaultValue: 'No one seated yet' })}
                        </li>
                      ) : (
                        table.guests.map((guest) => (
                          <li
                            key={guest.id}
                            data-mol-id={`seating-seat-${guest.id}`}
                            className={cm.cn(
                              cm.flex({ align: 'center', justify: 'between', gap: 'xs' }),
                              cm.sp('px', 2.5),
                              cm.sp('py', 1.5),
                              cm.cornerRadius('lg'),
                              cm.bgColor('surface-container'),
                            )}
                          >
                            <span
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.textTruncate,
                              )}
                            >
                              {guest.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => unassign(guest.id)}
                              disabled={seating === guest.id}
                              aria-label={t(
                                'seating.unseatAria',
                                { name: guest.name },
                                { defaultValue: 'Return {{name}} to the pool' },
                              )}
                              data-mol-id={`seating-unseat-${guest.id}`}
                              className={cm.cn(
                                cm.display('flex'),
                                cm.h(9),
                                cm.w(9),
                                cm.alignItems('center'),
                                cm.justifyContent('center'),
                                cm.cornerRadius('full'),
                                cm.textColor('on-surface-variant'),
                                cm.when({ on: 'hover' }).textColor('error'),
                                cm.when({ on: 'hover' }).bgColor('error-light'),
                                cm.when({ on: 'disabled' }).opacity(50),
                                cm.when({ on: 'focus-visible' }).outline(),
                                cm.when({ on: 'focus-visible' }).outline(2),
                                cm.when({ on: 'focus-visible' }).outlineColor('error'),
                              )}
                            >
                              <span
                                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                                aria-hidden="true"
                              >
                                close
                              </span>
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                    {/* Seat from pool */}
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('mt', 3))}>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const guestId = e.target.value
                          if (guestId) {
                            assign(guestId, table.id)
                            e.target.value = ''
                          }
                        }}
                        aria-label={t(
                          'seating.seatAria',
                          { name: table.name },
                          { defaultValue: 'Seat a guest at {{name}}' },
                        )}
                        data-mol-id={`seating-seat-select-${table.id}`}
                        className={cm.cn(inputCls, cm.textSize('xs'))}
                      >
                        <option value="">
                          {t('seating.seatFromPool', {}, { defaultValue: '+ Seat from pool…' })}
                        </option>
                        {pool.map((guest) => (
                          <option key={guest.id} value={guest.id}>
                            {guest.name}
                            {guest.group_name ? ` (${guest.group_name})` : ''}
                          </option>
                        ))}
                      </select>
                      <ConfirmButton
                        label={
                          <span
                            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                            aria-hidden="true"
                          >
                            delete
                          </span>
                        }
                        confirmLabel={t(
                          'seating.deleteTableConfirm',
                          { name: table.name },
                          { defaultValue: `Remove ${table.name}? Its guests return to the pool.` },
                        )}
                        aria-label={t(
                          'seating.removeTableAria',
                          { name: table.name },
                          { defaultValue: 'Remove {{name}}' },
                        )}
                        onConfirm={() => removeTable(table.id)}
                        data-mol-id={`seating-remove-table-${table.id}`}
                        disarmSeconds={5}
                        size="sm"
                        color="error"
                        variant="ghost"
                      />
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </div>

        {/* Unseated pool */}
        <aside
          className={cm.cn(
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.alignSelf('start'),
          )}
          data-mol-id="seating-pool"
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('seating.poolTitle', {}, { defaultValue: 'Unseated guest pool' })}
            <span
              className={cm.cn(
                cm.sp('ml', 2),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
              )}
            >
              {pool.length}
            </span>
          </h2>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 1),
              cm.sp('mb', 4),
            )}
          >
            {t(
              'seating.poolHelp',
              {},
              { defaultValue: 'Attending guests not yet seated. Declined guests never appear.' },
            )}
          </p>
          <ul className={cm.cn(cm.stack(1))}>
            {pool.length === 0 ? (
              <li className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t('seating.poolEmpty', {}, { defaultValue: 'Everyone has a seat. 🥂' })}
              </li>
            ) : (
              pool.map((guest) => (
                <li
                  key={guest.id}
                  data-mol-id={`seating-pool-${guest.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'xs' }),
                    cm.sp('px', 2.5),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container'),
                  )}
                >
                  <span
                    className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.textTruncate)}
                  >
                    {guest.name}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 9 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ color: 'var(--color-status-neutral)' }}
                  >
                    {guest.rsvp_status}
                  </span>
                </li>
              ))
            )}
          </ul>
        </aside>
      </div>
    </div>
  )
}

export default SeatingChart
