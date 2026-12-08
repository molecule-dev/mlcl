import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface SettingsNotificationsSectionProps {
  statusEmail: boolean
  setStatusEmail: (v: boolean) => void
  watchAreaEmail: boolean
  setWatchAreaEmail: (v: boolean) => void
  confirmationsEmail: boolean
  setConfirmationsEmail: (v: boolean) => void
  commentEmail: boolean
  setCommentEmail: (v: boolean) => void
  weeklyDigest: boolean
  setWeeklyDigest: (v: boolean) => void
  digestFrequency: string
  setDigestFrequency: (v: string) => void
  saving: boolean
  onSave: () => void
}

function SettingsNotificationsSection({
  statusEmail,
  setStatusEmail,
  watchAreaEmail,
  setWatchAreaEmail,
  confirmationsEmail,
  setConfirmationsEmail,
  commentEmail,
  setCommentEmail,
  weeklyDigest,
  setWeeklyDigest,
  digestFrequency,
  setDigestFrequency,
  saving,
  onSave,
}: SettingsNotificationsSectionProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const checkClass = cm.cn(
    cm.w(5),
    cm.h(5),
    cm.shrink0,
    cm.textPrimary,
    cm.sp('mt', 0.5),
    cm.cornerRadius('default'),
    cm.borderStyle('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary'),
  )

  return (
    <section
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
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 4, wrap: 'wrap' }),
          cm.sp('mb', 8),
        )}
      >
        <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t(
            'settingsNotifications.sectionTitle',
            {},
            { defaultValue: 'Notification & Dispatch Telemetry Channels' },
          )}
        </h3>
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.cornerRadius('xl'),
            cm.shadow('lg'),
            cm.transition('transform'),
            cm.when({ on: 'active' }).scale(95),
          )}
        >
          {saving
            ? t('common.saving', {}, { defaultValue: 'Saving...' })
            : t('common.save', {}, { defaultValue: 'Save Changes' })}
        </button>
      </div>
      <div
        className={cm.cn(cm.grid({ cols: 1, gap: 'xl' }), cm.when({ from: 'md' }).gridColumns(2))}
      >
        <div>
          <h4
            className={cm.cn(
              cm.sp('mb', 4),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
            )}
          >
            {t(
              'settingsNotifications.emailSectionTitle',
              {},
              { defaultValue: 'Email Notifications' },
            )}
          </h4>
          <div className={cm.stack(4)}>
            <label className={cm.cn(cm.flex({ align: 'start', gap: 3 }), cm.cursorPointer)}>
              <input
                data-mol-id="settings-notif-status-email"
                checked={statusEmail}
                onChange={(e) => setStatusEmail(e.target.checked)}
                className={checkClass}
                type="checkbox"
              />
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('snug'),
                )}
              >
                {t(
                  'settingsNotifications.statusLabel',
                  {},
                  { defaultValue: 'Status changes on my reports' },
                )}
              </span>
            </label>
            <label className={cm.cn(cm.flex({ align: 'start', gap: 3 }), cm.cursorPointer)}>
              <input
                data-mol-id="settings-notif-watch-area-email"
                checked={watchAreaEmail}
                onChange={(e) => setWatchAreaEmail(e.target.checked)}
                className={checkClass}
                type="checkbox"
              />
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('snug'),
                )}
              >
                {t(
                  'settingsNotifications.watchAreaLabel',
                  {},
                  { defaultValue: 'New reports in my watch areas' },
                )}
              </span>
            </label>
            <label className={cm.cn(cm.flex({ align: 'start', gap: 3 }), cm.cursorPointer)}>
              <input
                data-mol-id="settings-notif-confirmations-email"
                checked={confirmationsEmail}
                onChange={(e) => setConfirmationsEmail(e.target.checked)}
                className={checkClass}
                type="checkbox"
              />
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('snug'),
                )}
              >
                {t(
                  'settingsNotifications.confirmationsLabel',
                  {},
                  { defaultValue: 'Confirmations on my reports' },
                )}
              </span>
            </label>
          </div>
        </div>
        <div>
          <h4
            className={cm.cn(
              cm.sp('mb', 4),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
            )}
          >
            {t(
              'settingsNotifications.pushSectionTitle',
              {},
              { defaultValue: 'Community Activity' },
            )}
          </h4>
          <div className={cm.stack(4)}>
            <label className={cm.cn(cm.flex({ align: 'start', gap: 3 }), cm.cursorPointer)}>
              <input
                data-mol-id="settings-notif-comment-email"
                checked={commentEmail}
                onChange={(e) => setCommentEmail(e.target.checked)}
                className={checkClass}
                type="checkbox"
              />
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('snug'),
                )}
              >
                {t(
                  'settingsNotifications.commentLabel',
                  {},
                  { defaultValue: 'Comments on my reports' },
                )}
              </span>
            </label>
            <label className={cm.cn(cm.flex({ align: 'start', gap: 3 }), cm.cursorPointer)}>
              <input
                data-mol-id="settings-notif-weekly-digest"
                checked={weeklyDigest}
                onChange={(e) => setWeeklyDigest(e.target.checked)}
                className={checkClass}
                type="checkbox"
              />
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('snug'),
                )}
              >
                {t(
                  'settingsNotifications.weeklyDigestLabel',
                  {},
                  { defaultValue: 'Weekly neighborhood digest' },
                )}
              </span>
            </label>
            <div className={cm.sp('pt', 2)}>
              <label
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.display('block'),
                )}
              >
                {t(
                  'settingsNotifications.digestFrequencyLabel',
                  {},
                  { defaultValue: 'Digest Frequency' },
                )}
              </label>
              <select
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.w('full'),
                  cm.bgColor('surface-container-low'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('lg'),
                )}
                value={digestFrequency}
                onChange={(e) => setDigestFrequency(e.target.value)}
              >
                <option value="Every hour">
                  {t(
                    'settingsNotifications.digestFrequency.hourly',
                    {},
                    { defaultValue: 'Every hour' },
                  )}
                </option>
                <option value="Twice daily">
                  {t(
                    'settingsNotifications.digestFrequency.twiceDaily',
                    {},
                    { defaultValue: 'Twice daily' },
                  )}
                </option>
                <option value="Once daily at 8:00 AM">
                  {t(
                    'settingsNotifications.digestFrequency.daily',
                    { time: '8:00 AM' },
                    { defaultValue: 'Once daily at {{time}}' },
                  )}
                </option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default SettingsNotificationsSection
export { SettingsNotificationsSection }
