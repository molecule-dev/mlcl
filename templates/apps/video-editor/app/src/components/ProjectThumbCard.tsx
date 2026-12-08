/**
 * Project thumb card — gradient/pattern thumbnail block, duration chip,
 * last-edited stamp, status pill, animated hover reveal of a play
 * affordance. Used by Dashboard recent-projects grid and ProjectDetail.
 *
 * Pattern source: animation-tool/ProjectCard.tsx (3d-model-viewer
 * ModelCard lineage) adapted to the Rushes violet/pink palette and clip-
 * type aware swatch defaults.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type ProjectStatus, StatusPill } from './StatusPill.js'

export interface ProjectSummary {
  id: string
  name: string
  client?: string
  duration: string
  lastEdited: string
  status: ProjectStatus
  /** Visual swatch — either CSS gradient or a hex color. */
  swatch?: string
  /** Material symbol displayed if no thumbnail/swatch. */
  icon?: string
  /** Aspect ratio label (e.g. "16:9", "9:16", "1:1"). */
  aspect?: string
}

interface ProjectThumbCardProps {
  project: ProjectSummary
  /** Override the destination link. Useful on the public landing page where
   * the sample cards should drive new visitors to /signup instead of
   * deep-linking to a project the visitor doesn't own (which would bounce
   * them through AuthGuard to /login). */
  to?: string
}

export function ProjectThumbCard({ project, to }: ProjectThumbCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const swatch =
    project.swatch ?? 'linear-gradient(135deg, var(--video-cta-from) 0%, var(--video-cta-to) 100%)'

  return (
    <Link
      to={to ?? `/projects/${project.id}`}
      data-mol-id={`project-${project.id}`}
      className={cm.cn(
        'group',
        cm.display('block'),
        cm.cornerRadius('xl'),
        cm.bgColor({ var: '--video-panel-bg' }),
        cm.borderWidth(),
        cm.borderColor({ var: '--video-border-subtle' }),
        cm.overflow('hidden'),
        cm.when({ on: 'hover' }).borderColor({ var: '--video-cta-from' }, undefined, 50),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow({
          x: 0,
          y: 8,
          blur: 30,
          spread: -10,
          color: { var: '--video-cta-from' },
          alpha: 55,
        }),
      )}
    >
      <div
        className={cm.cn(cm.position('relative'), cm.h({ px: 140 }), cm.overflow('hidden'))}
        style={{ background: swatch }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.appStyle('editor-dot-grid-20'),
            cm.opacity(50),
          )}
        />
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.textColor('white', 70),
            cm.textSize('5xl'),
            cm.when({ group: 'hover' }).scale(110),
            cm.transition('transform'),
            cm.duration(500),
            'material-symbols-outlined',
          )}
        >
          {project.icon ?? 'movie'}
        </span>
        <span
          className={cm.cn(
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.position('absolute'),
            cm.offset('top', 2),
            cm.offset('right', 2),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.letterSpacing('widest'),
            cm.textColor('white'),
            cm.bgColor('foreground', 60),
            cm.backdropBlur(),
            cm.cornerRadius('default'),
          )}
        >
          {project.duration}
        </span>
        {project.aspect && (
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.position('absolute'),
              cm.offset('top', 2),
              cm.offset('left', 2),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.letterSpacing('widest'),
              cm.textColor('white', 90),
              cm.bgColor('foreground', 40),
              cm.backdropBlur(),
              cm.cornerRadius('default'),
              cm.textTransform('uppercase'),
            )}
          >
            {project.aspect}
          </span>
        )}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('t'),
            cm.gradientFrom({ var: '--video-panel-bg' }),
            cm.gradientVia('transparent'),
            cm.gradientTo('transparent'),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 1 }),
            cm.position('absolute'),
            cm.offset('bottom', 2),
            cm.offset('left', 2),
            cm.opacity(0),
            cm.when({ group: 'hover' }).opacity(100),
            cm.transition('opacity'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('white', 90), cm.textSize({ px: 16 }))}
          >
            play_arrow
          </span>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 90),
            )}
          >
            {t('projectThumbCard.preview', {}, { defaultValue: 'Open in editor' })}
          </span>
        </div>
      </div>

      <div className={cm.cn(cm.sp('p', 4), cm.stack(2))}>
        <div className={cm.cn(cm.flex({ align: 'start', justify: 'between', gap: 2 }))}>
          <h3
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.textColor({ var: '--video-text-primary' }),
              cm.textTruncate,
              cm.when({ group: 'hover' }).textColor({ var: '--video-link' }),
              cm.transition('colors'),
            )}
          >
            {project.name}
          </h3>
          <StatusPill status={project.status} />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor({ var: '--video-text-muted-alt' }),
              cm.textTruncate,
            )}
          >
            {project.client ??
              t('projectThumbCard.untitledClient', {}, { defaultValue: 'Personal project' })}
          </span>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textColor({ var: '--video-text-dim' }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.flexShrink(0),
            )}
          >
            {project.lastEdited}
          </span>
        </div>
      </div>
    </Link>
  )
}

export default ProjectThumbCard
