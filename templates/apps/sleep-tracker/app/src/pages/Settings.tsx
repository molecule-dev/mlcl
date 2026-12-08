import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { loadSleepGoals, saveSleepGoals } from '../lib/goal.js'

interface ToggleSettingProps {
  label: string
  description: string
  icon: string
  enabled: boolean
  onToggle: () => void
}

function ToggleSetting({ label, description, icon, enabled, onToggle }: ToggleSettingProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
        cm.sp('p', 5),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('shadow'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(10),
            cm.w(10),
            cm.cornerRadius('xl'),
            cm.flexShrink(0),
          )}
          style={{ backgroundColor: 'rgba(108, 92, 231, 0.14)', color: 'var(--color-primary)' }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
            {icon}
          </span>
        </span>
        <div className={cm.cn(cm.minW(0))}>
          <p className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>{label}</p>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {description}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={enabled}
        className={cm.cn(
          cm.position('relative'),
          cm.flexShrink(0),
          cm.transition('all'),
          cm.h(7),
          cm.w(12),
          cm.cornerRadius('full'),
          enabled
            ? cm.cn(
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
              )
            : cm.bgColor('surface-container'),
        )}
      >
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 1),
            cm.h(5),
            cm.w(5),
            cm.cornerRadius('full'),
            cm.bgColor('white'),
            cm.shadow('md'),
            cm.transition('transform'),
            enabled ? cm.translateX(6) : cm.translateX(1),
          )}
        />
      </button>
    </div>
  )
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [bedtimeReminder, setBedtimeReminder] = useState(true)
  const [smartAlarm, setSmartAlarm] = useState(true)
  const [weeklyReport, setWeeklyReport] = useState(true)
  const [shareDevices, setShareDevices] = useState(false)
  const [savedGoals] = useState(loadSleepGoals)
  const [bedtimeGoal, setBedtimeGoal] = useState(savedGoals.bedtimeGoal)
  const [wakeGoal, setWakeGoal] = useState(savedGoals.wakeGoal)
  const [sleepGoalHours, setSleepGoalHours] = useState(savedGoals.sleepGoalHours)

  // Persist the sleep goals on change so they survive navigation and drive the
  // recovery ring (Dashboard/Trends/Night read the saved duration goal).
  useEffect(() => {
    saveSleepGoals({ sleepGoalHours, bedtimeGoal, wakeGoal })
  }, [sleepGoalHours, bedtimeGoal, wakeGoal])

  // Analytics: a goal edit commits when the input loses focus, so the
  // `goal.updated` event fires once per edit (not per keystroke/drag).
  const trackGoalUpdated = () => {
    track({
      name: 'goal.updated',
      properties: {
        sleep_goal_hours: sleepGoalHours,
        bedtime_goal: bedtimeGoal,
        wake_goal: wakeGoal,
      },
    })
  }

  return (
    <div className={cm.cn(cm.sp('p', 8), cm.spaceBetween(8, 'vertical'))}>
      <header>
        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('nav.preferences', {}, { defaultValue: 'Preferences' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 1),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('settings.goalsTitle', {}, { defaultValue: 'Sleep goals' })}
        </h2>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.sp('mt', 1),
            cm.sp('mb', 4),
          )}
        >
          {t(
            'settings.goalsCaption',
            { appName: APP_NAME },
            { defaultValue: 'Tell {{appName}} what good looks like for you' },
          )}
        </p>
        <div
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
          )}
        >
          <label className={cm.cn(cm.display('block'))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.display('block'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('settings.bedtimeGoal', {}, { defaultValue: 'Bedtime' })}
            </span>
            <input
              type="time"
              value={bedtimeGoal}
              onChange={(e) => setBedtimeGoal(e.target.value)}
              onBlur={trackGoalUpdated}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.w('full'),
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.bgColor('surface-container'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('transparent'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.transition('colors'),
              )}
            />
          </label>
          <label className={cm.cn(cm.display('block'))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.display('block'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('settings.wakeGoal', {}, { defaultValue: 'Wake time' })}
            </span>
            <input
              type="time"
              value={wakeGoal}
              onChange={(e) => setWakeGoal(e.target.value)}
              onBlur={trackGoalUpdated}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.w('full'),
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.bgColor('surface-container'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('transparent'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.transition('colors'),
              )}
            />
          </label>
          <label className={cm.cn(cm.display('block'))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.display('block'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('settings.durationGoal', {}, { defaultValue: 'Duration goal (hours)' })}
            </span>
            <input
              type="number"
              min={5}
              max={11}
              step={0.5}
              value={sleepGoalHours}
              onChange={(e) => setSleepGoalHours(Number(e.target.value))}
              onBlur={trackGoalUpdated}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.w('full'),
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.bgColor('surface-container'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('transparent'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.transition('colors'),
              )}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            />
          </label>
        </div>
      </section>

      <section className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        </h2>
        <ToggleSetting
          label={t('settings.bedtimeReminder.label', {}, { defaultValue: 'Bedtime reminder' })}
          description={t(
            'settings.bedtimeReminder.description',
            {},
            { defaultValue: 'Gentle nudge 30 minutes before your goal bedtime.' },
          )}
          icon="bedtime"
          enabled={bedtimeReminder}
          onToggle={() => setBedtimeReminder((v) => !v)}
        />
        <ToggleSetting
          label={t('settings.smartAlarm.label', {}, { defaultValue: 'Smart alarm' })}
          description={t(
            'settings.smartAlarm.description',
            {},
            { defaultValue: 'Wake within a window of light sleep before alarm time.' },
          )}
          icon="alarm"
          enabled={smartAlarm}
          onToggle={() => setSmartAlarm((v) => !v)}
        />
        <ToggleSetting
          label={t('settings.weeklyReport.label', {}, { defaultValue: 'Weekly recap email' })}
          description={t(
            'settings.weeklyReport.description',
            {},
            { defaultValue: 'Sunday morning summary of duration, score, and standout nights.' },
          )}
          icon="forward_to_inbox"
          enabled={weeklyReport}
          onToggle={() => setWeeklyReport((v) => !v)}
        />
      </section>

      <section className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
        </h2>
        <ToggleSetting
          label={t(
            'settings.shareDevices.label',
            {},
            { defaultValue: 'Share device data with researchers' },
          )}
          description={t(
            'settings.shareDevices.description',
            {},
            { defaultValue: 'Anonymised, opt-in. You can stop sharing any time.' },
          )}
          icon="science"
          enabled={shareDevices}
          onToggle={() => setShareDevices((v) => !v)}
        />
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.sp('p', 5),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h(10),
                cm.w(10),
                cm.cornerRadius('xl'),
                cm.flexShrink(0),
              )}
              style={{
                backgroundColor: 'var(--color-badge-red-bg)',
                color: 'var(--color-badge-red-fg)',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
                delete
              </span>
            </span>
            <div>
              <p className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
                {t(
                  'settings.exportDelete.label',
                  {},
                  { defaultValue: 'Export or delete your data' },
                )}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 1),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'settings.exportDelete.description',
                  {},
                  { defaultValue: 'Get a CSV of every night, or remove your account permanently.' },
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            // TODO: open export/delete data flow
            onClick={() => {}}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.borderWidth(2),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).borderColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('common.manage', {}, { defaultValue: 'Manage' })}
          </button>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
          {t('footer.language', {}, { defaultValue: 'Language' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}>
          {t(
            'common.chooseTheLanguage',
            {},
            { defaultValue: 'Choose the language used throughout the app.' },
          )}
        </p>
        <LanguagePicker />
      </section>
      <section
        className={cm.cn(cm.sp('p', 8), cm.bgColor('surface-container-low'), cm.cornerRadius('xl'))}
      >
        <div className={cm.sp('mb', 6)}>
          <h3
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
          </h3>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'common.toggleLightDark',
              {},
              { defaultValue: 'Toggle between light and dark mode.' },
            )}
          </p>
        </div>
        <ThemeToggle />
      </section>
    </div>
  )
}
