import { useMemo } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { useDefaultWorkspace, useWorkspacePages } from '../lib/api.js'

const TAG_REGEX = /#([\p{L}\p{N}_-]{2,32})/gu

interface TagSummary {
  name: string
  count: number
}

/**
 * Tags index — derives tags from `#hashtags` found in page titles
 * (lightweight; no separate tags table required). Empty state guides
 * the user to add hashtags to their note titles.
 */
export function Tags() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { workspace, error: wsError } = useDefaultWorkspace()
  const { pages, loading, error: pagesError } = useWorkspacePages(workspace?.id)
  const fetchError = wsError ?? pagesError

  const tags: TagSummary[] = useMemo(() => {
    const counts = new Map<string, number>()
    for (const page of pages) {
      const matches = (page.title || '').matchAll(TAG_REGEX)
      const seen = new Set<string>()
      for (const m of matches) {
        const tag = m[1]?.toLowerCase()
        if (!tag || seen.has(tag)) continue
        seen.add(tag)
        counts.set(tag, (counts.get(tag) ?? 0) + 1)
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }, [pages])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('6xl'),
      )}
    >
      <header className={cm.cn(cm.sp('mb', 10), cm.maxW('2xl'))}>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 2),
          )}
        >
          {t('tags.eyebrow', {}, { defaultValue: 'Index' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
          style={{
            fontFamily: 'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
          }}
        >
          {t('form.tags', {}, { defaultValue: 'Tags' })}
        </h1>
        <p
          className={cm.cn(cm.sp('mt', 3), cm.textColor('on-surface-variant'), cm.textSize('base'))}
          data-testid="tags-summary"
        >
          {t(
            'tags.subtitle',
            { tags: tags.length, notes: pages.length },
            {
              defaultValue:
                "{{tags}} tags across {{notes}} notes. Add #hashtags to a note title and they'll appear here.",
            },
          )}
        </p>
      </header>

      {fetchError ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.sp('mb', 6),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 40),
            cm.bgColor('error', 5),
            cm.textColor('on-surface'),
            cm.maxW('2xl'),
          )}
        >
          {t(
            'tags.loadError',
            { message: fetchError.message },
            { defaultValue: 'Could not load tags: {{message}}' },
          )}
        </div>
      ) : null}
      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : tags.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('p', 10),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.textAlign('center'),
            cm.maxW('2xl'),
          )}
          data-testid="tags-empty"
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 44 }),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            sell
          </span>
          <p
            className={cm.cn(
              cm.sp('mt', 3),
              cm.textColor('on-surface'),
              cm.textSize('lg'),
              cm.fontWeight('bold'),
            )}
          >
            {t('tags.emptyTitle', {}, { defaultValue: 'No tags yet' })}
          </p>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.textSize('sm'),
              cm.maxW('md'),
              cm.sp('mx', 'auto'),
            )}
          >
            {t(
              'tags.emptyBody',
              {},
              {
                defaultValue:
                  'Add #hashtags to a note title (e.g. "Reading list #books") and they will appear here automatically.',
              },
            )}
          </p>
          <Link
            to="/notes"
            className={cm.cn(
              cm.sp('mt', 4),
              cm.display('inline-flex'),
              cm.minH({ px: 40 }),
              cm.alignItems('center'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).opacity(80),
            )}
          >
            {t('tags.goToNotes', {}, { defaultValue: 'Go to notes →' })}
          </Link>
        </div>
      ) : (
        <section
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.overflow('hidden'),
          )}
          data-testid="tags-table"
        >
          <table className={cm.cn(cm.w('full'))}>
            <thead>
              <tr
                className={cm.cn(
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <th className={cm.cn(cm.textAlign('left'), cm.sp('px', 6), cm.sp('py', 3))}>
                  {t('tags.col.tag', {}, { defaultValue: 'Tag' })}
                </th>
                <th className={cm.cn(cm.textAlign('right'), cm.sp('px', 6), cm.sp('py', 3))}>
                  {t('form.notes', {}, { defaultValue: 'Notes' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 30))}>
              {tags.map((tag) => (
                <tr
                  key={tag.name}
                  className={cm.cn(
                    cm.when({ on: 'hover' }).bgColor('surface-container-low', 40),
                    cm.transition('colors'),
                  )}
                >
                  <td className={cm.cn(cm.sp('px', 6), cm.sp('py', 4))}>
                    <span className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}>
                      #{tag.name}
                    </span>
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 4),
                      cm.textAlign('right'),
                      cm.tabularNumbers,
                      cm.fontWeight('extrabold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {tag.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}

export default Tags
