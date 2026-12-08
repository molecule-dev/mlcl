import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Lesson-page video stage. Same honest-placeholder treatment as the
 * dashboard's `<VideoPlayer>` — no fake stock image, no fake play
 * button. When real video assets arrive, swap in a real player here.
 */
function LessonVideoPlayer({
  duration,
  videoUrl: _videoUrl,
}: {
  duration?: string
  videoUrl?: string
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('mb', 4),
        cm.position('relative'),
        cm.aspectRatio('video'),
        cm.cornerRadius('xl'),
        cm.overflow('hidden'),
        cm.shadow('md'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.gradientDirection('br'),
        cm.gradientFrom('slate-900'),
        cm.gradientVia('slate-800'),
        cm.gradientTo('slate-900'),
      )}
      data-mol-id="lesson-video-player"
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 3 }),
          cm.position('absolute'),
          cm.inset(0),
          cm.textColor('white'),
          cm.textAlign('center'),
          cm.sp('px', 8),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 64 }), cm.opacity(70))}
          data-icon="play_circle"
        >
          play_circle
        </span>
        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
          {t(
            'lessonVideoPlayer.placeholderTitle',
            {},
            { defaultValue: 'No video for this lesson yet' },
          )}
        </p>
        <p className={cm.cn(cm.textSize('xs'), cm.opacity(70), cm.maxW('md'))}>
          {t(
            'lessonVideoPlayer.placeholderDescription',
            {},
            {
              defaultValue:
                'Read the lesson notes below — video will appear here once your instructor uploads it.',
            },
          )}
        </p>
      </div>
      {duration ? (
        <div
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.position('absolute'),
            cm.offset('bottom', 4),
            cm.offset('right', 4),
            cm.bgColor('foreground', 60),
            cm.backdropBlur('md'),
            cm.cornerRadius('default'),
            cm.textColor('white'),
          )}
        >
          {t('lessonVideoPlayer.duration', { duration }, { defaultValue: '{{duration}}' })}
        </div>
      ) : null}
    </div>
  )
}

export default LessonVideoPlayer
export { LessonVideoPlayer }
