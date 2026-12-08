import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type QueueItem = {
  id: string
  name: string
  sizeBytes: number
  format: string
  status: 'uploading' | 'ready' | 'error'
  progress: number
  modelId: string | null
  error: string | null
}

type UploadQueueListProps = {
  items: QueueItem[]
  onRemove: (id: string) => void
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

function UploadQueueList({ items, onRemove }: UploadQueueListProps) {
  const { t } = useTranslation()
  const cm = getClassMap()

  return (
    <div
      data-mol-id="upload-queue"
      data-queue-count={items.length}
      className={cm.cn(
        cm.w('full'),
        cm.mxAuto,
        cm.flex({ direction: 'col' }),
        cm.maxW({ px: 720 }),
        cm.bgColor('surface'),
        cm.borderWidth(),
        cm.borderColor('border'),
        cm.cornerRadius('lg'),
        cm.shadow('sm'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.flex({ justify: 'between', align: 'center' }),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('border'),
          cm.bgColor('surface-secondary'),
        )}
      >
        <h4 className={cm.cn(cm.fontWeight('medium'), cm.textColor('foreground'))}>
          {t(
            'uploadQueueList.title',
            { count: items.length },
            { defaultValue: 'Upload Queue ({{count}})' },
          )}
        </h4>
      </div>
      {items.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.textCenter,
            cm.textColor('foreground-secondary'),
            cm.textSize('sm'),
          )}
        >
          {t(
            'uploadQueueList.empty',
            {},
            { defaultValue: 'Drop a file above to start an upload.' },
          )}
        </div>
      ) : (
        <div className={cm.cn(cm.divider('y'), cm.dividerColor('border'))}>
          {items.map((item) => (
            <div
              key={item.id}
              data-mol-id="upload-queue-item"
              data-status={item.status}
              data-model-id={item.modelId ?? ''}
              className={cm.cn(
                cm.sp('p', 4),
                cm.flex({ align: 'center', gap: 4 }),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.transition('colors'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w(12),
                  cm.h(12),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.shrink0,
                  cm.bgColor('surface-secondary'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.textColor('foreground-tertiary'),
                )}
              >
                <span className="material-symbols-outlined">description</span>
              </div>
              <div className={cm.cn(cm.flex1, cm.minW(0))}>
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between', align: 'baseline' }),
                    cm.sp('mb', 1),
                  )}
                >
                  <h5
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('foreground'),
                      cm.textTruncate,
                    )}
                  >
                    {item.name}
                  </h5>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.textColor('foreground-secondary'),
                      cm.tabularNumbers,
                    )}
                  >
                    {formatSize(item.sizeBytes)}
                  </span>
                </div>
                <div className={cm.flex({ align: 'center', gap: 3 })}>
                  <div
                    className={cm.cn(
                      cm.flex1,
                      cm.roundedFull,
                      cm.h(1.5),
                      cm.bgColor('surface-secondary'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.h('full'),
                        cm.roundedFull,
                        item.status === 'error'
                          ? cm.bgColor('error')
                          : cm.cn(
                              cm.gradientDirection('r'),
                              cm.gradientFrom('primary'),
                              cm.gradientTo('primary-container'),
                            ),
                      )}
                      style={{ width: `${item.progress}%` }}
                    ></div>
                  </div>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.tabularNumbers,
                      item.status === 'error'
                        ? cm.textColor('error')
                        : item.status === 'ready'
                          ? cm.textColor('success')
                          : cm.textColor('primary'),
                    )}
                  >
                    {item.status === 'ready'
                      ? t('uploadQueueList.ready', {}, { defaultValue: 'Ready' })
                      : item.status === 'error'
                        ? t('status.failed', {}, { defaultValue: 'Failed' })
                        : `${item.progress}%`}
                  </span>
                </div>
                {item.status === 'error' && item.error && (
                  <p
                    data-mol-id="upload-queue-error"
                    className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textColor('error'))}
                  >
                    {item.error}
                  </p>
                )}
                {item.status === 'ready' && item.modelId && (
                  <div className={cm.cn(cm.flex({ gap: 3 }), cm.sp('mt', 1))}>
                    <Link
                      data-mol-id="upload-queue-edit-link"
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('primary'),
                        cm.textDecoration('underline'),
                      )}
                      to={`/models/${item.modelId}/edit`}
                    >
                      {t('uploadQueueList.openEditor', {}, { defaultValue: 'Open in editor' })}
                    </Link>
                    <Link
                      data-mol-id="upload-queue-view-link"
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('primary'),
                        cm.textDecoration('underline'),
                      )}
                      to={`/models/${item.modelId}`}
                    >
                      {t('uploadQueueList.viewModel', {}, { defaultValue: 'View model' })}
                    </Link>
                  </div>
                )}
              </div>
              <button
                aria-label={t('uploadQueueList.cancel', {}, { defaultValue: 'Cancel upload' })}
                className={cm.cn(
                  cm.sp('p', 2),
                  cm.shrink0,
                  cm.textColor('foreground-tertiary'),
                  cm.when({ on: 'hover' }).textColor('error'),
                  cm.transition('colors'),
                )}
                onClick={() => onRemove(item.id)}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>close</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default UploadQueueList
export { UploadQueueList }
