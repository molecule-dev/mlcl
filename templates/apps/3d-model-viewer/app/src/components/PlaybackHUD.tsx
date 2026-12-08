import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function PlaybackHUD() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [isPlaying, setIsPlaying] = useState(false)
  return (
    // md+ only — on phones it would sit under the centered ViewerToolbar.
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 4 }),
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
        cm.position('absolute'),
        cm.offset('bottom', 8),
        cm.offset('left', 6),
        cm.zIndex(30),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 2 }),
          cm.sp('p', 2),
          cm.bgColor('surface-container-highest', 70),
          cm.backdropBlur('lg'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.cornerRadius('xl'),
          cm.shadow('2xl'),
          cm.shadowColor('black', 50),
        )}
      >
        <button
          className={cm.cn(
            cm.sp('p', 2),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary', 80),
            cm.cornerRadius('lg'),
            cm.transition('colors'),
          )}
          onClick={() => setIsPlaying((p) => !p)}
          aria-label={
            isPlaying
              ? t('common.pause', {}, { defaultValue: 'Pause' })
              : t('common.play', {}, { defaultValue: 'Play' })
          }
        >
          <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
            {isPlaying ? 'pause' : 'play_arrow'}
          </span>
        </button>
        <div
          className={cm.cn(
            cm.w(48),
            cm.h(1),
            cm.sp('mx', 2),
            cm.roundedFull,
            cm.bgColor('surface-container-lowest'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.offset('left', 0),
              cm.h('full'),
              cm.bgColor('primary'),
              cm.w({ percent: 35 }),
              cm.shadow({ x: 0, y: 0, blur: 8, color: { rgb: [124, 58, 237], alpha: 0.5 } }),
            )}
          ></div>
        </div>
        <span
          className={cm.cn(
            cm.w(12),
            cm.textCenter,
            cm.fontFamily('label'),
            cm.textSize({ px: 10 }),
            cm.textColor('on-surface-variant'),
            cm.tabularNumbers,
          )}
        >
          00:14:02
        </span>
      </div>
    </div>
  )
}

export default PlaybackHUD
export { PlaybackHUD }
