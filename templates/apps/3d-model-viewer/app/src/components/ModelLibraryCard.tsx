import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
// ConfirmButton: shared two-step destructive-action button — first click arms
// ("Confirm?"), second commits, 4s auto-disarm, Escape disarms, aria-live
// (replaces the unguarded instant delete from the card menu).
import { ConfirmButton } from '@molecule/app-ui-react'

interface ModelItem {
  id?: string | number
  name?: string
  format?: string
  fileSize?: string
  triCount?: string
  updatedAt?: string
  thumbnailUrl?: string
}
function ModelLibraryCard({
  model,
  onDeleted,
}: {
  model?: ModelItem
  onDeleted?: (id: string | number) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const title =
    model?.name || t('modelViewerNavBar.unnamedModel', {}, { defaultValue: 'Untitled model' })
  const fmt = model?.format ?? 'GLB'
  const meta = `${model?.fileSize ?? '—'} • ${model?.updatedAt ? t('modelLibraryCard.updatedAt', { date: model.updatedAt }, { defaultValue: 'Updated {{date}}' }) : t('modelLibraryCard.notUpdatedYet', {}, { defaultValue: 'Not updated yet' })}`
  const triCount = model?.triCount ?? '—'
  const imgSrc = model?.thumbnailUrl ?? 'https://picsum.photos/seed/ModelLibraryCard-1/1200/800'
  const http = useHttpClient()
  const [menuOpen, setMenuOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const handleDelete = async () => {
    // Confirmation is handled by the shared ConfirmButton (arm → confirm) that
    // wraps this handler — the menu stays open through the arm step so the
    // confirm prompt is visible, and closes when the row drops (or on an
    // outside click, which also auto-disarms the button).
    if (!model?.id) return
    setDeleting(true)
    try {
      await http.delete(`/api/models/${model.id}`)
      // Tell the parent list to drop this row — navigating to the (already
      // current) /models route never refetched, so the card lingered.
      onDeleted?.(model.id)
    } catch (_error) {
      // delete failed — user stays on same page; they can retry
      setDeleting(false)
    }
  }
  useEffect(() => {
    if (!menuOpen) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuOpen])
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 3 }), 'group')}>
      <Link
        to={model?.id != null ? `/models/${model.id}` : '/models'}
        className={cm.cn(
          cm.w('full'),
          cm.display('block'),
          cm.position('relative'),
          cm.aspectRatio([16, 10]),
          cm.bgColor('on-background'),
          cm.cornerRadius('xl'),
          cm.overflow('hidden'),
          cm.outline(),
          cm.outline(1),
          cm.outlineColor('white', 10),
          cm.outlineOffset(-1),
        )}
      >
        <img
          alt={title}
          className={cm.cn(
            cm.w('full'),
            cm.h('full'),
            cm.objectFit('cover'),
            cm.transition('transform'),
            cm.duration(500),
            cm.when({ group: 'hover' }).scale({ ratio: 1.03 }),
          )}
          src={imgSrc}
        />
        {/* Badges */}
        <div
          className={cm.cn(
            cm.roundedFull,
            cm.fontWeight('bold'),
            cm.sp('py', 1),
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('right', 3),
            cm.bgColor('primary-container'),
            cm.textColor('on-primary-container'),
            cm.textSize({ px: 10 }),
            cm.sp('px', 2.5),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.shadow('sm'),
          )}
        >
          {fmt}
        </div>
        <div
          className={cm.cn(
            cm.roundedFull,
            cm.flex({ align: 'center' }),
            cm.sp('py', 1),
            cm.position('absolute'),
            cm.offset('bottom', 3),
            cm.offset('left', 3),
            cm.bgColor('surface-container-lowest', 80),
            cm.backdropBlur('md'),
            cm.textColor('on-surface'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.sp('px', 2.5),
            cm.gap(1.5),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          <span
            className={cm.cn(cm.w(1.5), cm.h(1.5), cm.roundedFull, cm.bgColor('success'))}
          ></span>
          {triCount}
        </div>
      </Link>
      <div className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.sp('px', 1))}>
        <div>
          <Link to={model?.id != null ? `/models/${model.id}` : '/models'}>
            <h3
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
                cm.when({ group: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {title}
            </h3>
          </Link>
          <p
            className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {meta}
          </p>
        </div>
        <div ref={menuRef} className={cm.position('relative')}>
          <button
            className={cm.cn(
              cm.sp('p', 1),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.cornerRadius('md'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>more_vert</span>
          </button>
          {menuOpen && (
            <div
              className={cm.cn(
                cm.sp('py', 1),
                cm.sp('mt', 1),
                cm.position('absolute'),
                cm.offset('right', 0),
                cm.offset('top', 'full'),
                cm.zIndex(10),
                cm.bgColor('surface-container'),
                cm.borderWidth(),
                cm.borderColor('outline', undefined, 20),
                cm.cornerRadius('lg'),
                cm.shadow('lg'),
                cm.minW({ px: 140 }),
              )}
            >
              <ConfirmButton
                label={t('common.delete', {}, { defaultValue: 'Delete' })}
                confirmLabel={t(
                  'modelEdit.deleteConfirm',
                  {},
                  { defaultValue: 'Delete this model?' },
                )}
                onConfirm={handleDelete}
                {...(model?.id != null
                  ? {
                      testId: `library-delete-${model.id}`,
                      'data-mol-id': `library-delete-${model.id}`,
                    }
                  : {})}
                disabled={deleting}
                size="sm"
                color="error"
                variant="ghost"
                className={cm.w('full')}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ModelLibraryCard
export { ModelLibraryCard }
