import { Link } from 'react-router'

import type { TranslateFunction } from '@molecule/app-i18n'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type DocumentVisibility, DocumentVisibilityPill } from './DocumentVisibilityPill.js'
import { PresenceAvatars, type PresenceCollaborator } from './PresenceAvatars.js'

/**
 * Hero document card — Charter-serif preview thumbnail, title in
 * Inter, last-edited timestamp, sharing pill, and stacked
 * collaborator avatars. Translated from blog/PostListItem.tsx and
 * the §13 catalog editorial card pattern.
 */
export interface QuillonDocumentCardProps {
  id: string
  title: string
  preview: string
  visibility: DocumentVisibility
  collaborators: PresenceCollaborator[]
  totalCollaborators?: number
  /** ISO timestamp. */
  updatedAt: string
  /** Optional folder accent color (hex). */
  folderColor?: string
  folderName?: string
  /** Override the auto-generated `/doc/:id` link. */
  href?: string
  /** Extra footer slot (e.g. Trash actions). */
  footerSlot?: React.ReactNode
  /** Mute the card (Trash). */
  dimmed?: boolean
}

function fmtRelative(iso: string, t: TranslateFunction): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  const diffH = Math.floor(diffMs / (1000 * 60 * 60))
  if (diffH < 1) return t('time.justNow', {}, { defaultValue: 'just now' })
  if (diffH < 24) return t('time.hoursAgo', { hours: diffH }, { defaultValue: '{{hours}}h ago' })
  const diffD = Math.floor(diffH / 24)
  if (diffD < 7) return t('time.daysAgo', { days: diffD }, { defaultValue: '{{days}}d ago' })
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function QuillonDocumentCard({
  id,
  title,
  preview,
  visibility,
  collaborators,
  totalCollaborators,
  updatedAt,
  folderColor,
  folderName,
  href,
  footerSlot,
  dimmed = false,
}: QuillonDocumentCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const target = href ?? `/doc/${id}`

  return (
    <article
      className={cm.cn(
        cm.sp('p', 5),
        'group',
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
        dimmed ? cm.opacity(70) : '',
      )}
    >
      {folderColor ? (
        <span
          aria-hidden="true"
          className={cm.cn(cm.position('absolute'), cm.inset(0, 'x'), cm.offset('top', 0), cm.h(1))}
          style={{ backgroundColor: folderColor }}
        />
      ) : null}

      <Link to={target} className={cm.display('block')}>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.h(32),
            cm.w('full'),
            cm.overflow('hidden'),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-low'),
            cm.ring(1),
            cm.ringColor('outline-variant', 40),
          )}
          aria-hidden="true"
        >
          <div
            className={cm.cn(
              cm.h('full'),
              cm.w('full'),
              cm.sp('p', 4),
              cm.textSize({ px: 10 }),
              cm.lineHeight('tight'),
              cm.textColor('on-surface-variant', 80),
            )}
            style={{ fontFamily: 'Charter, Georgia, serif' }}
          >
            {preview}
          </div>
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.inset(0, 'x'),
              cm.offset('bottom', 0),
              cm.h(12),
              cm.gradientDirection('t'),
              cm.gradientFrom('surface-container-low'),
              cm.gradientTo('transparent'),
            )}
          />
        </div>
      </Link>

      <div
        className={cm.cn(
          cm.sp('mt', 4),
          cm.flex({ align: 'start', justify: 'between', gap: 'sm' }),
        )}
      >
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <Link
            to={target}
            className={cm.cn(
              cm.fontWeight('extrabold'),
              cm.textSize('base'),
              cm.display('block'),
              cm.minH({ px: 36 }),
              cm.textTruncate,
              cm.textColor('on-surface'),
              cm.when({ group: 'hover' }).textColor('primary'),
            )}
          >
            {title}
          </Link>
          <p
            className={cm.cn(cm.sp('mt', 1), cm.textSize('xs'), cm.textColor('on-surface-variant'))}
          >
            {folderName
              ? `${folderName} · ${t('quillonDocumentCard.edited', { when: fmtRelative(updatedAt, t) }, { defaultValue: 'edited {{when}}' })}`
              : t(
                  'quillonDocumentCard.edited',
                  { when: fmtRelative(updatedAt, t) },
                  { defaultValue: 'edited {{when}}' },
                )}
          </p>
        </div>
        <DocumentVisibilityPill visibility={visibility} />
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 4),
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
        )}
      >
        <PresenceAvatars
          collaborators={collaborators}
          totalOverride={totalCollaborators}
          size={26}
        />
        {footerSlot ?? (
          <Link
            to={target}
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.display('inline-flex'),
              cm.minH({ px: 36 }),
              cm.alignItems('center'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('quillonDocumentCard.open', {}, { defaultValue: 'Open →' })}
          </Link>
        )}
      </div>
    </article>
  )
}
