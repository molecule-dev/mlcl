import { useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

function DataPrivacySection({ onDeleteAccount }: { onDeleteAccount: () => void }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [exporting, setExporting] = useState(false)

  async function handleExport() {
    setExporting(true)
    try {
      // GET the user's full dataset and download it as a JSON file. The old path
      // (POST /api/user/export-data) was never served — there is no /user route.
      const res = await http.get('/api/export/data')
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'personal-finance-export.json'
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setExporting(false)
    }
  }

  return (
    <section
      className={cm.cn(
        cm.sp('p', 8),
        cm.cornerRadius('3xl'),
        cm.bgColor('surface-container-lowest'),
        'ambient-shadow',
      )}
    >
      <h2
        className={cm.cn(
          cm.textSize('xl'),
          cm.fontWeight('bold'),
          cm.sp('mb', 6),
          cm.textColor('success'),
        )}
      >
        {t('dataPrivacy.title', {}, { defaultValue: 'Data & Privacy' })}
      </h2>
      <div className={cm.stack(4)}>
        <button
          className={cm.cn(
            cm.w('full'),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('p', 4),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
            'group',
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.when({ on: 'hover' }).translateX(1),
            cm.transition('all'),
          )}
          onClick={handleExport}
          disabled={exporting}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('foreground-tertiary'))}
              data-icon="download"
            >
              download
            </span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('dataPrivacy.exportData', {}, { defaultValue: 'Export My Data' })}
            </span>
          </div>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textColor('foreground-tertiary'),
              cm.opacity(0),
              cm.when({ group: 'hover' }).opacity(100),
              cm.transition('opacity'),
            )}
            data-icon="chevron_right"
          >
            chevron_right
          </span>
        </button>
        <ConfirmButton
          data-mol-id="settings-delete-account"
          onConfirm={onDeleteAccount}
          disarmSeconds={6}
          size="sm"
          color="error"
          variant="ghost"
          className={cm.cn(
            cm.w('full'),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('p', 4),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
            'group',
            cm.when({ on: 'hover' }).bgColor('tertiary', 10),
            cm.transition('all'),
          )}
          confirmLabel={t(
            'settings.deleteAccountConfirm',
            {},
            { defaultValue: 'Are you sure? This action cannot be undone.' },
          )}
          label={
            <>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('tertiary'))}
                  data-icon="delete_forever"
                >
                  delete_forever
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('tertiary'),
                  )}
                >
                  {t('settings.deleteAccountModal.title', {}, { defaultValue: 'Delete Account' })}
                </span>
              </div>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textColor('tertiary', 60),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('tighter'),
                )}
              >
                {t('dataPrivacy.permanent', {}, { defaultValue: 'Permanent' })}
              </span>
            </>
          }
        />
      </div>
    </section>
  )
}

export default DataPrivacySection
export { DataPrivacySection }
