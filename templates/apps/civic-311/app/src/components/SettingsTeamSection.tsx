import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Read-only team summary card.
 *
 * Honest role summary for a resident account: reporters keep the
 * default resident role; city staff accounts (ADMIN_EMAILS allow-list
 * or the seeded 311 operations desk) see staff powers on the issue
 * workflow. There is no team-management route in this template, so the
 * card summarizes the role instead of linking to a dead page.
 */
function SettingsTeamSection() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      data-mol-id="settings-team"
      className={cm.cn(
        cm.sp('p', 8),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow([
          { x: 0, y: 4, blur: 20, spread: -2, color: { rgb: [19, 27, 46], alpha: 0.04 } },
          { x: 0, y: 12, blur: 40, spread: -8, color: { rgb: [19, 27, 46], alpha: 0.08 } },
        ]),
      )}
    >
      <h3
        className={cm.cn(
          cm.textSize('xl'),
          cm.fontWeight('bold'),
          cm.sp('mb', 8),
          cm.letterSpacing('tight'),
        )}
      >
        {t('settingsTeamSection.title', {}, { defaultValue: 'Team & Permissions' })}
      </h3>
      <div className={cm.cn(cm.sp('p', 6), cm.bgColor('primary-fixed'), cm.cornerRadius('2xl'))}>
        <span
          className={cm.cn(
            cm.sp('mb', 2),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textColor('on-primary-fixed'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.display('block'),
          )}
        >
          {t('settingsTeamSection.currentRoleLabel', {}, { defaultValue: 'Your Current Role' })}
        </span>
        <h4
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('black'),
            cm.textColor('on-primary-fixed'),
            cm.lineHeight('tight'),
          )}
        >
          {t('settingsTeamSection.roleName', {}, { defaultValue: 'Resident' })}
        </h4>
        <p
          className={cm.cn(cm.textSize('xs'), cm.sp('mt', 2), cm.textColor('on-primary-fixed', 80))}
        >
          {t(
            'settingsTeamSection.roleDescription',
            {},
            {
              defaultValue:
                'Report issues, confirm your neighbors\u2019 reports, and save watch areas. City staff accounts additionally advance the status workflow and post official response notes.',
            },
          )}
        </p>
      </div>
    </section>
  )
}

export default SettingsTeamSection
export { SettingsTeamSection }
