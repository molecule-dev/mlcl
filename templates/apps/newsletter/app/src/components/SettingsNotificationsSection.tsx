import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'
interface SettingsNotificationsSectionProps {
  newFollowers: boolean
  commentsNotif: boolean
  mentionsNotif: boolean
  onToggleNewFollowers: (checked: boolean) => void
  onToggleComments: (checked: boolean) => void
  onToggleMentions: (checked: boolean) => void
}
function SettingsNotificationsSection({
  newFollowers,
  commentsNotif,
  mentionsNotif,
  onToggleNewFollowers,
  onToggleComments,
  onToggleMentions,
}: SettingsNotificationsSectionProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.grid({ cols: 1, gap: 'none' }),
        cm.when({ from: 'md' }).gridColumns(12),
        cm.alignItems('start'),
        cm.columnGap(10),
        cm.rowGap(6),
      )}
    >
      <div className={cm.fvf71e6921}>
        <h3
          className={cm.cn(cm.textSize('xl'), cm.fontWeight('semibold'), cm.fontFamily('headline'))}
        >
          {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('label'),
          )}
        >
          {t(
            'settingsNotificationsSection.sectionDescription',
            {},
            { defaultValue: 'Decide when you want to be interrupted by updates.' },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.stack(6),
          cm.when({ from: 'md' }).columnSpan(8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('xl'),
          'editorial-shadow',
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('py', 2),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('surface-container-low'),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.fontFamily('label'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'settingsNotificationsSection.newFollowers',
                {},
                { defaultValue: 'New subscribers' },
              )}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'settingsNotificationsSection.newFollowersDescription',
                {},
                { defaultValue: 'Notify me when someone new joins the list.' },
              )}
            </p>
          </div>
          <Switch
            checked={newFollowers}
            onChange={(e) => onToggleNewFollowers((e.target as HTMLInputElement).checked)}
            data-mol-id="toggle-followers"
            aria-label={t(
              'settingsNotificationsSection.newFollowers',
              {},
              { defaultValue: 'New subscribers' },
            )}
          />
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('py', 2),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('surface-container-low'),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.fontFamily('label'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settingsNotificationsSection.comments', {}, { defaultValue: 'Issue delivered' })}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'settingsNotificationsSection.commentsDescription',
                {},
                { defaultValue: 'Notify me when an issue finishes sending to the list.' },
              )}
            </p>
          </div>
          <Switch
            checked={commentsNotif}
            onChange={(e) => onToggleComments((e.target as HTMLInputElement).checked)}
            data-mol-id="toggle-comments"
            aria-label={t(
              'settingsNotificationsSection.comments',
              {},
              { defaultValue: 'Issue delivered' },
            )}
          />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('py', 2))}>
          <div>
            <p
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.fontFamily('label'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settingsNotificationsSection.mentions', {}, { defaultValue: 'Unsubscribes' })}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'settingsNotificationsSection.mentionsDescription',
                {},
                { defaultValue: 'Notify me when a subscriber unsubscribes from the list.' },
              )}
            </p>
          </div>
          <Switch
            checked={mentionsNotif}
            onChange={(e) => onToggleMentions((e.target as HTMLInputElement).checked)}
            data-mol-id="toggle-mentions"
            aria-label={t(
              'settingsNotificationsSection.mentions',
              {},
              { defaultValue: 'Unsubscribes' },
            )}
          />
        </div>
      </div>
    </section>
  )
}

export default SettingsNotificationsSection
export { SettingsNotificationsSection }
