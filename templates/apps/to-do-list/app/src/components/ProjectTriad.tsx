import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Project {
  id: string
  name: string
  color: string
  description: string
  sections?: { id: string; name: string }[]
}

interface ProjectTriadProps {
  projects: Project[]
  /** Per-project counts: total + completed. */
  taskCounts: Record<string, { total: number; completed: number }>
}

/**
 * Three-up project cards translated from banking's AccountsTriad pattern,
 * recoloured with the project's hex accent (left border + icon chip tint).
 * Shows progress bar + counts + section count.
 */
export function ProjectTriad({ projects, taskCounts }: ProjectTriadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const featured = projects.slice(0, 3)

  if (featured.length === 0) return null

  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'md' }).gridColumns(3),
      )}
    >
      {featured.map((p) => {
        const counts = taskCounts[p.id] ?? { total: 0, completed: 0 }
        const pct = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0
        const sectionsCount = p.sections?.length ?? 0
        return (
          <Link
            key={p.id}
            to={`/projects/${p.id}`}
            className={cm.cn(
              'group',
              cm.display('block'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('2xl'),
              cm.sp('p', 6),
              cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
              cm.when({ on: 'hover' }).shadow('2xl'),
              cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
              cm.transition('all'),
              cm.accentCard({ tone: 'custom' }),
            )}
            style={{ ['--mol-accent' as string]: p.color }}
          >
            <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
              <div
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.shadow('sm'),
                  cm.when({ group: 'hover' }).scale(110),
                  cm.transition('transform'),
                )}
                style={{ color: p.color }}
              >
                <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                  folder
                </span>
              </div>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.tabularNumbers,
                )}
              >
                {t(
                  'projectTriad.taskCount',
                  { count: counts.total },
                  { defaultValue: '{{count}} tasks' },
                )}
              </span>
            </div>

            <h3
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.lineClamp(1),
                cm.when({ group: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {p.name}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.lineClamp(2),
                cm.lineHeight('relaxed'),
                cm.sp('mt', 1),
              )}
            >
              {p.description}
            </p>

            <div className={cm.cn(cm.sp('mt', 4))}>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('baseline'),
                  cm.justifyContent('between'),
                  cm.sp('mb', 1.5),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('nav.progress', {}, { defaultValue: 'Progress' })}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                  )}
                  style={{ color: p.color }}
                >
                  {pct}%
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.h(1.5),
                  cm.w('full'),
                  cm.bgColor('surface-container'),
                  cm.cornerRadius('full'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(cm.h('full'), cm.cornerRadius('full'), cm.transition('all'))}
                  style={{ width: `${pct}%`, backgroundColor: p.color }}
                  aria-hidden="true"
                />
              </div>
            </div>

            {sectionsCount > 0 && (
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                  cm.tabularNumbers,
                  cm.sp('mt', 3),
                )}
              >
                {t(
                  'projectTriad.sections',
                  { count: sectionsCount },
                  { defaultValue: '{{count}} sections' },
                )}
              </p>
            )}
          </Link>
        )
      })}
    </section>
  )
}
