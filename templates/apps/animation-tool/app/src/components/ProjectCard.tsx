/**
 * Project card — gradient/pattern thumbnail block, duration chip, last-edited
 * stamp, status pill, animated hover reveal of a play affordance.
 *
 * Pattern source: 3d-model-viewer/ModelCard.tsx (thumbnail + meta + hover ring)
 * adapted to Vivace's dark violet/magenta palette.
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
}

interface ProjectCardProps {
  project: ProjectSummary
}

export function ProjectCard({ project }: ProjectCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const swatch =
    project.swatch ?? 'linear-gradient(135deg, var(--anim-primary) 0%, var(--anim-secondary) 100%)'

  return (
    <Link
      to={`/projects/${project.id}`}
      data-mol-id={`project-${project.id}`}
      className={cm.cn(
        'group',
        cm.display('block'),
        cm.cornerRadius('xl'),
        cm.overflow('hidden'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
      )}
      style={{
        backgroundColor: 'var(--anim-surface)',
        border: '1px solid var(--anim-border)',
      }}
    >
      <div
        className={cm.cn(cm.position('relative'), cm.h({ px: 140 }), cm.overflow('hidden'))}
        style={{ background: swatch }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.appStyle('canvas-dot-grid-20'),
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
          {project.icon ?? 'animation'}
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
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('t'),
            cm.gradientFrom('black', 40),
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
            {t('projectCard.preview', {}, { defaultValue: 'Preview loop' })}
          </span>
        </div>
      </div>

      <div className={cm.cn(cm.sp('p', 4), cm.stack(2))}>
        <div className={cm.cn(cm.flex({ align: 'start', justify: 'between', gap: 2 }))}>
          <h3
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.textTruncate,
              cm.transition('colors'),
            )}
            style={{ color: 'var(--anim-text)' }}
          >
            {project.name}
          </h3>
          <StatusPill status={project.status} />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
          <span
            className={cm.cn(cm.textSize('xs'), cm.textTruncate)}
            style={{ color: 'var(--anim-text-secondary)' }}
          >
            {project.client ??
              t('projectCard.untitledClient', {}, { defaultValue: 'Personal project' })}
          </span>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.flexShrink(0),
            )}
            style={{ color: 'var(--anim-text-muted)' }}
          >
            {project.lastEdited}
          </span>
        </div>
      </div>
    </Link>
  )
}

export default ProjectCard
