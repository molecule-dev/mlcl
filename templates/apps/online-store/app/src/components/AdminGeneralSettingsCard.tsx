import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
interface StoreSettings {
  storeName: string
  storeUrl: string
  storeDescription: string
  logoUrl: string
}
function AdminGeneralSettingsCard({
  store,
  onChange,
}: {
  store: StoreSettings
  onChange: (s: StoreSettings) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.sp('p', 6),
        cm.stack(6),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 2))}>
        <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}>store</span>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
          {t('adminGeneralSettingsCard.title', {}, { defaultValue: 'General Settings' })}
        </h2>
      </div>
      <div className={cm.stack(4)}>
        <div>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.display('block'),
              cm.textColor('foreground-secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.sp('mb', 1.5),
            )}
          >
            {t('adminGeneralSettingsCard.storeNameLabel', {}, { defaultValue: 'Store Name' })}
          </label>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.bgColor('surface-secondary'),
              cm.borderStyle('none'),
              cm.cornerRadius('lg'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('green-500'),
            )}
            data-mol-id="input-store-name"
            type="text"
            value={store.storeName}
            onChange={(e) => onChange({ ...store, storeName: e.target.value })}
          />
        </div>
        <div>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.display('block'),
              cm.textColor('foreground-secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.sp('mb', 1.5),
            )}
          >
            {t('adminGeneralSettingsCard.urlLabel', {}, { defaultValue: 'URL' })}
          </label>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.bgColor('surface-secondary'),
              cm.borderStyle('none'),
              cm.cornerRadius('lg'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('green-500'),
            )}
            data-mol-id="input-store-url"
            type="text"
            value={store.storeUrl}
            onChange={(e) => onChange({ ...store, storeUrl: e.target.value })}
          />
        </div>
        <div>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.display('block'),
              cm.textColor('foreground-secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.sp('mb', 1.5),
            )}
          >
            {t('form.description', {}, { defaultValue: 'Description' })}
          </label>
          <textarea
            className={cm.cn(
              cm.w('full'),
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.bgColor('surface-secondary'),
              cm.borderStyle('none'),
              cm.cornerRadius('lg'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('green-500'),
            )}
            data-mol-id="input-store-desc"
            rows={3}
            value={store.storeDescription}
            onChange={(e) => onChange({ ...store, storeDescription: e.target.value })}
          />
        </div>
        <div>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.display('block'),
              cm.textColor('foreground-secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.sp('mb', 1.5),
            )}
          >
            {t('adminGeneralSettingsCard.storeLogoLabel', {}, { defaultValue: 'Store Logo' })}
          </label>
          {/* The sr-only input stays focusable (Enter/Space opens the picker); the
              label triggers it natively on click — no scripted proxy needed. */}
          <input
            id="store-logo-upload"
            type="file"
            accept="image/svg+xml,image/png,image/jpeg"
            className={cm.cn('peer', cm.srOnly)}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onChange({ ...store, logoUrl: URL.createObjectURL(f) })
            }}
          />
          <label
            htmlFor="store-logo-upload"
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
              cm.sp('p', 8),
              cm.cursorPointer,
              cm.borderWidth(2),
              cm.borderStyle('dashed'),
              cm.borderColor('border'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-secondary'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
              cm.when({ peer: 'focus-visible' }).ring(2),
              cm.when({ peer: 'focus-visible' }).ringColor('primary', 60),
            )}
            data-mol-id="btn-upload-logo"
          >
            <span
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 2),
                cm.iconGlyphFont,
                cm.textColor('foreground-tertiary'),
              )}
            >
              cloud_upload
            </span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('block'),
                cm.textColor('foreground-secondary'),
              )}
            >
              {t(
                'adminGeneralSettingsCard.uploadPrompt',
                {},
                { defaultValue: 'Click to upload or drag and drop' },
              )}
            </span>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 1),
                cm.display('block'),
                cm.textColor('foreground-tertiary'),
              )}
            >
              {t(
                'adminGeneralSettingsCard.uploadFormats',
                {},
                { defaultValue: 'SVG, PNG, JPG (max. 800x400px)' },
              )}
            </span>
          </label>
        </div>
      </div>
    </section>
  )
}

export default AdminGeneralSettingsCard
export { AdminGeneralSettingsCard }
