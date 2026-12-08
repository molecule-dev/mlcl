import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface SettingsPageHeaderProps {
  onSave: () => void
  onDiscard: () => void
  saving: boolean
  savedAt: number | null
}
function SettingsPageHeader({ onSave, onDiscard, saving, savedAt }: SettingsPageHeaderProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 12),
        cm.sp('mb', 8),
        'glass-header',
        cm.cornerRadius('xl'),
        cm.shadow('lg'),
        cm.borderWidth(),
        cm.borderColor('surface', undefined, 40),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between', gap: 6 }),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.when({ from: 'md' }).alignItems('end'),
        )}
      >
        <div>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textPrimary,
              cm.sp('mb', 4),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            <Link to="/">
              {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </Link>
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}>chevron_right</span>
            <span>{t('settingsPageHeader.title', {}, { defaultValue: 'Account Settings' })}</span>
          </nav>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('black'),
              cm.letterSpacing('tight'),
              cm.textColor('foreground'),
            )}
            data-mol-id="page-title"
          >
            {t('settingsPageHeader.title', {}, { defaultValue: 'Account Settings' })}
          </h1>
          <p className={cm.cn(cm.sp('mt', 1), cm.maxW('lg'), cm.textColor('foreground-secondary'))}>
            {t(
              'settingsPageHeader.description',
              {},
              {
                defaultValue:
                  'Manage your personal information, security preferences, and delivery addresses all in one place.',
              },
            )}
          </p>
        </div>
        <div className={cm.flex({ align: 'center', gap: 3 })}>
          <button
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.bgColor('surface'),
              cm.textColor('foreground'),
              cm.cornerRadius('md'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.shadow('sm'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('all'),
            )}
            data-mol-id="discard-changes"
            onClick={onDiscard}
            disabled={saving}
          >
            {t('common.discard', {}, { defaultValue: 'Discard' })}
          </button>
          {savedAt && (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.sp('ml', 2),
                cm.textColor('success'),
              )}
            >
              {t('common.saved', {}, { defaultValue: 'Saved' })}
            </span>
          )}
          <button
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.bgColor('primary'),
              cm.textColor('white'),
              cm.cornerRadius('md'),
              cm.shadow('sm'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.transition('all'),
            )}
            data-mol-id="save-settings"
            onClick={onSave}
            disabled={saving}
          >
            {saving
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('common.saveChanges', {}, { defaultValue: 'Save Changes' })}
          </button>
        </div>
      </div>
    </div>
  )
}

export default SettingsPageHeader
export { SettingsPageHeader }
