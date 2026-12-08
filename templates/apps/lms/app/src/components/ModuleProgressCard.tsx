import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Lesson {
  id: string
  title: string
  completed: boolean
  duration: string
  type: string
}
interface ModuleProgressCardProps {
  courseId: string
  module?: { id: string; title: string; description: string; order: number; lessons: Lesson[] }
  activeLessonIdx: number
  onSelectLesson?: (lessonId: string) => void
}

function ModuleProgressCard({
  courseId,
  module,
  activeLessonIdx,
  onSelectLesson,
}: ModuleProgressCardProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  const lessons = module?.lessons ?? []
  const nextLessonIdx = activeLessonIdx + 1 < lessons.length ? activeLessonIdx + 1 : activeLessonIdx
  const nextLessonId = lessons[nextLessonIdx]?.id ?? ''
  return (
    <div
      className={cm.cn(
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.sp('p', 6),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 10),
          cm.bgColor('surface-container-low'),
        )}
      >
        <h3 className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.fontFamily('headline'))}>
          {t(
            'moduleProgressCard.heading',
            {
              order: module?.order ?? 3,
              title:
                module?.title ??
                t(
                  'moduleProgressCard.fallbackTitle',
                  { order: 3 },
                  { defaultValue: 'Module {{order}}' },
                ),
            },
            { defaultValue: '{{title}} Progress' },
          )}
        </h3>
        <p
          className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textColor('foreground-secondary'))}
        >
          {module?.description ??
            t(
              'moduleProgressCard.fallbackDescription',
              {},
              { defaultValue: 'Foundations of Neural Nets' },
            )}
        </p>
      </div>
      <div className={cm.sp('p', 6)}>
        <div className={cm.stack(1)}>
          {lessons.map((lesson, idx) => {
            const isActive = idx === activeLessonIdx
            const isLocked = !lesson.completed && idx > activeLessonIdx
            const rowContent = (
              <>
                <div
                  className={
                    isActive
                      ? cm.cn(
                          cm.w(6),
                          cm.h(6),
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.roundedFull,
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                        )
                      : lesson.completed
                        ? cm.cn(
                            cm.w(6),
                            cm.h(6),
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.roundedFull,
                            cm.bgColor('success-light'),
                            cm.textColor('success'),
                          )
                        : cm.cn(
                            cm.w(6),
                            cm.h(6),
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.roundedFull,
                            cm.bgColor('surface-secondary'),
                            cm.textColor('foreground-tertiary'),
                          )
                  }
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                    style={
                      lesson.completed && !isActive
                        ? { fontVariationSettings: "'FILL' 1" }
                        : undefined
                    }
                  >
                    {isActive ? 'play_arrow' : lesson.completed ? 'check' : 'lock'}
                  </span>
                </div>
                <span
                  className={
                    isActive
                      ? cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('primary'))
                      : cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))
                  }
                >
                  {t(
                    'moduleProgressCard.lessonLabel',
                    { moduleOrder: module?.order ?? 3, lessonOrder: idx + 1, title: lesson.title },
                    { defaultValue: '{{moduleOrder}}.{{lessonOrder}} {{title}}' },
                  )}
                </span>
              </>
            )
            const rowClass = isActive
              ? cm.cn(
                  cm.flex({ align: 'center', gap: 3 }),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary', 5),
                  cm.borderWidth(),
                  cm.borderColor('primary', undefined, 10),
                  'group',
                )
              : cm.cn(
                  cm.flex({ align: 'center', gap: 3 }),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                  cm.transition('colors'),
                  cm.cursor('pointer'),
                  'group',
                )
            return isLocked ? (
              <div
                key={lesson.id}
                aria-disabled="true"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 3 }),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.opacity(50),
                  cm.cursor('not-allowed'),
                )}
              >
                {rowContent}
              </div>
            ) : (
              <Link
                key={lesson.id}
                to={`/course/${courseId}/lesson/${lesson.id}`}
                onClick={() => onSelectLesson?.(lesson.id)}
                className={rowClass}
              >
                {rowContent}
              </Link>
            )
          })}
        </div>
        <div
          className={cm.cn(
            cm.sp('mt', 8),
            cm.sp('pt', 6),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 10),
          )}
        >
          <Link
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 4),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', justify: 'center', gap: 2 }),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('on-primary'),
              cm.cornerRadius('xl'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).shadow('xl'),
              cm.when({ on: 'hover' }).translateY(-0.5),
              cm.transition('all'),
              'group',
            )}
            data-mol-id="btn-next-lesson"
            to={`/course/${courseId}/lesson/${nextLessonId}`}
          >
            {t('moduleProgressCard.nextLesson', {}, { defaultValue: 'Next Lesson' })}
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.when({ group: 'hover' }).translateX(1),
                cm.transition('transform'),
              )}
            >
              arrow_forward
            </span>
          </Link>
        </div>
      </div>
    </div>
  )
}

export default ModuleProgressCard
export { ModuleProgressCard }
