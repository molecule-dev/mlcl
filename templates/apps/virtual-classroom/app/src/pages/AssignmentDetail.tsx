import { Link, useParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function AssignmentDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const params = useParams()
  const assignmentId = params.id ?? 'demo-1'

  return (
    <div className={cm.stack(8)}>
      <Link
        to="/assignments"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 1 }),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.alignSelf('start'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>arrow_back</span>
        {t('assignmentDetail.back', {}, { defaultValue: 'All assignments' })}
      </Link>

      <header className={cm.cn(cm.stack(3))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.flexWrap('wrap'))}>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.bgColor('primary-container'),
              cm.textColor('on-primary-container'),
            )}
          >
            {t('assignmentDetail.code', {}, { defaultValue: 'BIO 211' })}
          </span>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.bgColor('secondary', 20),
              cm.textColor('secondary-dark'),
            )}
          >
            {t('assignmentDetail.status', {}, { defaultValue: 'In progress · 60%' })}
          </span>
        </div>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.maxW('3xl'),
          )}
        >
          {t(
            'assignmentDetail.title',
            {},
            { defaultValue: 'Lab report — Mitochondrial DNA inheritance patterns' },
          )}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'assignmentDetail.context',
            { instructor: 'Dr. Eun-ji Park', due: 'tomorrow · 11:59 PM' },
            { defaultValue: 'Cell Biology I · Posted by {{instructor}} · Due {{due}}' },
          )}
        </p>
      </header>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }), cm.alignItems('start'))}>
        <section
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8), cm.stack(6))}
        >
          <article
            className={cm.cn(
              cm.sp('p', 8),
              cm.stack(4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('assignmentDetail.instructionsTitle', {}, { defaultValue: 'Instructions' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'assignmentDetail.instructionsBody',
                {},
                {
                  defaultValue:
                    'Choose two model organisms from this week’s reading and write a 1,500–2,000 word report comparing their mitochondrial DNA inheritance patterns. Include at least three peer-reviewed citations and one diagram.',
                },
              )}
            </p>
            <ul className={cm.cn(cm.stack(2), cm.listStyle('none'))}>
              {[
                'Diagram comparing maternal vs. paternal inheritance routes',
                'Three peer-reviewed sources, formatted in CSE style',
                'A short reflection on disagreements between sources',
              ].map((line, i) => (
                <li
                  key={line}
                  className={cm.cn(cm.flex({ align: 'start', gap: 2 }), cm.textSize('sm'))}
                >
                  <span
                    className={cm.cn(
                      cm.h(6),
                      cm.w(6),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('bold'),
                      cm.flexShrink(0),
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className={cm.cn(cm.textColor('on-surface-variant'))}>
                    {t(`assignmentDetail.req_${i}`, {}, { defaultValue: line })}
                  </span>
                </li>
              ))}
            </ul>
          </article>

          <section
            className={cm.cn(
              cm.sp('p', 8),
              cm.stack(4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('assignmentDetail.rubricTitle', {}, { defaultValue: 'Rubric' })}
            </h2>
            <div className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 15))}>
              {[
                { label: 'Scientific accuracy', weight: '40%' },
                { label: 'Quality of analysis', weight: '30%' },
                { label: 'Citations & formatting', weight: '20%' },
                { label: 'Visual & clarity', weight: '10%' },
              ].map((row) => (
                <div
                  key={row.label}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('py', 3),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(`assignmentDetail.rubric_${row.label}`, {}, { defaultValue: row.label })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.tabularNumbers,
                      cm.textColor('primary'),
                    )}
                  >
                    {row.weight}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </section>

        <aside
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(4), cm.stack(6))}
        >
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(3),
              cm.cornerRadius('2xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientVia('primary-dark'),
              cm.gradientTo('tertiary'),
              cm.textColor('on-primary'),
              cm.shadow('xl'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.opacity(90),
              )}
            >
              {t('assignmentDetail.draftStatus', {}, { defaultValue: 'Your draft' })}
            </span>
            <p className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.lineHeight('tight'))}>
              {t('assignmentDetail.draftLabel', {}, { defaultValue: '60% complete' })}
            </p>
            <div
              className={cm.cn(
                cm.h(2),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 25),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.h('full'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('secondary'),
                  cm.gradientTo('white'),
                )}
                style={{ width: '60%' }}
              ></div>
            </div>
            <p className={cm.cn(cm.textSize('sm'), cm.opacity(90))}>
              {t(
                'assignmentDetail.draftBody',
                {},
                { defaultValue: 'Last edited 14 minutes ago · auto-saving on every change.' },
              )}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
              <Link
                to={`/whiteboard/${assignmentId}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 1 }),
                  cm.fontWeight('bold'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.transition('transform'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  edit_square
                </span>
                {t('assignmentDetail.continueDraft', {}, { defaultValue: 'Continue draft' })}
              </Link>
              <button
                type="button"
                onClick={() => {}}
                // TODO: wire to media
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 1 }),
                  cm.fontWeight('semibold'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.bgColor('surface', 10),
                  cm.backdropBlur('md'),
                  cm.when({ on: 'hover' }).bgColor('surface', 20),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  upload_file
                </span>
                {t('common.upload', {}, { defaultValue: 'Upload' })}
              </button>
            </div>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(3),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('assignmentDetail.attachmentsTitle', {}, { defaultValue: 'Attachments' })}
            </h3>
            <ul className={cm.stack(2)}>
              {[
                { icon: 'picture_as_pdf', label: 'Reading list — week 9.pdf', size: '420 KB' },
                { icon: 'description', label: 'Lab report template.docx', size: '38 KB' },
                { icon: 'science', label: 'Sample data — organisms.csv', size: '12 KB' },
              ].map((item) => (
                <li
                  key={item.label}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 3 }),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.h(9),
                      cm.w(9),
                      cm.cornerRadius('xl'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                      {item.icon}
                    </span>
                  </span>
                  <div className={cm.flex1}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                        cm.textTruncate,
                      )}
                    >
                      {item.label}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {item.size}
                    </p>
                  </div>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 20 }),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    download
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}

export default AssignmentDetail
