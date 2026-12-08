import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

type Grade = Record<string, unknown>

function GradeBreakdownTable({ grades = [] }: { grades?: Grade[] }) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const getLetterGrade = (score: number, max: number) => {
    const pct = max > 0 ? Math.round((score / max) * 100) : 0
    return pct >= 90 ? 'A' : pct >= 80 ? 'B' : pct >= 70 ? 'C' : pct >= 60 ? 'D' : 'F'
  }

  const formatDate = (raw: unknown) => {
    if (!raw) return ''
    const d = new Date(String(raw))
    if (Number.isNaN(d.getTime())) return ''
    return t(
      'gradeBreakdownTable.dateShort',
      {
        month: d.toLocaleDateString('en-US', { month: 'short' }),
        day: d.getDate(),
      },
      { defaultValue: '{{month}} {{day}}' },
    )
  }

  return (
    <section
      className={cm.cn(
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.overflow('hidden'),
      )}
      data-mol-id="grade-breakdown-table"
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 5),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('border'),
        )}
      >
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.fontFamily('headline'))}>
          {t('gradeBreakdownTable.sectionTitle', {}, { defaultValue: 'Recent Assessments' })}
        </h2>
      </div>

      {grades.length === 0 ? (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.sp('p', 10),
            cm.textColor('on-surface-variant'),
            cm.gap(2),
          )}
          data-mol-id="grade-breakdown-empty"
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('outline', 60))}
          >
            grade
          </span>
          <p className={cm.cn(cm.textSize('sm'), cm.textCenter)}>
            {t(
              'gradeBreakdownTable.empty',
              {},
              {
                defaultValue:
                  'No grades yet — once your assignments are graded they will appear here.',
              },
            )}
          </p>
        </div>
      ) : (
        <div className={cm.cn(cm.overflow('auto', 'x'), 'custom-scrollbar')}>
          <table className={cm.cn(cm.w('full'), cm.textAlign('left'), cm.tableBorders('collapse'))}>
            <thead>
              <tr className={cm.cn(cm.bgColor('surface-container-low', 50))}>
                <th
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textColor('foreground-secondary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('nav.course', {}, { defaultValue: 'Course' })}
                </th>
                <th
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textColor('foreground-secondary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('gradeBreakdownTable.columnAssignment', {}, { defaultValue: 'Assignment' })}
                </th>
                <th
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.fontWeight('bold'),
                    cm.textRight,
                    cm.textSize({ px: 10 }),
                    cm.textColor('foreground-secondary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('gradeBreakdownTable.columnScore', {}, { defaultValue: 'Score' })}
                </th>
                <th
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.fontWeight('bold'),
                    cm.textCenter,
                    cm.textSize({ px: 10 }),
                    cm.textColor('foreground-secondary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('gradeBreakdownTable.columnGrade', {}, { defaultValue: 'Grade' })}
                </th>
                <th
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.fontWeight('bold'),
                    cm.textRight,
                    cm.textSize({ px: 10 }),
                    cm.textColor('foreground-secondary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('form.date', {}, { defaultValue: 'Date' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('border', 50))}>
              {grades.map((grade, i) => {
                const score = Number(grade.score) || 0
                const maxScore = Number(grade.max_score) || 100
                const letter = getLetterGrade(score, maxScore)
                const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0
                const courseName = String(grade.course_name ?? grade.course ?? '').trim()
                const assignmentName = String(
                  grade.assignment_title ?? grade.assignment ?? grade.title ?? grade.name ?? '',
                ).trim()
                const submittedAt =
                  grade.submitted_at ??
                  (grade as { submittedAt?: string }).submittedAt ??
                  grade.graded_at ??
                  grade.created_at ??
                  null
                return (
                  <tr
                    key={i}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-secondary', 80),
                      cm.transition('colors'),
                      'group',
                    )}
                  >
                    <td
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 5),
                        cm.fontWeight('semibold'),
                        cm.textColor('foreground'),
                      )}
                    >
                      {courseName ||
                        t('gradeBreakdownTable.unknownCourse', {}, { defaultValue: '—' })}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 5),
                        cm.textColor('foreground-secondary'),
                      )}
                    >
                      {assignmentName ||
                        t('gradeBreakdownTable.unknownAssignment', {}, { defaultValue: '—' })}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 5),
                        cm.textRight,
                        cm.fontWeight('medium'),
                        pct < 78 && cm.textColor('error'),
                      )}
                    >
                      {t(
                        'gradeBreakdownTable.scoreValue',
                        { score, maxScore },
                        { defaultValue: '{{score}}/{{maxScore}}' },
                      )}
                    </td>
                    <td className={cm.cn(cm.sp('px', 6), cm.sp('py', 5), cm.textCenter)}>
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.w(8),
                          cm.h(8),
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.cornerRadius('lg'),
                          cm.bgColor('secondary', 10),
                          cm.textColor('secondary'),
                        )}
                      >
                        {t(
                          'gradeBreakdownTable.gradeValue',
                          { grade: letter },
                          { defaultValue: '{{grade}}' },
                        )}
                      </span>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 5),
                        cm.textRight,
                        cm.textSize('sm'),
                        cm.textColor('foreground-secondary'),
                      )}
                    >
                      {formatDate(submittedAt)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default GradeBreakdownTable
export { GradeBreakdownTable }
