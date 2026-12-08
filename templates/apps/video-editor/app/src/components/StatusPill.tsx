/**
 * Status pill — tiny mono-uppercase badge used on project cards, asset
 * tiles, and render rows. Color-coded for ready / rendering / draft / error
 * / shared / processing states.
 *
 * Pattern source: animation-tool/StatusPill.tsx tweaked for Rushes' clip
 * type palette (video-violet, audio-cyan, image-amber, text-pink).
 */
import { getClassMap } from '@molecule/app-ui'

export type ProjectStatus =
  'ready' | 'rendering' | 'draft' | 'error' | 'shared' | 'queued' | 'complete'

interface StatusPillProps {
  status: ProjectStatus
  label?: string
}

const CONFIG: Record<ProjectStatus, { className: string; defaultLabel: string }> = {
  ready: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--video-cta-from' }, 15),
        getClassMap().textColor({ var: '--video-link' }),
        getClassMap().borderColor({ var: '--video-cta-from' }, undefined, 40),
      )
    },
    defaultLabel: 'Ready',
  },
  rendering: {
    // The pulse lives on a leading dot, NOT the pill: animate-pulse on the whole
    // pill dims the label text below 4.5:1 mid-animation (axe catches the frame).
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--mol-color-info' }, 15),
        getClassMap().textColor({ var: '--mol-color-info' }),
        getClassMap().borderColor({ var: '--mol-color-info' }, undefined, 40),
      )
    },
    defaultLabel: 'Rendering',
  },
  draft: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--video-text-dim' }, 15),
        getClassMap().textColor({ var: '--video-text-muted-alt' }),
        getClassMap().borderColor({ var: '--video-text-dim' }, undefined, 40),
      )
    },
    defaultLabel: 'Draft',
  },
  error: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--video-danger' }, 15),
        getClassMap().textColor({ var: '--video-error-text' }),
        getClassMap().borderColor({ var: '--video-danger' }, undefined, 40),
      )
    },
    defaultLabel: 'Failed',
  },
  shared: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--mol-color-info' }, 15),
        getClassMap().textColor({ var: '--mol-color-info' }),
        getClassMap().borderColor({ var: '--mol-color-info' }, undefined, 40),
      )
    },
    defaultLabel: 'Shared',
  },
  queued: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--mol-color-warning' }, 15),
        getClassMap().textColor({ var: '--mol-color-warning' }),
        getClassMap().borderColor({ var: '--video-warning' }, undefined, 40),
      )
    },
    defaultLabel: 'Queued',
  },
  complete: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--video-secondary' }, 15),
        getClassMap().textColor({ var: '--mol-color-success' }),
        getClassMap().borderColor({ var: '--video-secondary' }, undefined, 40),
      )
    },
    defaultLabel: 'Complete',
  },
}

export function StatusPill({ status, label }: StatusPillProps) {
  const cm = getClassMap()
  const cfg = CONFIG[status]
  return (
    <span
      data-mol-id={`status-${status}`}
      className={cm.cn(
        cm.sp('px', 2),
        cm.sp('py', 1),
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.gap(1),
        cm.textSize({ px: 10 }),
        cm.fontFamily('mono'),
        cm.fontWeight('bold'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.cornerRadius('full'),
        cm.borderWidth(),
        cfg.className,
      )}
    >
      {status === 'rendering' && (
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.w(1.5),
            cm.h(1.5),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--mol-color-info' }),
            cm.animation('pulse'),
            cm.flexShrink(0),
          )}
        />
      )}
      {label ?? cfg.defaultLabel}
    </span>
  )
}

export default StatusPill
