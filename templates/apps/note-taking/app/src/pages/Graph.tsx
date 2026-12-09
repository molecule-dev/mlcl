import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { useDefaultWorkspace, useWorkspacePages } from '../lib/api.js'

/**
 * Graph view — placeholder. The note-taking template doesn't track
 * inter-note backlinks yet (no links table / parser), so the graph
 * rendering would be either fake or a single dot per page. We render a
 * page count summary instead and link out to the Notes list. When a
 * backlink graph is wired in (parsing `[[wiki]]` links from blocks
 * into a `note_links` table), this page can be upgraded.
 */
export function Graph() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { workspace, error: wsError } = useDefaultWorkspace()
  const { pages, loading, error: pagesError } = useWorkspacePages(workspace?.id)
  const fetchError = wsError ?? pagesError

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('4xl'),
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
          {t('graph.eyebrow', {}, { defaultValue: 'Graph' })}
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
          {t('graph.title', {}, { defaultValue: 'Knowledge graph' })}
        </h1>
        <p
          className={cm.cn(cm.sp('mt', 3), cm.textColor('on-surface-variant'), cm.textSize('base'))}
          data-testid="graph-summary"
        >
          {fetchError
            ? t(
                'graph.loadError',
                { message: fetchError.message },
                { defaultValue: 'Could not load the graph: {{message}}' },
              )
            : loading
              ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
              : t(
                  'graph.subtitle',
                  { count: pages.length },
                  {
                    defaultValue:
                      '{{count}} notes in this workspace. Backlink graph rendering will appear here once notes link to each other.',
                  },
                )}
        </p>
      </header>

      <div
        className={cm.cn(
          cm.sp('p', 10),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderStyle('dashed'),
          cm.borderColor('outline-variant'),
          cm.textAlign('center'),
        )}
        data-testid="graph-placeholder"
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize({ px: 44 }),
            cm.textColor('on-surface-variant'),
          )}
          aria-hidden="true"
        >
          hub
        </span>
        <p
          className={cm.cn(
            cm.sp('mt', 3),
            cm.textColor('on-surface'),
            cm.textSize('lg'),
            cm.fontWeight('bold'),
          )}
        >
          {t('graph.placeholderTitle', {}, { defaultValue: 'Backlink graph coming soon' })}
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
            'graph.placeholderBody',
            {},
            {
              defaultValue:
                'When notes start linking to each other (with [[wiki]] syntax), an interactive force-directed graph will render here.',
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
          {t('graph.goToNotes', {}, { defaultValue: 'Browse notes →' })}
        </Link>
      </div>
    </div>
  )
}

export default Graph
