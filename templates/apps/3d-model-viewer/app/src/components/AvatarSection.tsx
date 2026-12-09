import { useRef, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AvatarSection() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [avatarSrc, setAvatarSrc] = useState('https://picsum.photos/seed/AvatarSection-1/1200/800')
  const [loading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleChangePhoto = () => fileInputRef.current?.click()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarSrc(URL.createObjectURL(file))
  }

  const handleRemove = () => {
    setAvatarSrc('')
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 6 }),
        cm.sp('mb', 12),
        cm.sp('p', 6),
        cm.bgColor('surface-container-highest'),
        cm.cornerRadius('lg'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 15),
      )}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/gif,image/png"
        className={cm.display('hidden')}
        onChange={handleFileChange}
      />
      <button
        type="button"
        aria-label={t('avatarSection.changePhoto', {}, { defaultValue: 'Change photo' })}
        className={cm.cn(
          cm.w(24),
          cm.h(24),
          cm.roundedFull,
          cm.shrink0,
          cm.cursorPointer,
          cm.bgColor('surface-container'),
          cm.overflow('hidden'),
          cm.borderWidth(2),
          cm.borderColor('surface'),
          cm.position('relative'),
          'group',
        )}
        onClick={handleChangePhoto}
      >
        <img
          alt={t('avatarSection.currentAvatar', {}, { defaultValue: 'Current Avatar' })}
          className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
          data-alt="professional headshot of a young woman with soft natural lighting against a dark neutral background"
          src={avatarSrc}
        />
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.position('absolute'),
            cm.inset(0),
            cm.bgColor('background', 50),
            cm.opacity(0),
            cm.when({ group: 'hover' }).opacity(100),
            cm.transition('opacity'),
            cm.backdropBlur('sm'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface'))}>upload</span>
        </div>
      </button>
      <div>
        <div className={cm.cn(cm.flex({ gap: 3 }), cm.sp('mb', 2))}>
          <button
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textPrimary,
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.when({ on: 'hover' }).bgColor('surface-bright'),
              cm.transition('colors'),
              cm.bgColor('surface-container-low'),
            )}
            onClick={handleChangePhoto}
            disabled={loading}
          >
            {t('avatarSection.changePhoto', {}, { defaultValue: 'Change photo' })}
          </button>
          <button
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('error'),
              cm.when({ on: 'hover' }).textColor('error-container'),
              cm.transition('colors'),
            )}
            onClick={handleRemove}
            disabled={loading}
          >
            {t('common.remove', {}, { defaultValue: 'Remove' })}
          </button>
        </div>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('outline'), cm.fontFamily('body'))}>
          {t('avatarSection.formatHint', {}, { defaultValue: 'JPG, GIF or PNG. 1MB max.' })}
        </p>
      </div>
    </div>
  )
}

export default AvatarSection
export { AvatarSection }
