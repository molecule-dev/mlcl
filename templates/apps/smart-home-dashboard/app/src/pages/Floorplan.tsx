import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface RoomPin {
  id: string
  name: string
  /** Room rect in percent of viewport (x, y, w, h). */
  rect: { x: number; y: number; w: number; h: number }
  temperatureF: number
  devicesOn: number
}

interface DevicePin {
  id: string
  label: string
  x: number
  y: number
  icon: string
  active: boolean
}

const ROOMS: RoomPin[] = [
  {
    id: 'living',
    name: 'Living',
    rect: { x: 5, y: 10, w: 40, h: 45 },
    temperatureF: 72,
    devicesOn: 4,
  },
  {
    id: 'kitchen',
    name: 'Kitchen',
    rect: { x: 50, y: 10, w: 30, h: 30 },
    temperatureF: 70,
    devicesOn: 3,
  },
  {
    id: 'dining',
    name: 'Dining',
    rect: { x: 82, y: 10, w: 13, h: 30 },
    temperatureF: 70,
    devicesOn: 1,
  },
  {
    id: 'bedroom',
    name: 'Bedroom',
    rect: { x: 5, y: 60, w: 35, h: 35 },
    temperatureF: 68,
    devicesOn: 2,
  },
  {
    id: 'office',
    name: 'Office',
    rect: { x: 45, y: 45, w: 25, h: 25 },
    temperatureF: 71,
    devicesOn: 5,
  },
  {
    id: 'bath',
    name: 'Bath',
    rect: { x: 75, y: 45, w: 20, h: 20 },
    temperatureF: 73,
    devicesOn: 1,
  },
  {
    id: 'patio',
    name: 'Patio',
    rect: { x: 45, y: 75, w: 50, h: 20 },
    temperatureF: 64,
    devicesOn: 2,
  },
]

const DEVICES: DevicePin[] = [
  { id: 'd1', label: 'Living lamp', x: 18, y: 30, icon: 'light', active: true },
  { id: 'd2', label: 'Couch sensor', x: 28, y: 42, icon: 'sensors', active: true },
  { id: 'd3', label: 'Kitchen oven', x: 60, y: 22, icon: 'kitchen', active: false },
  { id: 'd4', label: 'Bedroom lamp', x: 16, y: 78, icon: 'light', active: true },
  { id: 'd5', label: 'Office desk lamp', x: 55, y: 56, icon: 'desk', active: true },
  { id: 'd6', label: 'Patio lights', x: 70, y: 86, icon: 'flare', active: true },
  { id: 'd7', label: 'Front camera', x: 5, y: 10, icon: 'videocam', active: true },
]

export function Floorplan() {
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
          {t('floorplan.eyebrow', {}, { defaultValue: 'Map' })}
        </p>
        <h1 className={cm.cn(cm.textSize('4xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('floorplan.heading', {}, { defaultValue: 'Floorplan' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'floorplan.subheading',
            {},
            {
              defaultValue: 'Top-down view of every device and room with live temperature overlay.',
            },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 4),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.position('relative'),
          cm.overflow('auto', 'x'),
        )}
      >
        {/* Percentage-positioned room rects cram illegibly below ~560px (the
            13%-wide Dining box cannot hold its own label), so the canvas
            keeps a floor width and scrolls horizontally on phones. */}
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.w('full'),
            cm.minW({ px: 560 }),
            cm.gradientDirection('br'),
            cm.gradientFrom('info', 10),
            cm.gradientVia('surface'),
            cm.gradientTo('warning', 10),
            cm.cornerRadius('2xl'),
          )}
          style={{ minHeight: '60vh' }}
        >
          {ROOMS.map((r) => (
            <div
              key={r.id}
              className={cm.cn(
                cm.sp('p', 3),
                cm.flex({ direction: 'col', justify: 'between' }),
                cm.position('absolute'),
                cm.borderWidth(2),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant', undefined, 60),
                cm.cornerRadius('lg'),
                cm.bgColor('surface', 40),
                cm.backdropBlur('sm'),
              )}
              style={{
                left: `${r.rect.x}%`,
                top: `${r.rect.y}%`,
                width: `${r.rect.w}%`,
                height: `${r.rect.h}%`,
              }}
            >
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 11 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {r.name}
                </span>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.roundedFull,
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.sp('py', 0.5),
                    cm.bgColor('surface'),
                    cm.textColor('on-surface'),
                    cm.tabularNumbers,
                  )}
                >
                  {t(
                    'floorplan.tempBadge',
                    { degrees: Math.round(r.temperatureF) },
                    { defaultValue: '{{degrees}}°F' },
                  )}
                </span>
              </div>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'floorplan.roomDevices',
                  { count: r.devicesOn },
                  { defaultValue: '{{count}} on' },
                )}
              </span>
            </div>
          ))}

          {DEVICES.map((d) => (
            <div
              key={d.id}
              className={cm.cn(
                cm.w(8),
                cm.h(8),
                cm.roundedFull,
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('absolute'),
                cm.translateX('-1/2'),
                cm.translateY('-1/2'),
                cm.bgColor('surface'),
                cm.shadow('md'),
                cm.textColor('on-surface'),
                d.active ? cm.cn(cm.ring(2), cm.ringColor('primary', 60)) : cm.opacity(50),
              )}
              style={{ left: `${d.x}%`, top: `${d.y}%` }}
              title={d.label}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                {d.icon}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 5),
          cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
        )}
      >
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'floorplan.legend',
            {},
            {
              defaultValue:
                'Device pins glow when active. Room dashes show their boundary; tap any room to drill in.',
            },
          )}
        </p>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          {[
            { tone: cm.bgColor('info', 30), label: 'Cool' },
            { tone: cm.bgColor('success', 30), label: 'Comfort' },
            { tone: cm.bgColor('warning', 30), label: 'Warm' },
            { tone: cm.bgColor('error', 30), label: 'Hot' },
          ].map((s) => (
            <div key={s.label} className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
              <span
                className={cm.cn(cm.w(4), cm.h(4), cm.roundedFull, s.tone)}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
