import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * The signature classroom canvas — full-bleed dark video grid with a
 * floating pill-shaped control toolbar and a recording badge.
 *
 * Inspired by personal-finance's gradient hero (decorative orbs + glassy
 * pill chrome) re-cast for the dark video-conf surface called for in
 * Aula's DESIGN.md (#111827 video grid + #1e1b3a toolbar).
 */
export interface ClassroomStageProps {
  classTitle?: string
  courseLabel?: string
  isRecording?: boolean
  participantCount?: number
}

type Tile = {
  name: string
  role?: string
  speaking?: boolean
  muted?: boolean
  cameraOff?: boolean
  raisedHand?: boolean
  presenter?: boolean
  imageSeed?: string
  initials?: string
  avatarBg?: string
  avatarText?: string
}

const TILES: Tile[] = [
  {
    name: 'Prof. Maya Okafor',
    role: 'Instructor',
    speaking: true,
    presenter: true,
    imageSeed: 'aula-tile-1',
  },
  { name: 'Aiyana Vega', imageSeed: 'aula-tile-2' },
  { name: 'Kenji Park', muted: true, imageSeed: 'aula-tile-3' },
  { name: 'Priya Shah', raisedHand: true, imageSeed: 'aula-tile-4' },
  {
    name: 'Liam Bennett',
    cameraOff: true,
    initials: 'LB',
    get avatarBg() {
      return getClassMap().bgColor('primary-container')
    },
    get avatarText() {
      return getClassMap().textColor('on-primary-container')
    },
  },
  { name: 'Noor Hadid', muted: true, imageSeed: 'aula-tile-6' },
  {
    name: 'Tomás Reyes',
    cameraOff: true,
    initials: 'TR',
    get avatarBg() {
      return getClassMap().bgColor('secondary', 40)
    },
    get avatarText() {
      return getClassMap().textColor('on-secondary')
    },
  },
  { name: 'Eva Lindberg', imageSeed: 'aula-tile-8' },
]

export function ClassroomStage({
  classTitle,
  courseLabel,
  isRecording = true,
  participantCount = TILES.length,
}: ClassroomStageProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const heading =
    classTitle ??
    t('classroomStage.title', {}, { defaultValue: 'Lecture 14 — Vector fields & flux' })
  const course =
    courseLabel ?? t('classroomStage.course', {}, { defaultValue: 'Calculus II · MTH 202' })

  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.cornerRadius('3xl'),
        cm.overflow('hidden'),
        cm.bgColor({ var: '--aula-video-grid' }),
        cm.textColor('white'),
        cm.shadow('2xl'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.gradientDirection('b'),
          cm.gradientFrom('primary', 10),
          cm.gradientVia('transparent'),
          cm.gradientTo('black', 40),
          cm.pointerEvents('none'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.position('relative'),
          cm.bgColor('foreground', 30),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('surface', undefined, 10),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
          {isRecording && (
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 1 }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.bgColor('error', 90),
                cm.textColor('on-error'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              <span
                className={cm.cn(
                  cm.h(2),
                  cm.w(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface'),
                  cm.animation('pulse'),
                )}
                aria-hidden="true"
              ></span>
              {t('classroomStage.recording', {}, { defaultValue: 'Rec · 14:21' })}
            </span>
          )}
          <div>
            <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.lineHeight('tight'))}>
              {heading}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.opacity(70))}>{course}</p>
          </div>
        </div>
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.textSize('xs'), cm.opacity(90))}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>group</span>
          <span className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
            {t(
              'classroomStage.participants',
              { count: participantCount },
              { defaultValue: '{{count}} attending' },
            )}
          </span>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(3),
          cm.when({ from: 'lg' }).gridColumns(4),
          cm.gap(1),
          cm.sp('p', 1),
          cm.bgColor({ var: '--aula-video-grid' }),
        )}
      >
        {TILES.slice(0, participantCount).map((tile) => (
          <div
            key={tile.name}
            className={cm.cn(
              cm.position('relative'),
              cm.aspectRatio('video'),
              cm.overflow('hidden'),
              cm.cornerRadius('md'),
              cm.bgColor({ var: '--mol-color-text' }),
              tile.speaking && cm.cn(cm.ring(2), cm.ringColor('primary')),
              tile.presenter && cm.cn(cm.columnSpan(2), cm.rowSpan(2)),
            )}
          >
            {tile.cameraOff ? (
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h('full'),
                  cm.w('full'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.h(16),
                    cm.w(16),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    tile.avatarBg ?? cm.bgColor('primary-container'),
                    tile.avatarText ?? cm.textColor('on-primary-container'),
                  )}
                >
                  {tile.initials}
                </div>
              </div>
            ) : (
              <img
                alt={tile.name}
                src={`https://picsum.photos/seed/${tile.imageSeed}/900/600`}
                className={cm.cn(cm.h('full'), cm.w('full'), cm.objectFit('cover'))}
              />
            )}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.gradientDirection('t'),
                cm.gradientFrom('black', 60),
                cm.gradientVia('transparent'),
                cm.gradientTo('black', 10),
                cm.pointerEvents('none'),
              )}
            ></div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.position('absolute'),
                cm.inset(2, 'x'),
                cm.offset('bottom', 2),
              )}
            >
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('md'),
                  cm.bgColor('foreground', 60),
                  cm.textColor('white'),
                  cm.textTruncate,
                  cm.maxW({ percent: 70 }),
                )}
              >
                {tile.name}
                {tile.role ? (
                  <span
                    className={cm.cn(
                      cm.sp('ml', 1.5),
                      cm.textSize({ px: 9 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('secondary-light'),
                    )}
                  >
                    {tile.role}
                  </span>
                ) : null}
              </span>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
                {tile.muted && (
                  <span
                    className={cm.cn(
                      cm.h(6),
                      cm.w(6),
                      cm.cornerRadius('full'),
                      cm.bgColor('error', 80),
                      cm.textColor('on-error'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                    aria-label={t('classroomStage.muted', {}, { defaultValue: 'Muted' })}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                      mic_off
                    </span>
                  </span>
                )}
                {tile.cameraOff && (
                  <span
                    className={cm.cn(
                      cm.h(6),
                      cm.w(6),
                      cm.cornerRadius('full'),
                      cm.bgColor('foreground', 70),
                      cm.textColor('white'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                    aria-label={t('classroomStage.cameraOff', {}, { defaultValue: 'Camera off' })}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                      videocam_off
                    </span>
                  </span>
                )}
              </div>
            </div>
            {tile.raisedHand && (
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 2),
                  cm.offset('left', 2),
                  cm.h(7),
                  cm.w(7),
                  cm.cornerRadius('full'),
                  cm.bgColor('warning', 90),
                  cm.textColor({ var: '--color-on-warning', fallback: '#2a1c00' }),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.shadow('lg'),
                )}
                aria-label={t('classroomStage.handRaised', {}, { defaultValue: 'Hand raised' })}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>front_hand</span>
              </span>
            )}
            {tile.presenter && (
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.fontWeight('bold'),
                  cm.position('absolute'),
                  cm.offset('top', 3),
                  cm.offset('left', 3),
                  cm.cornerRadius('full'),
                  cm.bgColor('success', 90),
                  cm.textColor({ var: '--color-on-success', fallback: '#002200' }),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('classroomStage.presenting', {}, { defaultValue: 'Presenting' })}
              </span>
            )}
          </div>
        ))}
      </div>
      <div
        className={cm.cn(
          cm.flex({ justify: 'center' }),
          cm.position('absolute'),
          cm.inset(0, 'x'),
          cm.offset('bottom', 6),
          cm.zIndex(10),
          cm.pointerEvents('none'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--mol-color-text' }, 95),
            cm.backdropBlur('md'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 10),
            cm.shadow('2xl'),
            cm.pointerEvents('auto'),
          )}
        >
          {[
            { icon: 'mic', label: 'Mute', tone: 'default' as const },
            { icon: 'videocam', label: 'Camera', tone: 'default' as const },
            { icon: 'present_to_all', label: 'Share', tone: 'default' as const },
            { icon: 'pan_tool', label: 'Raise hand', tone: 'accent' as const },
            { icon: 'forum', label: 'Chat', tone: 'default' as const },
            { icon: 'edit_square', label: 'Whiteboard', tone: 'default' as const },
            { icon: 'meeting_room', label: 'Breakouts', tone: 'default' as const },
            { icon: 'call_end', label: 'Leave', tone: 'destructive' as const },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={() => {}}
              // TODO: wire to media
              className={cm.cn(
                cm.h(11),
                cm.w(11),
                cm.cornerRadius('full'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.transition('colors'),
                btn.tone === 'destructive' &&
                  cm.cn(
                    cm.bgColor('error'),
                    cm.textColor('on-error'),
                    cm.when({ on: 'hover' }).bgColor('error', 90),
                  ),
                btn.tone === 'accent' &&
                  cm.cn(
                    cm.bgColor('secondary'),
                    cm.textColor('on-secondary'),
                    cm.when({ on: 'hover' }).bgColor('secondary-dark'),
                  ),
                btn.tone === 'default' &&
                  cm.cn(
                    cm.bgColor('surface', 10),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).bgColor('surface', 20),
                  ),
              )}
              aria-label={btn.label}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>{btn.icon}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export default ClassroomStage
