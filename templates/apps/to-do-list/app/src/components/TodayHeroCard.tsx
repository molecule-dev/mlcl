import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface TodayHeroCardProps {
  totalTasks: number
  completedTasks: number
  overdueTasks: number
  streakDays: number
  /** Pretty date string for the eyebrow. */
  dateLabel?: string
}

/**
 * Productivity-flair gradient hero — indigo-violet panel with massive
 * progress ring, big completion count, streak flame chip, and a soft
 * "you've got this" subhead. Translated from banking's BalanceHeroCard
 * and project-management's WelcomeHeader patterns.
 */
export function TodayHeroCard({
  totalTasks,
  completedTasks,
  overdueTasks,
  streakDays,
  dateLabel,
}: TodayHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const remaining = Math.max(0, totalTasks - completedTasks)
  const pct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  // Progress ring math: r=44, c=2*pi*r ~= 276
  const r = 44
  const c = 2 * Math.PI * r
  const offset = c * (1 - pct / 100)

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow('2xl'),
        cm.shadowColor('primary', 20),
      )}
      style={{
        background:
          'linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #be185d 100%)' /* #ec4899 was 3.53:1 (FAIL); #be185d = 6.04:1 */,
        minHeight: '320px',
      }}
    >
      {/* Decorative orbs */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('pink-400', 40),
          cm.blur('2xl'),
        )}
        aria-hidden="true"
      />

      {/* Floating dot motifs */}
      {[
        { x: 18, y: 26, c: 'rgba(255,255,255,0.45)' },
        { x: 28, y: 70, c: 'rgba(255,255,255,0.25)' },
        { x: 50, y: 22, c: 'rgba(255,255,255,0.35)' },
        { x: 64, y: 60, c: 'rgba(255,255,255,0.20)' },
        { x: 82, y: 32, c: 'rgba(255,255,255,0.30)' },
        { x: 90, y: 70, c: 'rgba(255,255,255,0.25)' },
      ].map((d, i) => (
        <span
          key={i}
          className={cm.cn(cm.position('absolute'), cm.cornerRadius('full'))}
          style={{
            left: `${d.x}%`,
            top: `${d.y}%`,
            width: '8px',
            height: '8px',
            backgroundColor: d.c,
            boxShadow: `0 0 0 6px ${d.c.replace('0.', '0.05')}`,
          }}
          aria-hidden="true"
        />
      ))}

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('p', 8),
          cm.when({ from: 'lg' }).sp('p', 10),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
          cm.alignItems('center'),
          cm.minH({ px: 320 }),
        )}
      >
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
          <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
              )}
            >
              {dateLabel ?? t('status.today', {}, { defaultValue: 'Today' })}
            </span>
            {streakDays > 0 && (
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.bgColor('amber-400', 30),
                  cm.backdropBlur('md'),
                  cm.textColor('amber-100'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  local_fire_department
                </span>
                {t(
                  'todayHeroCard.streak',
                  { count: streakDays },
                  { defaultValue: '{{count}}-day streak' },
                )}
              </span>
            )}
          </div>

          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 80),
              cm.sp('mt', 4),
              cm.sp('mb', 2),
            )}
          >
            {t('todayHeroCard.eyebrow', {}, { defaultValue: "You've got this" })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
            )}
          >
            {remaining === 0
              ? t(
                  'todayHeroCard.allDoneHeadline',
                  {},
                  { defaultValue: 'All clear · take a breath' },
                )
              : t(
                  'todayHeroCard.headline',
                  { count: remaining },
                  { defaultValue: '{{count}} tasks left today' },
                )}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.when({ from: 'md' }).textSize('base'),
              cm.textColor('white', 85),
              cm.sp('mt', 3),
              cm.maxW('md'),
            )}
          >
            {overdueTasks > 0
              ? t(
                  'todayHeroCard.overdueSubline',
                  { count: overdueTasks },
                  { defaultValue: "{{count}} overdue · let's knock those out first" },
                )
              : t(
                  'todayHeroCard.subline',
                  {},
                  { defaultValue: 'Master your momentum — one focused stretch at a time.' },
                )}
          </p>

          <div
            className={cm.cn(
              cm.sp('mt', 6),
              cm.display('grid'),
              cm.gridColumns(3),
              cm.gap(3),
              cm.maxW('md'),
            )}
          >
            <div
              className={cm.cn(
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 9 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                )}
              >
                {t('todayHeroCard.done', {}, { defaultValue: 'Done' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                )}
              >
                {completedTasks}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 9 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                )}
              >
                {t('todayHeroCard.left', {}, { defaultValue: 'Left' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                )}
              >
                {remaining}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 9 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                )}
              >
                {t('status.overdue', {}, { defaultValue: 'Overdue' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                  overdueTasks > 0 ? cm.textColor('amber-200') : '',
                )}
              >
                {overdueTasks}
              </p>
            </div>
          </div>
        </div>

        {/* Progress ring */}
        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.w(44),
              cm.h(44),
              cm.when({ from: 'lg' }).w(56),
              cm.when({ from: 'lg' }).h(56),
            )}
          >
            <svg
              className={cm.cn(cm.w('full'), cm.h('full'), cm.rotate(-90))}
              viewBox="0 0 100 100"
              aria-hidden="true"
            >
              <circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="8"
              />
              <circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke="white"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={offset}
                style={{ transition: 'stroke-dashoffset 600ms ease' }}
              />
            </svg>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              <p
                className={cm.cn(cm.textSize('5xl'), cm.fontWeight('extrabold'), cm.tabularNumbers)}
              >
                {pct}%
              </p>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 70),
                  cm.sp('mt', 1),
                )}
              >
                {t('common.completed', {}, { defaultValue: 'Completed' })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
