import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface StreakResponse {
  streakDays?: number
  wordsThisWindow?: number
  windowDays?: number
  activeDays?: number
}

function compactNumber(value: number): string {
  if (value < 1000) return String(value)
  if (value < 1_000_000) {
    const k = value / 1000
    return (k >= 10 ? Math.round(k) : Number(k.toFixed(1))) + 'k'
  }
  const m = value / 1_000_000
  return (m >= 10 ? Math.round(m) : Number(m.toFixed(1))) + 'm'
}

function EditorStreakCard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [streak, setStreak] = useState<StreakResponse | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<StreakResponse>('/api/analytics/streak?windowDays=7')
      .then((res) => {
        if (cancelled) return
        const payload = res.data
        setStreak(payload ?? {})
      })
      .catch(() => {
        if (cancelled) return
        setStreak({})
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const streakDays = streak?.streakDays ?? 0
  const wordsThisWindow = streak?.wordsThisWindow ?? 0

  const headlineKey =
    streakDays > 0 ? 'editorStreakCard.streakMessage' : 'editorStreakCard.noStreakYet'
  const headlineDefault =
    streakDays > 0
      ? "You've written {{days}} day(s) in a row — keep it up!"
      : 'Start a streak today by publishing or drafting a post.'

  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.bgColor('tertiary-fixed'),
        cm.cornerRadius('xl'),
        'editorial-shadow',
        cm.position('relative'),
        cm.overflow('hidden'),
        'group',
      )}
      data-mol-id="editor-streak-card"
    >
      <div className={cm.fv7a8ff926}>
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.sp('mb', 2),
            cm.textColor('on-tertiary-fixed'),
            cm.fontFamily('headline'),
            cm.fontWeight('extrabold'),
          )}
        >
          {t('editorStreakCard.title', {}, { defaultValue: "Editor's Streak" })}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mb', 4),
            cm.textColor('on-tertiary-fixed', 70),
          )}
          data-mol-id="editor-streak-message"
        >
          {t(headlineKey, { days: streakDays }, { defaultValue: headlineDefault })}
        </p>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <span
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('black'), cm.textColor('tertiary'))}
            data-mol-id="editor-streak-words"
          >
            {compactNumber(wordsThisWindow)}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textColor('on-tertiary-fixed'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('editorStreakCard.wordsThisWeek', {}, { defaultValue: 'Words this week' })}
          </span>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.w(40),
          cm.h(40),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -10),
          cm.offset('bottom', -10),
          cm.bgColor('tertiary', 20),
          cm.blur('3xl'),
          cm.when({ group: 'hover' }).scale(150),
          cm.transition('transform'),
          cm.duration(700),
        )}
      ></div>
    </div>
  )
}

export default EditorStreakCard
export { EditorStreakCard }
