import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function FloatingUploadButton() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <Link
      className={cm.cn(
        cm.position('fixed'),
        cm.offset('bottom', 20),
        cm.when({ from: 'md' }).offset('bottom', 8),
        cm.offset('right', 4),
        cm.when({ from: 'md' }).offset('right', 8),
        cm.h(14),
        cm.sp('px', 5),
        cm.when({ from: 'md' }).sp('px', 6),
        cm.cornerRadius('xl'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.textColor('on-primary'),
        cm.shadow({ x: 0, y: 12, blur: 40, color: { rgb: [15, 15, 35], alpha: 0.15 } }),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.gap(2),
        cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
        cm.when({ on: 'active' }).scale(98),
        cm.transition('all'),
        cm.duration(200),
        cm.zIndex(50),
        'group',
      )}
      to="/upload"
    >
      <span
        className={cm.cn(
          cm.iconGlyphFont,
          cm.textSize({ px: 20 }),
          cm.transition('transform'),
          cm.when({ group: 'hover' }).translateY(-0.5),
        )}
      >
        cloud_upload
      </span>
      <span className={cm.cn(cm.fontWeight('medium'), cm.letterSpacing('wide'))}>
        {t('floatingUploadButton.label', {}, { defaultValue: 'Upload Model' })}
      </span>
    </Link>
  )
}
export default FloatingUploadButton
export { FloatingUploadButton }
