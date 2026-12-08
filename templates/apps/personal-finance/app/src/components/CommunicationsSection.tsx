import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function CommunicationsSection({
  emailAlerts,
  pushNotifications,
  weeklyDigest,
  onEmailAlertsChange,
  onPushNotificationsChange,
  onWeeklyDigestChange,
}: {
  emailAlerts: boolean
  pushNotifications: boolean
  weeklyDigest: boolean
  onEmailAlertsChange: (v: boolean) => void
  onPushNotificationsChange: (v: boolean) => void
  onWeeklyDigestChange: (v: boolean) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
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
        {t('communicationsSection.title', {}, { defaultValue: 'Communications' })}
      </h2>
      <div className={cm.stack(6)}>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.justifyContent('between'))}>
          <div>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>
              {t('communicationsSection.emailAlertsLabel', {}, { defaultValue: 'Email Alerts' })}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('foreground-secondary'))}>
              {t(
                'communicationsSection.emailAlertsDescription',
                {},
                { defaultValue: 'Transactional receipts and login alerts.' },
              )}
            </p>
          </div>
          <label
            className={cm.cn(
              cm.cursorPointer,
              cm.position('relative'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
            )}
          >
            <input
              aria-label={t(
                'communicationsSection.emailAlertsLabel',
                {},
                { defaultValue: 'Email Alerts' },
              )}
              checked={emailAlerts}
              className={cm.cn(cm.srOnly, 'peer')}
              type="checkbox"
              onChange={(e) => onEmailAlertsChange(e.target.checked)}
            />
            <div
              className={cm.cn(
                cm.roundedFull,
                cm.w(11),
                cm.h(6),
                cm.bgColor('border-secondary'),
                cm.when({ peer: 'focus' }).outline('none'),
                'peer',
                cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                cm.when({ rtl: true, peer: 'checked', part: 'after' }).translateX('-full'),
                cm.when({ peer: 'checked', part: 'after' }).borderColor('surface'),
                cm.when({ part: 'after' }).content(''),
                cm.when({ part: 'after' }).position('absolute'),
                cm.when({ part: 'after' }).offset('top', { px: 2 }),
                cm.when({ part: 'after' }).offset('start', { px: 2 }),
                cm.when({ part: 'after' }).bgColor('surface'),
                cm.when({ part: 'after' }).borderColor('border-secondary'),
                cm.when({ part: 'after' }).borderWidth(),
                cm.when({ part: 'after' }).cornerRadius('full'),
                cm.when({ part: 'after' }).h(5),
                cm.when({ part: 'after' }).w(5),
                cm.when({ part: 'after' }).transition('all'),
                cm.when({ peer: 'checked' }).bgColor('primary'),
              )}
            ></div>
          </label>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.justifyContent('between'))}>
          <div>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>
              {t(
                'communicationsSection.pushNotificationsLabel',
                {},
                { defaultValue: 'Push Notifications' },
              )}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('foreground-secondary'))}>
              {t(
                'communicationsSection.pushNotificationsDescription',
                {},
                { defaultValue: 'Real-time spend notifications.' },
              )}
            </p>
          </div>
          <label
            className={cm.cn(
              cm.cursorPointer,
              cm.position('relative'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
            )}
          >
            <input
              aria-label={t(
                'communicationsSection.pushNotificationsLabel',
                {},
                { defaultValue: 'Push Notifications' },
              )}
              checked={pushNotifications}
              className={cm.cn(cm.srOnly, 'peer')}
              type="checkbox"
              onChange={(e) => onPushNotificationsChange(e.target.checked)}
            />
            <div
              className={cm.cn(
                cm.roundedFull,
                cm.w(11),
                cm.h(6),
                cm.bgColor('border-secondary'),
                cm.when({ peer: 'focus' }).outline('none'),
                'peer',
                cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                cm.when({ rtl: true, peer: 'checked', part: 'after' }).translateX('-full'),
                cm.when({ peer: 'checked', part: 'after' }).borderColor('surface'),
                cm.when({ part: 'after' }).content(''),
                cm.when({ part: 'after' }).position('absolute'),
                cm.when({ part: 'after' }).offset('top', { px: 2 }),
                cm.when({ part: 'after' }).offset('start', { px: 2 }),
                cm.when({ part: 'after' }).bgColor('surface'),
                cm.when({ part: 'after' }).borderColor('border-secondary'),
                cm.when({ part: 'after' }).borderWidth(),
                cm.when({ part: 'after' }).cornerRadius('full'),
                cm.when({ part: 'after' }).h(5),
                cm.when({ part: 'after' }).w(5),
                cm.when({ part: 'after' }).transition('all'),
                cm.when({ peer: 'checked' }).bgColor('primary'),
              )}
            ></div>
          </label>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.justifyContent('between'))}>
          <div>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>
              {t('communicationsSection.weeklyDigestLabel', {}, { defaultValue: 'Weekly Digest' })}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('foreground-secondary'))}>
              {t(
                'communicationsSection.weeklyDigestDescription',
                {},
                { defaultValue: 'Summary of your financial health.' },
              )}
            </p>
          </div>
          <label
            className={cm.cn(
              cm.cursorPointer,
              cm.position('relative'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
            )}
          >
            <input
              aria-label={t(
                'communicationsSection.weeklyDigestLabel',
                {},
                { defaultValue: 'Weekly Digest' },
              )}
              checked={weeklyDigest}
              className={cm.cn(cm.srOnly, 'peer')}
              type="checkbox"
              onChange={(e) => onWeeklyDigestChange(e.target.checked)}
            />
            <div
              className={cm.cn(
                cm.roundedFull,
                cm.w(11),
                cm.h(6),
                cm.bgColor('border-secondary'),
                cm.when({ peer: 'focus' }).outline('none'),
                'peer',
                cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                cm.when({ rtl: true, peer: 'checked', part: 'after' }).translateX('-full'),
                cm.when({ peer: 'checked', part: 'after' }).borderColor('surface'),
                cm.when({ part: 'after' }).content(''),
                cm.when({ part: 'after' }).position('absolute'),
                cm.when({ part: 'after' }).offset('top', { px: 2 }),
                cm.when({ part: 'after' }).offset('start', { px: 2 }),
                cm.when({ part: 'after' }).bgColor('surface'),
                cm.when({ part: 'after' }).borderColor('border-secondary'),
                cm.when({ part: 'after' }).borderWidth(),
                cm.when({ part: 'after' }).cornerRadius('full'),
                cm.when({ part: 'after' }).h(5),
                cm.when({ part: 'after' }).w(5),
                cm.when({ part: 'after' }).transition('all'),
                cm.when({ peer: 'checked' }).bgColor('primary'),
              )}
            ></div>
          </label>
        </div>
      </div>
    </section>
  )
}

export default CommunicationsSection
export { CommunicationsSection }
