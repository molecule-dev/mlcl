import { useRef } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'

interface BotSettingsGeneralSectionProps {
  name: string
  setName: (v: string) => void
  description: string
  setDescription: (v: string) => void
  active: boolean
  setActive: (v: boolean) => void
  avatarDataUrl?: string
  onAvatarChange?: (dataUrl: string) => void
}
function BotSettingsGeneralSection({
  name,
  setName,
  description,
  setDescription,
  active,
  setActive,
  avatarDataUrl,
  onAvatarChange,
}: BotSettingsGeneralSectionProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const avatarInputRef = useRef<HTMLInputElement>(null)
  function handleAvatarChosen(file: File) {
    const reader = new FileReader()
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : ''
      if (url) onAvatarChange?.(url)
    }
    reader.readAsDataURL(file)
  }
  return (
    <section className={cm.stack(6)}>
      <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
        <h3
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('botSettingsGeneralSection.title', {}, { defaultValue: 'General' })}
        </h3>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(3))}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('botSettingsGeneralSection.activeStatus', {}, { defaultValue: 'Active Status' })}
          </span>
          <Switch
            checked={active}
            onChange={(e) => setActive((e.target as HTMLInputElement).checked)}
            size="md"
            aria-label={t(
              'botSettingsGeneralSection.activeStatus',
              {},
              { defaultValue: 'Active Status' },
            )}
          />
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.stack(10),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          'ambient-shadow',
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(10))}>
          <div className={cm.cn(cm.position('relative'), 'group')}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(24),
                cm.h(24),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container-high'),
                cm.overflow('hidden'),
                cm.borderWidth(4),
                cm.borderColor('surface-container-lowest'),
              )}
            >
              {avatarDataUrl ? (
                <img
                  src={avatarDataUrl}
                  alt={t(
                    'botSettingsGeneralSection.currentAvatarAlt',
                    {},
                    { defaultValue: 'Bot avatar preview' },
                  )}
                  className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                  style={{ fontSize: '3rem', fontVariationSettings: "'FILL' 1" }}
                >
                  smart_toy
                </span>
              )}
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              data-mol-id="bot-avatar-input"
              className={cm.cn(cm.display('hidden'))}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleAvatarChosen(file)
              }}
            />
            <button
              type="button"
              data-mol-id="bot-avatar-upload"
              onClick={() => avatarInputRef.current?.click()}
              aria-label={t(
                'botSettingsGeneralSection.uploadAvatar',
                {},
                { defaultValue: 'Upload bot avatar' },
              )}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('right', 0),
                cm.w(8),
                cm.h(8),
                cm.bgColor('primary'),
                cm.cornerRadius('full'),
                cm.textColor('white'),
                cm.borderWidth(2),
                cm.borderColor('surface-container-lowest'),
              )}
            >
              <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                photo_camera
              </span>
            </button>
          </div>
          <div className={cm.cn(cm.flex1, cm.stack(4))}>
            <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('botSettingsGeneralSection.botNameLabel', {}, { defaultValue: 'Bot Name' })}
              </label>
              <input
                className={cm.cn(
                  cm.w('full'),
                  cm.fontWeight('medium'),
                  cm.bgColor('surface-container-high'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('2xl'),
                  cm.sp('px', 5),
                  cm.sp('py', 3.5),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                  cm.transition('shadow'),
                )}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.description', {}, { defaultValue: 'Description' })}
              </label>
              <input
                className={cm.cn(
                  cm.w('full'),
                  cm.fontWeight('medium'),
                  cm.bgColor('surface-container-high'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('2xl'),
                  cm.sp('px', 5),
                  cm.sp('py', 3.5),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                  cm.transition('shadow'),
                )}
                placeholder={t(
                  'botSettingsGeneralSection.descriptionPlaceholder',
                  {},
                  { defaultValue: 'Explain the primary goal of this bot...' },
                )}
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default BotSettingsGeneralSection
export { BotSettingsGeneralSection }
