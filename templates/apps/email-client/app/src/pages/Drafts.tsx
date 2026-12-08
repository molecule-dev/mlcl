import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { MeridianAppShell } from '../components/MeridianAppShell.js'
import { MeridianThreadRow } from '../components/MeridianThreadRow.js'
import type { EmailRow } from '../lib/api.js'
import { emailToThreadRow, ensureArray, formatRelativeTimestamp } from '../lib/api.js'
import { useEmails } from '../lib/useEmails.js'
import { useIsMobile } from '../lib/useIsMobile.js'

export function Drafts() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [refreshKey, setRefreshKey] = useState(0)
  const {
    emails: drafts,
    loading,
    error,
    refetch,
  } = useEmails({
    folder: 'drafts',
    refreshKey,
    limit: 100,
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const isMobile = useIsMobile()

  // Desktop keeps a default selection; mobile collapses to list → detail.
  const selected: EmailRow | null = useMemo(() => {
    if (isMobile) return (drafts.find((d) => d.id === selectedId) ?? null) as EmailRow | null
    return (drafts.find((d) => d.id === selectedId) ?? drafts[0] ?? null) as EmailRow | null
  }, [drafts, selectedId, isMobile])

  const deleteDraft = useCallback(
    async (id: string) => {
      try {
        await http.delete(`/api/drafts/${id}`)
        track({ name: 'draft.deleted', properties: { draft_id: id } })
      } finally {
        setSelectedId(null)
        setRefreshKey((k) => k + 1)
        void refetch()
      }
    },
    [http, refetch],
  )

  return (
    <MeridianAppShell refreshKey={refreshKey}>
      <div
        className={cm.cn(cm.flex({}), cm.h('full'), cm.overflow('hidden'))}
        data-mol-id="page-drafts"
      >
        <section
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            isMobile
              ? selected
                ? cm.display('hidden')
                : cm.w('full')
              : cm.cn(
                  cm.w({ px: 400 }),
                  cm.flexShrink(0),
                  cm.borderWidth(undefined, 'right'),
                  cm.borderColor('outline-variant', undefined, 40),
                ),
            cm.bgColor('surface'),
          )}
        >
          <header
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-lowest'),
              cm.position('sticky'),
              cm.offset('top', 0),
              cm.zIndex(10),
            )}
          >
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <h2
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('meridian.drafts.title', {}, { defaultValue: 'Drafts' })}
              </h2>
              <span
                className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                data-mol-id="drafts-count"
              >
                {t(
                  'meridian.drafts.count',
                  { count: drafts.length },
                  { defaultValue: '{{count}} messages' },
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/compose')}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('semibold'),
                cm.textSize('xs'),
                cm.cursorPointer,
                cm.cornerRadius('full'),
                cm.bgColor('primary', 10),
                cm.textColor('primary-dark'),
                cm.when({ on: 'hover' }).bgColor('primary', 20),
                cm.transition('colors'),
              )}
              data-mol-id="drafts-new"
            >
              {t('status.new', {}, { defaultValue: 'New' })}
            </button>
          </header>
          <div className={cm.cn(cm.flex1, cm.overflow('auto', 'y'))} data-mol-id="drafts-list">
            {loading && (
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                )}
              >
                {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
              </div>
            )}
            {!loading && error && (
              <div className={cm.cn(cm.sp('p', 6), cm.textColor('error'), cm.textSize('sm'))}>
                {error}
              </div>
            )}
            {!loading && drafts.length === 0 && (
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                )}
                data-mol-id="drafts-empty"
              >
                {t(
                  'meridian.drafts.empty',
                  {},
                  { defaultValue: 'No drafts yet — start composing.' },
                )}
              </div>
            )}
            {drafts.map((d) => (
              <MeridianThreadRow
                key={d.id}
                thread={emailToThreadRow(d, {})}
                active={d.id === selected?.id}
                onClick={() => setSelectedId(d.id)}
              />
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.flex1,
            isMobile && !selected && cm.display('hidden'),
            cm.minW(0),
            cm.bgColor('surface-container-lowest'),
            cm.overflow('auto', 'y'),
            cm.position('relative'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.position('absolute'),
              cm.inset(0),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          >
            <span
              className={cm.cn(
                cm.textSize({ rem: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.opacity(3),
                cm.rotate(-12),
                cm.userSelect('none'),
              )}
            >
              {t('meridian.drafts.watermark', {}, { defaultValue: 'Draft' })}
            </span>
          </div>
          {selected ? (
            <div
              className={cm.cn(
                cm.maxW('4xl'),
                cm.mxAuto,
                cm.sp('p', 8),
                cm.position('relative'),
                cm.zIndex(10),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(6),
              )}
            >
              <header className={cm.flex({ align: 'start', justify: 'between', gap: 'md' })}>
                <div className={cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' })}>
                  {isMobile && (
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      data-mol-id="drafts-back"
                      aria-label={t('common.back', {}, { defaultValue: 'Back' })}
                      className={cm.cn(
                        cm.sp('p', 2),
                        cm.cursorPointer,
                        cm.cornerRadius('full'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        cm.transition('colors'),
                      )}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        arrow_back
                      </span>
                    </button>
                  )}
                  <h1
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                      cm.lineHeight('tight'),
                    )}
                    data-mol-id="drafts-subject"
                  >
                    {selected.subject ||
                      t('meridian.inbox.noSubject', {}, { defaultValue: '(no subject)' })}
                  </h1>
                </div>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.flexShrink(0),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    cloud_done
                  </span>
                  {t(
                    'meridian.drafts.lastSaved',
                    { at: formatRelativeTimestamp(selected.updated_at ?? selected.created_at) },
                    { defaultValue: 'Saved {{at}}' },
                  )}
                </span>
              </header>

              <article
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.spaceBetween(4, 'vertical'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('pb', 3),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('meridian.drafts.to', {}, { defaultValue: 'To' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface'),
                    )}
                    data-mol-id="drafts-recipients"
                  >
                    {ensureArray(selected.to).join(', ') ||
                      t(
                        'meridian.drafts.noRecipients',
                        {},
                        { defaultValue: '(no recipients yet)' },
                      )}
                  </span>
                </div>
                <pre
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                    cm.lineHeight('relaxed'),
                    cm.whiteSpace('pre-wrap'),
                    cm.fontFamily('sans'),
                  )}
                  data-mol-id="drafts-body"
                >
                  {selected.body ||
                    t('meridian.drafts.noBody', {}, { defaultValue: '(empty body)' })}
                </pre>
              </article>

              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <button
                  type="button"
                  onClick={() => navigate(`/compose?draft=${selected.id}`)}
                  data-mol-id="drafts-continue"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('secondary'),
                    cm.textColor('white'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'hover' }).shadowColor('primary', 30),
                    cm.transition('shadow'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    edit
                  </span>
                  {t('meridian.drafts.continue', {}, { defaultValue: 'Continue editing' })}
                </button>
                <ConfirmButton
                  label={t('meridian.drafts.delete', {}, { defaultValue: 'Delete draft' })}
                  confirmLabel={t(
                    'meridian.drafts.confirmDelete',
                    {},
                    { defaultValue: 'Tap again to delete' },
                  )}
                  onConfirm={() => deleteDraft(selected.id)}
                  disarmSeconds={6}
                  color="error"
                  data-mol-id="drafts-delete"
                />
              </div>
            </div>
          ) : (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h('full'),
                cm.textColor('on-surface-variant'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {t('meridian.drafts.selectDraft', {}, { defaultValue: 'Select a draft to preview.' })}
            </div>
          )}
        </section>
      </div>
    </MeridianAppShell>
  )
}

export default Drafts
