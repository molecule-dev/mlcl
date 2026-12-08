import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { LanguagePairBadge } from './LanguagePairBadge.js'
import { type ProjectStatus, ProjectStatusPill } from './ProjectStatusPill.js'

export interface TranslationProject {
  id: string
  name: string
  source_lang: string
  target_lang: string
  status: ProjectStatus
  progress: number
  word_count: number
  last_activity: string
  team: ReadonlyArray<{ id: string; initials: string; color?: string }>
  due_in_days?: number
}

interface TranslationProjectCardProps {
  project: TranslationProject
}

const TEAM_TONES = [
  () => getClassMap().bgColor('primary'),
  () => getClassMap().bgColor('tertiary'),
  () => getClassMap().bgColor('secondary'),
  () => getClassMap().bgColor('success'),
  () => getClassMap().bgColor('warning'),
]

/**
 * Editorial project card — language-pair chip + status pill in the
 * header, progress bar, word count, team avatar stack, optional due
 * chip in the footer. Hover-lift + group transitions.
 *
 * Translated from personal-finance's account-card pattern, with the
 * indigo language-pair chip + tertiary status accents per Rendition's
 * DESIGN.md.
 */
export function TranslationProjectCard({ project }: TranslationProjectCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isComplete = project.status === 'approved' && project.progress >= 100

  return (
    <Link
      to={`/projects/${project.id}`}
      className={cm.cn(
        cm.sp('p', 5),
        cm.flex({ direction: 'col' }),
        cm.h('full'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('shadow'),
        'group',
        cm.cursor('pointer'),
        cm.borderWidth(),
        cm.borderColor('surface-container-lowest', undefined, 50),
        cm.when({ on: 'hover' }).borderColor('surface-container-highest'),
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.minW(0))}>
          <h3
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('bold'),
              cm.textColor('on-background'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.lineClamp(1),
            )}
          >
            {project.name}
          </h3>
          <LanguagePairBadge source={project.source_lang} target={project.target_lang} />
        </div>
        <ProjectStatusPill status={project.status} />
      </div>

      <div className={cm.cn(cm.sp('mb', 4), cm.sp('mt', 'auto'))}>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'end' }), cm.sp('mb', 2))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('nav.progress', {}, { defaultValue: 'Progress' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.fontFamily('mono'),
              isComplete ? cm.textColor('success') : cm.textColor('primary'),
            )}
          >
            {project.progress}%
          </span>
        </div>
        <div
          className={cm.cn(
            cm.w('full'),
            cm.h(1.5),
            cm.bgColor('surface-container-high'),
            cm.cornerRadius('full'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.h('full'),
              cm.cornerRadius('full'),
              isComplete ? cm.bgColor('success') : cm.bgColor('primary'),
            )}
            style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }}
          />
        </div>
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('pt', 4),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('surface-container-high', undefined, 50),
        )}
      >
        <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'common.countWords',
              { count: project.word_count.toLocaleString() },
              { defaultValue: '{{count}} words' },
            )}
          </span>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('outline'))}>
            {t(
              'translationProjectCard.lastActivity',
              { when: project.last_activity },
              { defaultValue: 'Last activity {{when}}' },
            )}
          </span>
        </div>
        {project.team.length > 0 && (
          <div
            className={cm.cn(cm.display('flex'), cm.spaceBetween(-2, 'horizontal'))}
            aria-label={t('translationProjectCard.teamAria', {}, { defaultValue: 'Project team' })}
          >
            {project.team.slice(0, 3).map((member, idx) => (
              <span
                key={member.id}
                className={cm.cn(
                  cm.w(6),
                  cm.h(6),
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.borderWidth(2),
                  cm.borderColor('surface-container-lowest'),
                  cm.textColor('white'),
                  member.color ?? TEAM_TONES[idx % TEAM_TONES.length](),
                )}
              >
                {member.initials}
              </span>
            ))}
            {project.team.length > 3 && (
              <span
                className={cm.cn(
                  cm.w(6),
                  cm.h(6),
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.borderWidth(2),
                  cm.borderColor('surface-container-lowest'),
                  cm.bgColor('surface-container-high'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                )}
              >
                +{project.team.length - 3}
              </span>
            )}
          </div>
        )}
      </div>
      {project.due_in_days !== undefined && project.due_in_days <= 7 && !isComplete && (
        <div className={cm.sp('mt', 3)}>
          <span
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.display('inline-block'),
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.cornerRadius('default'),
              cm.textSize({ px: 10 }),
              cm.bgColor('warning-light'),
              cm.textColor('warning'),
            )}
          >
            {t(
              'translationProjectCard.dueIn',
              { days: project.due_in_days },
              { defaultValue: 'Due in {{days}} days' },
            )}
          </span>
        </div>
      )}
    </Link>
  )
}
