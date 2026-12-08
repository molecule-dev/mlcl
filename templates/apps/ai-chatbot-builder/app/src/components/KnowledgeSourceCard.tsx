import { useEffect, useRef, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface KnowledgeDocument {
  id: string
  name?: string
  title?: string
  pages?: number
  page_count?: number
  status?: string
}

function KnowledgeSourceCard({
  doc,
  onDelete,
}: {
  doc?: KnowledgeDocument
  onDelete?: (id: string) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const name =
    doc?.name ??
    doc?.title ??
    t('knowledgeSourceCard.untitledDocument', {}, { defaultValue: 'Untitled Document' })
  const pages = doc?.pages ?? doc?.page_count
  const icon = name.endsWith('.md') ? 'description' : 'picture_as_pdf'
  const isTraining = ['training', 'processing'].includes((doc?.status ?? '').toLowerCase())
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const http = useHttpClient()
  useEffect(() => {
    if (!menuOpen) return
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [menuOpen])
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('p', 5),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.when({ on: 'hover' }).bgColor('surface-bright'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.transition('all'),
      )}
    >
      <div className={cm.flex({ align: 'center', gap: 'lg' })}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(14),
            cm.h(14),
            cm.cornerRadius('xl'),
            cm.bgColor('primary', 5),
            cm.textColor('primary'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined', cm.textSize('3xl'))} data-icon={icon}>
            {icon}
          </span>
        </div>
        <div>
          <h4
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.sp('mb', 1),
              cm.textColor('on-surface'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {name}
          </h4>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.gap(1.5),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span
                className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}
                data-icon="file_open"
              >
                file_open
              </span>
              {pages != null
                ? pages === 1
                  ? t('knowledgeSourceCard.pageCountOne', {}, { defaultValue: '1 page' })
                  : t(
                      'knowledgeSourceCard.pageCount',
                      { count: pages },
                      { defaultValue: '{{count}} pages' },
                    )
                : t(
                    'knowledgeSourceCard.pageCountUnavailable',
                    {},
                    { defaultValue: 'Pages unknown' },
                  )}
            </span>
            <span
              className={cm.cn(cm.h(1), cm.w(1), cm.roundedFull, cm.bgColor('outline-variant'))}
            ></span>
            {isTraining ? (
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.flex({ align: 'center' }),
                  cm.sp('px', 2),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('warning-light'),
                  cm.textColor('warning'),
                  cm.gap(1),
                  cm.italic,
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 12 }),
                    cm.animation('pulse'),
                  )}
                  data-icon="sync"
                >
                  sync
                </span>
                {t('knowledgeSourceCard.statusTraining', {}, { defaultValue: 'Training...' })}
              </span>
            ) : (
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.flex({ align: 'center' }),
                  cm.sp('px', 2),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('success-light'),
                  cm.textColor('success'),
                  cm.gap(1),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
                  data-icon="check_circle"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  check_circle
                </span>
                {t('knowledgeSourceCard.statusTrained', {}, { defaultValue: 'Trained' })}
              </span>
            )}
          </div>
        </div>
      </div>
      <div ref={menuRef} className={cm.cn(cm.position('relative'))}>
        <button
          aria-label={t('knowledgeSourceCard.moreActions', {}, { defaultValue: 'More actions' })}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(10),
            cm.h(10),
            cm.roundedFull,
            cm.textColor('outline'),
            cm.when({ on: 'hover' }).bgColor('surface-container-high'),
            cm.transition('colors'),
          )}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="more_vert">
            more_vert
          </span>
        </button>
        {menuOpen && (
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', 0),
              cm.offset('top', 12),
              cm.zIndex(50),
              cm.minW({ px: 160 }),
              cm.bgColor('surface-container'),
              cm.cornerRadius('xl'),
              cm.shadow('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.overflow('hidden'),
            )}
          >
            <button
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.w('full'),
                cm.gap(3),
                cm.textColor('error'),
                cm.when({ on: 'hover' }).bgColor('error', 5),
                cm.transition('colors'),
              )}
              onClick={async () => {
                setMenuOpen(false)
                if (doc?.id) {
                  await http.delete(`/api/training/documents/${doc.id}`)
                  void track({
                    name: 'knowledge.document_removed',
                    properties: { document_id: doc.id },
                  })
                  onDelete?.(doc.id)
                }
              }}
            >
              <span
                className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}
                data-icon="delete"
              >
                delete
              </span>
              {t('common.remove', {}, { defaultValue: 'Remove' })}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default KnowledgeSourceCard
export { KnowledgeSourceCard }
