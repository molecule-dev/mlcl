import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface VolPoint {
  label: string
  count: number
}
function ReportsTicketVolumeChart({
  volumeData = [],
  loading = false,
}: {
  volumeData?: VolPoint[]
  loading?: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const volMax = Math.max(...(volumeData.length > 0 ? volumeData.map((v) => v.count) : [1]), 1)
  const handleCsvExport = () => {
    const rows = [['Label', 'Count'], ...volumeData.map((v) => [v.label, String(v.count)])]
    const csv = rows.map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'ticket-volume.csv'
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.stack(6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
        <div>
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('reportsTicketVolumeChart.title', {}, { defaultValue: 'Ticket Volume' })}
          </h3>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'reportsTicketVolumeChart.subtitle',
              {},
              { defaultValue: 'Incoming request frequency per day' },
            )}
          </p>
        </div>
        <div className={cm.flex({ gap: 2 })}>
          <button
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.cornerRadius('default'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            )}
            onClick={handleCsvExport}
          >
            {t('reportsTicketVolumeChart.exportCsv', {}, { defaultValue: 'CSV' })}
          </button>
          <button
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.cornerRadius('default'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            )}
            onClick={() => window.print()}
          >
            {t('reportsTicketVolumeChart.exportPdf', {}, { defaultValue: 'Print' })}
          </button>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between', gap: 4 }),
          cm.sp('px', 4),
          cm.h({ px: 300 }),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 20),
        )}
      >
        {loading ? (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w('full'),
              cm.h('full'),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textSize({ px: 10 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </span>
          </div>
        ) : (
          volumeData.map((v, i) => {
            const h = Math.max(Math.round((v.count / volMax) * 280), 4)
            return (
              <div
                key={i}
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', gap: 4 }),
                  cm.w('full'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w('full'),
                    cm.bgColor('primary', 30),
                    cm.cornerRadius('sm', 'top'),
                    cm.position('relative'),
                    'group',
                    cm.transition('all'),
                  )}
                  style={{ height: h }}
                >
                  <div
                    className={cm.cn(
                      cm.sp('py', 1),
                      cm.sp('px', 2),
                      cm.position('absolute'),
                      cm.offset('top', -8),
                      cm.offset('left', '1/2'),
                      cm.translateX('-1/2'),
                      cm.bgColor('on-surface'),
                      cm.textColor('surface'),
                      cm.textSize({ px: 10 }),
                      cm.cornerRadius('default'),
                      cm.opacity(0),
                      cm.when({ group: 'hover' }).opacity(100),
                      cm.transition('opacity'),
                    )}
                  >
                    {v.count}
                  </div>
                </div>
                <span
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.textSize({ px: 10 }),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {v.label}
                </span>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default ReportsTicketVolumeChart
export { ReportsTicketVolumeChart }
