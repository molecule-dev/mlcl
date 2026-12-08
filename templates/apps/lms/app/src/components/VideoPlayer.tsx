import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Lesson video stage on the course-detail page.
 *
 * The schema has no video assets, so this is a deliberate "no media
 * yet" placeholder rather than a fake stock image with non-functional
 * controls. When video infrastructure ships, this component should
 * accept a `videoUrl` / `posterUrl` prop and render the real player.
 */
function VideoPlayer() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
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
      data-mol-id="video-player"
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
          {t('videoPlayer.placeholderTitle', {}, { defaultValue: 'No video for this lesson yet' })}
        </p>
        <p className={cm.cn(cm.textSize('xs'), cm.opacity(70), cm.maxW('md'))}>
          {t(
            'videoPlayer.placeholderDescription',
            {},
            {
              defaultValue:
                'Read the lesson notes below — video content will appear here once your instructor uploads it.',
            },
          )}
        </p>
      </div>
    </div>
  )
}

export default VideoPlayer
export { VideoPlayer }
