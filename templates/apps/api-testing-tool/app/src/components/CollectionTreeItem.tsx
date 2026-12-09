import { useState } from 'react'

import { getClassMap } from '@molecule/app-ui'

import { fmtRelative } from '../lib/format.js'
import { type HttpMethod, MethodBadge } from './MethodBadge.js'

/**
 * Collapsible collection tree row — folder header with chevron + count
 * pill, expanding into a nested list of request rows. Each request row
 * shows a fixed-width method badge + monospace path + last-run pill.
 *
 * Translated from ci-cd-dashboard's repository tree pattern, restyled
 * to Pylon's terminal aesthetic with the method-coded left rail
 * defined in DESIGN.md.
 */

export interface CollectionRequest {
  id: string
  method: HttpMethod
  path: string
  last_run_at?: string | null
  last_run_status?: 'success' | 'failed' | null
}

export interface CollectionTreeData {
  id: string
  name: string
  description?: string
  requests: CollectionRequest[]
}

interface CollectionTreeItemProps {
  collection: CollectionTreeData
  defaultOpen?: boolean
  onSelect?: (request: CollectionRequest) => void
}

export function CollectionTreeItem({
  collection,
  defaultOpen = false,
  onSelect,
}: CollectionTreeItemProps) {
  const cm = getClassMap()
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div
      className={cm.cn(cm.cornerRadius('xl'), cm.overflow('hidden'))}
      style={{
        backgroundColor: 'color-mix(in srgb, var(--color-surface-elevated) 45%, transparent)',
        border: '1px solid var(--color-border)',
      }}
      data-mol-id={`collection-tree-${collection.id}`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cm.cn(
          cm.w('full'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(3),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.textAlign('left'),
          cm.transition('colors'),
          cm.when({ on: 'hover' }).bgColor('white', 4),
        )}
        aria-expanded={open}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.transition('transform'))}
          style={{
            color: 'var(--color-method-get)',
            transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
          }}
          aria-hidden="true"
        >
          chevron_right
        </span>
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
          style={{ color: open ? 'var(--color-warning)' : 'var(--color-text-secondary)' }}
          aria-hidden="true"
        >
          {open ? 'folder_open' : 'folder'}
        </span>
        <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textTruncate,
            )}
            style={{ color: 'var(--color-text-primary)' }}
          >
            {collection.name}
          </p>
          {collection.description ? (
            <p
              className={cm.cn(cm.sp('mt', 0.5), cm.textSize({ px: 11 }), cm.textTruncate)}
              style={{ color: 'var(--color-text-muted)' }}
            >
              {collection.description}
            </p>
          ) : null}
        </div>
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('px', 2),
            cm.sp('py', 0.5),
            cm.cornerRadius('full'),
          )}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-method-patch) 18%, transparent)',
            color: 'var(--color-method-patch)',
          }}
        >
          {collection.requests.length}
        </span>
      </button>

      {open ? (
        <ul
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('pb', 3),
            cm.sp('pt', 1),
            cm.spaceBetween(1, 'vertical'),
          )}
          style={{
            borderTop: '1px solid var(--color-border)',
            backgroundColor: 'color-mix(in srgb, var(--color-background) 35%, transparent)',
          }}
        >
          {collection.requests.map((req) => {
            const tone =
              req.last_run_status === 'failed'
                ? 'var(--color-error)'
                : req.last_run_status === 'success'
                  ? 'var(--color-success)'
                  : 'var(--color-text-muted)'
            return (
              <li key={req.id}>
                <button
                  type="button"
                  onClick={() => onSelect?.(req)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(3),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('md'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('white', 5),
                    cm.textAlign('left'),
                  )}
                  data-mol-id={`collection-request-${req.id}`}
                >
                  <span style={{ width: 56 }}>
                    <MethodBadge method={req.method} short />
                  </span>
                  <span
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.textTruncate,
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 13 }),
                    )}
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    {req.path}
                  </span>
                  {req.last_run_at ? (
                    <span
                      className={cm.cn(
                        cm.display('hidden'),
                        cm.when({ from: 'md' }).display('flex'),
                        cm.alignItems('center'),
                        cm.gap(1.5),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.display('inline-block'),
                          cm.w(1.5),
                          cm.h(1.5),
                          cm.cornerRadius('full'),
                        )}
                        style={{ backgroundColor: tone }}
                        aria-hidden="true"
                      />
                      <span
                        className={cm.cn(cm.fontFamily('mono'), cm.textSize({ px: 11 }))}
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        {fmtRelative(req.last_run_at)}
                      </span>
                    </span>
                  ) : null}
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
