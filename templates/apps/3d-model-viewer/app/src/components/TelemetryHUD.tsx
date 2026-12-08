import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface TelemetryHUDProps {
  triangles?: number
  renderTime?: string
}

function TelemetryHUD({ triangles, renderTime }: TelemetryHUDProps = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const triCount = (triangles ?? 0).toLocaleString()
  const frameTime = renderTime ?? '4.2'
  return (
    <div
      className={cm.cn(
        cm.position('absolute'),
        cm.offset('top', 6),
        cm.offset('right', 4),
        cm.when({ from: 'md' }).offset('right', { px: 340 }),
        cm.zIndex(30),
      )}
    >
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.sp('px', 4),
          cm.sp('py', 2),
          cm.flex({ align: 'center', gap: 4 }),
          cm.bgColor('surface-container-highest', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 15),
          cm.shadow({ x: 0, y: 4, blur: 32, color: { rgb: [0, 0, 0], alpha: 0.4 } }),
          cm.shadowColor('black', 40),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 2 })}>
          <span
            className={cm.cn(
              cm.w(2),
              cm.h(2),
              cm.roundedFull,
              cm.bgColor('primary'),
              cm.animation('pulse'),
            )}
          ></span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('label'),
              cm.textColor('on-surface'),
              cm.tabularNumbers,
              cm.letterSpacing('wider'),
            )}
          >
            {t(
              'telemetryHud.triangleCount',
              { count: triCount },
              { defaultValue: '{{count}} TRIS' },
            )}
          </span>
        </div>
        <div className={cm.cn(cm.h(3), cm.w({ px: 1 }), cm.bgColor('outline-variant', 30))}></div>
        <div className={cm.flex({ align: 'center', gap: 2 })}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('label'),
              cm.textColor('on-surface-variant'),
              cm.tabularNumbers,
              cm.letterSpacing('wider'),
            )}
          >
            {t('telemetryHud.frameTime', { value: frameTime }, { defaultValue: '{{value}}ms' })}
          </span>
        </div>
      </div>
    </div>
  )
}

export default TelemetryHUD
export { TelemetryHUD }
