import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface MetadataPanelProps {
  name: string
  setName: (v: string) => void
  description: string
  setDescription: (v: string) => void
  category: string
  setCategory: (v: string) => void
  tags: string[]
  setTags: (v: string[]) => void
}

function ModelEditMetadataPanel({
  name,
  setName,
  description,
  setDescription,
  category,
  setCategory,
  tags,
  setTags,
}: MetadataPanelProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [tagInput, setTagInput] = useState('')

  function handleTagKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault()
      setTags([...tags, tagInput.trim()])
      setTagInput('')
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex1,
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        'ambient-shadow ghost-border',
        cm.when({ from: 'lg' }).sp('p', 8),
      )}
    >
      <h2
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.sp('mb', 6),
          cm.textSize({ rem: 1.375 }),
          cm.textColor('on-surface'),
        )}
      >
        {t('modelEditMetadataPanel.heading', {}, { defaultValue: 'Metadata' })}
      </h2>
      <div className={cm.cn(cm.grid({ cols: 1, gap: 6 }), cm.when({ from: 'md' }).gridColumns(2))}>
        <div className={cm.cn(cm.columnSpan(1), cm.when({ from: 'md' }).columnSpan(2))}>
          <label
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.display('block'),
              cm.textSize({ rem: 0.6875 }),
              cm.letterSpacing({ em: 0.05 }),
              cm.textTransform('uppercase'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('modelEditMetadataPanel.nameLabel', {}, { defaultValue: 'Model Name' })}
          </label>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary'),
              cm.when({ on: 'focus' }).borderColor('transparent'),
              cm.transition('shadow'),
            )}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className={cm.cn(cm.columnSpan(1), cm.when({ from: 'md' }).columnSpan(2))}>
          <label
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.display('block'),
              cm.textSize({ rem: 0.6875 }),
              cm.letterSpacing({ em: 0.05 }),
              cm.textTransform('uppercase'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.description', {}, { defaultValue: 'Description' })}
          </label>
          <textarea
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary'),
              cm.when({ on: 'focus' }).borderColor('transparent'),
              cm.transition('shadow'),
              cm.resize('none'),
            )}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className={cm.columnSpan(1)}>
          <label
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.display('block'),
              cm.textSize({ rem: 0.6875 }),
              cm.letterSpacing({ em: 0.05 }),
              cm.textTransform('uppercase'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.category', {}, { defaultValue: 'Category' })}
          </label>
          <div className={cm.position('relative')}>
            <select
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.cornerRadius('xl'),
                cm.textColor('on-surface'),
                cm.appearance,
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary'),
                cm.when({ on: 'focus' }).borderColor('transparent'),
              )}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {/* Option values are stable slugs (matching the library's
              ?category= filters) — only the labels are translated. Without
              explicit values the localized display text was saved to the DB
              and never matched any filter. */}
              <option value="">
                {t('modelEditMetadataPanel.categoryNone', {}, { defaultValue: 'No category' })}
              </option>
              <option value="vehicles">
                {t(
                  'modelEditMetadataPanel.categoryVehiclesTransport',
                  {},
                  { defaultValue: 'Vehicles & Transport' },
                )}
              </option>
              <option value="characters">
                {t('modelEditMetadataPanel.categoryCharacters', {}, { defaultValue: 'Characters' })}
              </option>
              <option value="props">
                {t(
                  'modelEditMetadataPanel.categoryPropsAccessories',
                  {},
                  { defaultValue: 'Props & Accessories' },
                )}
              </option>
              <option value="architecture">
                {t(
                  'modelEditMetadataPanel.categoryArchitecture',
                  {},
                  { defaultValue: 'Architecture' },
                )}
              </option>
            </select>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('right', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
                cm.pointerEvents('none'),
              )}
              data-icon="expand_more"
            >
              expand_more
            </span>
          </div>
        </div>
        <div className={cm.columnSpan(1)}>
          <label
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.display('block'),
              cm.textSize({ rem: 0.6875 }),
              cm.letterSpacing({ em: 0.05 }),
              cm.textTransform('uppercase'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.format', {}, { defaultValue: 'Format' })}
          </label>
          <div
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.flex({ align: 'center' }),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 10),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface-variant'),
              cm.cursor('not-allowed'),
              cm.opacity(70),
            )}
          >
            <span className="mono">
              {t('modelEditMetadataPanel.formatName', {}, { defaultValue: 'GLTF / GLB Binary' })}
            </span>
          </div>
        </div>
        <div className={cm.cn(cm.columnSpan(1), cm.when({ from: 'md' }).columnSpan(2))}>
          <label
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.display('block'),
              cm.textSize({ rem: 0.6875 }),
              cm.letterSpacing({ em: 0.05 }),
              cm.textTransform('uppercase'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.tags', {}, { defaultValue: 'Tags' })}
          </label>
          <div
            className={cm.cn(
              cm.flex({ wrap: 'wrap', gap: 2 }),
              cm.sp('p', 3),
              cm.minH('[50px]'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.cornerRadius('xl'),
            )}
          >
            {tags.map((tag) => (
              <span
                key={tag}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.bgColor('surface-container'),
                  cm.cornerRadius('lg'),
                  cm.textColor('on-surface'),
                )}
              >
                {tag}
                <button
                  className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'))}
                  onClick={() => setTags(tags.filter((tag2) => tag2 !== tag))}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    data-icon="close"
                  >
                    close
                  </span>
                </button>
              </span>
            ))}
            <input
              className={cm.cn(
                cm.textSize('sm'),
                cm.flex1,
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.minW({ px: 100 }),
                cm.textColor('on-surface'),
              )}
              aria-label={t('modelEditMetadataPanel.addTagLabel', {}, { defaultValue: 'Add tag' })}
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default ModelEditMetadataPanel
export { ModelEditMetadataPanel }
