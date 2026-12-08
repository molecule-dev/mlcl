import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface FilterProps {
  format: string
  onFormat: (f: string) => void
  polycount: number
  onPolycount: (v: number) => void
  sort: string
  onSort: (s: string) => void
}
// Matches the formats the API accepts (glb/gltf/obj/fbx/stl) — see
// api/src/handlers/models.ts createModelSchema.
export const FORMATS = ['All Formats', 'GLB', 'GLTF', 'OBJ', 'FBX', 'STL']
export const SORTS = ['Recent', 'Name', 'Size', 'Polycount']
function ModelFilterBar({ format, onFormat, polycount, onPolycount, sort, onSort }: FilterProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const formatLabels: Record<string, string> = {
    'All Formats': t('modelFilterBar.allFormats', {}, { defaultValue: 'All Formats' }),
  }
  const sortLabels: Record<string, string> = {
    Recent: t('status.recent', {}, { defaultValue: 'Recent' }),
    Name: t('form.name', {}, { defaultValue: 'Name' }),
    Size: t('form.size', {}, { defaultValue: 'Size' }),
    Polycount: t('modelFilterBar.sortByPolycount', {}, { defaultValue: 'Polycount' }),
  }
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between', gap: 4 }),
        cm.sp('mb', 8),
        cm.sp('p', 4),
        cm.when({ from: 'xl' }).flexDirection('row'),
        cm.when({ from: 'xl' }).alignItems('center'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow({ x: 0, y: 4, blur: 20, color: { rgb: [15, 15, 35], alpha: 0.03 } }),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 2 }),
          cm.sp('pb', 2),
          cm.overflow('auto', 'x'),
          cm.when({ from: 'xl' }).sp('pb', 0),
          cm.hideScrollbar,
        )}
      >
        {FORMATS.map((f) => (
          <button
            key={f}
            onClick={() => onFormat(f)}
            className={
              f === format
                ? cm.cn(
                    cm.sp('px', 4),
                    cm.roundedFull,
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.sp('py', 1.5),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.whiteSpace('nowrap'),
                  )
                : cm.cn(
                    cm.sp('px', 4),
                    cm.roundedFull,
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.sp('py', 1.5),
                    cm.bgColor('surface-container'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.whiteSpace('nowrap'),
                  )
            }
          >
            {formatLabels[f] ?? f}
          </button>
        ))}
      </div>
      <div className={cm.flex({ align: 'center', gap: 6 })}>
        <div className={cm.flex({ align: 'center', gap: 3 })}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            {t('modelFilterBar.polycountLabel', {}, { defaultValue: 'Polycount' })}
          </span>
          <input
            className={cm.cn(
              cm.w(32),
              cm.h(1.5),
              cm.roundedFull,
              cm.cursorPointer,
              cm.accentColor('primary'),
              cm.bgColor('surface-variant'),
              cm.appearance,
            )}
            max={100}
            min={0}
            type="range"
            value={polycount}
            onChange={(e) => onPolycount(Number(e.target.value))}
          />
        </div>
        <div
          className={cm.cn(
            cm.h(6),
            cm.w('[1px]'),
            cm.bgColor('outline-variant', 50),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('block'),
          )}
        ></div>
        <div className={cm.cn(cm.cursorPointer, cm.position('relative'), 'group')}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.sp('px', 3),
              cm.textColor('on-surface'),
              cm.sp('py', 1.5),
              cm.cornerRadius('md'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 18 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              sort
            </span>
            <select
              value={sort}
              onChange={(e) => onSort(e.target.value)}
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.cursorPointer,
                cm.bgColor('transparent'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            >
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {sortLabels[s] ?? s}
                </option>
              ))}
            </select>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 16 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              expand_more
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ModelFilterBar
export { ModelFilterBar }
