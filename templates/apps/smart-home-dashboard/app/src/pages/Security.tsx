import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface CameraTile {
  id: string
  name: string
  room: string
  status: 'live' | 'recording' | 'offline'
}

interface LockTile {
  id: string
  name: string
  state: 'locked' | 'unlocked'
  lastChange: string
}

interface AlertItem {
  id: string
  icon: string
  title: string
  detail: string
  timeAgo: string
  tone: 'info' | 'warning' | 'error'
}

const CAMERAS: CameraTile[] = [
  { id: 'front', name: 'Front porch', room: 'Outdoor', status: 'live' },
  { id: 'driveway', name: 'Driveway', room: 'Outdoor', status: 'live' },
  { id: 'backyard', name: 'Backyard', room: 'Outdoor', status: 'recording' },
  { id: 'garage', name: 'Garage', room: 'Indoor', status: 'live' },
  { id: 'doorbell', name: 'Doorbell', room: 'Outdoor', status: 'live' },
  { id: 'baby', name: 'Nursery', room: 'Indoor', status: 'offline' },
]

const LOCKS: LockTile[] = [
  { id: 'front-door', name: 'Front door', state: 'locked', lastChange: '6h ago' },
  { id: 'back-door', name: 'Back door', state: 'locked', lastChange: '14h ago' },
  { id: 'garage-door', name: 'Garage', state: 'unlocked', lastChange: '12m ago' },
]

const ALERTS: AlertItem[] = [
  {
    id: '1',
    icon: 'sensors',
    title: 'Motion in driveway',
    detail: 'Driveway camera · 12:42 AM',
    timeAgo: '12m ago',
    tone: 'warning',
  },
  {
    id: '2',
    icon: 'lock_open',
    title: 'Garage door unlocked',
    detail: 'Manual unlock from app',
    timeAgo: '12m ago',
    tone: 'info',
  },
  {
    id: '3',
    icon: 'door_front',
    title: 'Front door opened',
    detail: 'Returned home · 11:18 PM',
    timeAgo: '3h ago',
    tone: 'info',
  },
  {
    id: '4',
    icon: 'warning',
    title: 'Smoke alarm test passed',
    detail: 'Hallway sensor · monthly auto-test',
    timeAgo: '1d ago',
    tone: 'info',
  },
  {
    id: '5',
    icon: 'wifi_off',
    title: 'Nursery camera offline',
    detail: 'Last seen 4h ago',
    timeAgo: '4h ago',
    tone: 'error',
  },
]

const STATUS_TONE: Record<CameraTile['status'], string> = {
  get live() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 20),
      getClassMap().textColor('success'),
    )
  },
  get recording() {
    return getClassMap().cn(getClassMap().bgColor('error', 20), getClassMap().textColor('error'))
  },
  get offline() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

const ALERT_TONE: Record<
  AlertItem['tone'],
  { accent: 'primary' | 'warning' | 'error'; bg: string }
> = {
  info: {
    accent: 'primary',
    get bg() {
      return getClassMap().bgColor('surface-container-lowest')
    },
  },
  warning: {
    accent: 'warning',
    get bg() {
      return getClassMap().bgColor('surface-container-lowest')
    },
  },
  error: {
    accent: 'error',
    get bg() {
      return getClassMap().bgColor('error-container', 40)
    },
  },
}

export function Security() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <header className={cm.flex({ direction: 'col', gap: 'xs' })}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('security.eyebrow', {}, { defaultValue: 'Watch' })}
        </p>
        <h1 className={cm.cn(cm.textSize('4xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('nav.security', {}, { defaultValue: 'Security' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t('security.subheading', {}, { defaultValue: 'Cameras, locks, and recent alerts.' })}
        </p>
      </header>

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('security.camerasHeading', {}, { defaultValue: 'Live cameras' })}
        </h2>
        <div
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {CAMERAS.map((c) => (
            <div
              key={c.id}
              className={cm.cn(
                cm.flex({ direction: 'col' }),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(40),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('on-surface', 20),
                  cm.gradientTo('on-surface', 40),
                  cm.textColor('on-surface'),
                  cm.position('relative'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.opacity(70))}
                  aria-hidden="true"
                >
                  videocam
                </span>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.roundedFull,
                    cm.fontWeight('bold'),
                    cm.position('absolute'),
                    cm.offset('top', 3),
                    cm.offset('left', 3),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    STATUS_TONE[c.status],
                  )}
                >
                  {t(`security.status.${c.status}`, {}, { defaultValue: c.status })}
                </span>
              </div>
              <div className={cm.cn(cm.sp('p', 4), cm.flex({ direction: 'col', gap: 'xs' }))}>
                <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>{c.name}</p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {c.room}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('security.locksHeading', {}, { defaultValue: 'Locks' })}
        </h2>
        <div
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
          )}
        >
          {LOCKS.map((l) => (
            <div
              key={l.id}
              className={cm.cn(
                cm.sp('p', 5),
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.accentCard({ tone: l.state === 'locked' ? 'success' : 'warning' }),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
              )}
            >
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('base'))}>{l.name}</p>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.roundedFull,
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    l.state === 'locked'
                      ? cm.cn(cm.bgColor('success-container'), cm.textColor('on-success-container'))
                      : cm.cn(
                          cm.bgColor('warning-container'),
                          cm.textColor('on-warning-container'),
                        ),
                  )}
                >
                  {t(`security.lockState.${l.state}`, {}, { defaultValue: l.state })}
                </span>
              </div>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'security.lastChange',
                  { time: l.lastChange },
                  { defaultValue: 'Last change {{time}}' },
                )}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('security.alertsHeading', {}, { defaultValue: 'Recent alerts' })}
        </h2>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {ALERTS.map((a) => (
            <div
              key={a.id}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.sp('p', 4),
                cm.accentCard({ tone: ALERT_TONE[a.tone].accent }),
                cm.cornerRadius('2xl'),
                ALERT_TONE[a.tone].bg,
              )}
            >
              <div
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.bgColor('surface-container'),
                  cm.textColor('on-surface-variant'),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">{a.icon}</span>
              </div>
              <div
                className={
                  cm.flex({ direction: 'col', gap: 'xs' }) +
                  ' ' +
                  cm.cn(cm.flexFactor(1), cm.minW(0))
                }
              >
                <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>{a.title}</p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {a.detail}
                </p>
              </div>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {a.timeAgo}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
