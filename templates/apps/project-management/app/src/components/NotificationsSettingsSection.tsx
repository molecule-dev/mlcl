/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'

import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { usePush } from '@molecule/app-react/push'
import { getClassMap } from '@molecule/app-ui'

interface ProfileResponse {
  preferences: {
    emailNotifications?: boolean
    pushNotifications?: boolean
    taskAssignments?: boolean
    projectUpdates?: boolean
  }
}

function NotificationsSettingsSection() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const { requestPermission, register, unregister } = usePush()
  const [emailNotifications, setEmailNotifications, fillEmailNotifications] = useForm({
    defaultValues: { value: true },
  }).asState('value')
  const [pushNotifications, setPushNotifications, fillPushNotifications] = useForm({
    defaultValues: { pushNotifications: false },
    resetOptions: { keepDirtyValues: true },
  }).asState('pushNotifications')
  const [taskAssignments, setTaskAssignments, fillTaskAssignments] = useForm({
    defaultValues: { value: true },
  }).asState('value')
  const [projectUpdates, setProjectUpdates, fillProjectUpdates] = useForm({
    defaultValues: { value: true },
  }).asState('value')
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const cm = getClassMap()

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await http.get<ProfileResponse>('/api/profile/me')
        const data =
          (res as unknown as { data?: ProfileResponse }).data ?? (res as unknown as ProfileResponse)
        if (cancelled) return
        const p = data.preferences ?? {}
        if (typeof p.emailNotifications === 'boolean') fillEmailNotifications(p.emailNotifications)
        if (typeof p.pushNotifications === 'boolean') fillPushNotifications(p.pushNotifications)
        if (typeof p.taskAssignments === 'boolean') fillTaskAssignments(p.taskAssignments)
        if (typeof p.projectUpdates === 'boolean') fillProjectUpdates(p.projectUpdates)
      } catch (_error) {
        // ignore — defaults remain
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [fillEmailNotifications, fillProjectUpdates, fillTaskAssignments, http, fillPushNotifications])

  const handlePushToggle = async (next: boolean) => {
    setPushNotifications(next)
    try {
      if (next) {
        await requestPermission()
        await register()
      } else {
        await unregister()
      }
    } catch (_error) {
      // Browser permission denied or service worker unavailable — keep prior visual state.
    }
  }

  const handleSave = async () => {
    setLoading(true)
    setSaved(false)
    try {
      await http.patch('/api/profile/me', {
        preferences: {
          emailNotifications,
          pushNotifications,
          taskAssignments,
          projectUpdates,
        },
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err) {
      console.error('Failed to save preferences', err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'xl' }),
          cm.when({ from: 'md' }).flexDirection('row'),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.stack(2), cm.when({ from: 'md' }).w('1/3'))}>
          <h3
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.textColor('on-background'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'notificationsSettings.description',
              {},
              { defaultValue: 'Control how you receive updates and activity alerts.' },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.w('full'), cm.stack(8), cm.when({ from: 'md' }).w('2/3'))}>
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('py', 2))}>
            <div>
              <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-background'))}>
                {t('notificationsSettings.emailLabel', {}, { defaultValue: 'Email Notifications' })}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'notificationsSettings.emailDescription',
                  {},
                  { defaultValue: 'Receive daily summaries and critical alerts via email.' },
                )}
              </p>
            </div>
            <label
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.cursorPointer,
                cm.position('relative'),
                cm.display('inline-flex'),
              )}
            >
              <input
                aria-label={t(
                  'notificationsSettings.emailLabel',
                  {},
                  { defaultValue: 'Email Notifications' },
                )}
                checked={emailNotifications}
                onChange={(e) => setEmailNotifications(e.target.checked)}
                className={cm.cn(cm.srOnly, 'peer')}
                type="checkbox"
              />
              <div
                className={cm.cn(
                  cm.h(6),
                  cm.roundedFull,
                  cm.w(11),
                  cm.bgColor('surface-container-highest'),
                  cm.when({ peer: 'focus' }).outline('none'),
                  'peer',
                  cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                  cm.when({ peer: 'checked', part: 'after' }).borderColor('surface'),
                  cm.when({ part: 'after' }).content(''),
                  cm.when({ part: 'after' }).position('absolute'),
                  cm.when({ part: 'after' }).offset('top', { px: 2 }),
                  cm.when({ part: 'after' }).offset('left', { px: 2 }),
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
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('py', 2))}>
            <div>
              <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-background'))}>
                {t('notificationsSettings.pushLabel', {}, { defaultValue: 'Push Notifications' })}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'notificationsSettings.pushDescription',
                  {},
                  { defaultValue: 'Real-time alerts on your browser or mobile device.' },
                )}
              </p>
            </div>
            <label
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.cursorPointer,
                cm.position('relative'),
                cm.display('inline-flex'),
              )}
            >
              <input
                aria-label={t(
                  'notificationsSettings.pushLabel',
                  {},
                  { defaultValue: 'Push Notifications' },
                )}
                checked={pushNotifications}
                onChange={(e) => handlePushToggle(e.target.checked)}
                className={cm.cn(cm.srOnly, 'peer')}
                type="checkbox"
              />
              <div
                className={cm.cn(
                  cm.h(6),
                  cm.roundedFull,
                  cm.w(11),
                  cm.bgColor('surface-container-highest'),
                  cm.when({ peer: 'focus' }).outline('none'),
                  'peer',
                  cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                  cm.when({ peer: 'checked', part: 'after' }).borderColor('surface'),
                  cm.when({ part: 'after' }).content(''),
                  cm.when({ part: 'after' }).position('absolute'),
                  cm.when({ part: 'after' }).offset('top', { px: 2 }),
                  cm.when({ part: 'after' }).offset('left', { px: 2 }),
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
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('py', 2))}>
            <div>
              <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-background'))}>
                {t('notificationsSettings.taskLabel', {}, { defaultValue: 'Task Assignments' })}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'notificationsSettings.taskDescription',
                  {},
                  { defaultValue: 'Notify me whenever a task is assigned to my profile.' },
                )}
              </p>
            </div>
            <label
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.cursorPointer,
                cm.position('relative'),
                cm.display('inline-flex'),
              )}
            >
              <input
                aria-label={t(
                  'notificationsSettings.taskLabel',
                  {},
                  { defaultValue: 'Task Assignments' },
                )}
                checked={taskAssignments}
                onChange={(e) => setTaskAssignments(e.target.checked)}
                className={cm.cn(cm.srOnly, 'peer')}
                type="checkbox"
              />
              <div
                className={cm.cn(
                  cm.h(6),
                  cm.roundedFull,
                  cm.w(11),
                  cm.bgColor('surface-container-highest'),
                  cm.when({ peer: 'focus' }).outline('none'),
                  'peer',
                  cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                  cm.when({ peer: 'checked', part: 'after' }).borderColor('surface'),
                  cm.when({ part: 'after' }).content(''),
                  cm.when({ part: 'after' }).position('absolute'),
                  cm.when({ part: 'after' }).offset('top', { px: 2 }),
                  cm.when({ part: 'after' }).offset('left', { px: 2 }),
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
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('py', 2))}>
            <div>
              <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-background'))}>
                {t('notificationsSettings.projectLabel', {}, { defaultValue: 'Project Updates' })}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'notificationsSettings.projectDescription',
                  {},
                  { defaultValue: 'Get notified of milestone completions and stage changes.' },
                )}
              </p>
            </div>
            <label
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.cursorPointer,
                cm.position('relative'),
                cm.display('inline-flex'),
              )}
            >
              <input
                aria-label={t(
                  'notificationsSettings.projectLabel',
                  {},
                  { defaultValue: 'Project Updates' },
                )}
                checked={projectUpdates}
                onChange={(e) => setProjectUpdates(e.target.checked)}
                className={cm.cn(cm.srOnly, 'peer')}
                type="checkbox"
              />
              <div
                className={cm.cn(
                  cm.h(6),
                  cm.roundedFull,
                  cm.w(11),
                  cm.bgColor('surface-container-highest'),
                  cm.when({ peer: 'focus' }).outline('none'),
                  'peer',
                  cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                  cm.when({ peer: 'checked', part: 'after' }).borderColor('surface'),
                  cm.when({ part: 'after' }).content(''),
                  cm.when({ part: 'after' }).position('absolute'),
                  cm.when({ part: 'after' }).offset('top', { px: 2 }),
                  cm.when({ part: 'after' }).offset('left', { px: 2 }),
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
          <div
            className={cm.cn(
              cm.sp('pt', 8),
              cm.flex({ justify: 'end', align: 'center', gap: 'md' }),
            )}
          >
            {saved && (
              <span
                className={cm.cn(cm.textSize('sm'), cm.textColor('success'))}
                role="status"
                data-testid="notifications-saved"
              >
                {t('common.saved', {}, { defaultValue: 'Saved' })}
              </span>
            )}
            <button
              onClick={handleSave}
              disabled={loading}
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.cornerRadius('lg'),
                cm.textColor('on-primary'),
                'indigo-gradient',
                cm.when({ on: 'active' }).scale(95),
                cm.transition('transform'),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
              )}
            >
              {loading
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('notificationsSettings.saveButton', {}, { defaultValue: 'Save Preferences' })}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default NotificationsSettingsSection
export { NotificationsSettingsSection }
