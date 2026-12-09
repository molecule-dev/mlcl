import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PageBody, PageHeader } from '../components/PageHeader.js'

interface DeckRow {
  id: string
  name: string
  description?: string
  topic_id?: string | null
  card_count: number
  due_count: number
  mastery_pct: number
}

export function Flashcards() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [decks, setDecks] = useState<DeckRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')

  const refresh = () => {
    http
      .get<DeckRow[]>('/api/decks')
      .then((res) => {
        setDecks(Array.isArray(res.data) ? res.data : [])
        setError(null)
      })
      .catch((e: unknown) => {
        setError(
          e instanceof Error
            ? e.message
            : t('flashcards.error', {}, { defaultValue: 'Could not load decks.' }),
        )
        setDecks([])
      })
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draftName.trim()) return
    setCreating(true)
    setCreateError(null)
    try {
      const res = await http.post<{ id?: string }>('/api/decks', { name: draftName.trim() })
      // Fire-and-forget funnel event (no-ops without an analytics provider).
      void track({
        name: 'set.created',
        properties: { deckId: res.data?.id, name: draftName.trim() },
      })
      setDraftName('')
      setShowCreate(false)
      refresh()
    } catch (err) {
      setCreateError(
        err instanceof Error
          ? err.message
          : t('flashcards.createError', {}, { defaultValue: 'Could not create deck.' }),
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <div
      data-mol-id="page-flashcards"
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <PageHeader
        eyebrow={t('flashcards.eyebrow', {}, { defaultValue: 'Decks' })}
        title={t('flashcards.title', {}, { defaultValue: 'Flashcards' })}
        subtitle={t(
          'flashcards.subtitle',
          {},
          { defaultValue: 'Spaced repetition that adapts to your pace.' },
        )}
        actions={
          <button
            type="button"
            data-mol-id="flashcards-new"
            onClick={() => setShowCreate((v) => !v)}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.cornerRadius('xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              add
            </span>
            {showCreate
              ? t('common.cancel', {}, { defaultValue: 'Cancel' })
              : t('flashcards.create', {}, { defaultValue: 'New deck' })}
          </button>
        }
      />

      <PageBody>
        {showCreate ? (
          <form
            data-mol-id="flashcards-new-form"
            onSubmit={handleCreate}
            className={cm.cn(
              cm.sp('p', 5),
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <label
              htmlFor="deck-name"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('flashcards.nameLabel', {}, { defaultValue: 'Deck name' })}
            </label>
            <input
              id="deck-name"
              data-mol-id="flashcards-new-name"
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              required
              maxLength={200}
              placeholder={t(
                'flashcards.deckPrompt',
                {},
                { defaultValue: 'e.g. Spanish vocab — A1' },
              )}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            />
            {createError ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{createError}</p>
            ) : null}
            <div className={cm.cn(cm.flex({ justify: 'end', gap: 'sm' }))}>
              <button
                type="submit"
                data-mol-id="flashcards-new-submit"
                disabled={creating || !draftName.trim()}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'disabled' }).opacity(50),
                  cm.transition('opacity'),
                )}
              >
                {creating
                  ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                  : t('common.create', {}, { defaultValue: 'Create' })}
              </button>
            </div>
          </form>
        ) : null}

        {decks === null ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('flashcards.loading', {}, { defaultValue: 'Loading decks…' })}
          </p>
        ) : error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p>
        ) : decks.length === 0 ? (
          <div
            data-mol-id="flashcards-empty"
            className={cm.cn(
              cm.sp('p', 12),
              cm.textCenter,
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('5xl'),
                cm.sp('mb', 3),
                cm.opacity(50),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              style
            </span>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 1),
                cm.textColor('on-surface'),
              )}
            >
              {t('flashcards.empty.title', {}, { defaultValue: 'No decks yet' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                'serif-text',
                cm.italic,
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'flashcards.empty.body',
                {},
                { defaultValue: 'Create your first deck to start practicing.' },
              )}
            </p>
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.gap(4),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'xl' }).gridColumns(3),
            )}
          >
            {decks.map((deck) => (
              <Link
                key={deck.id}
                to={`/flashcards/${deck.id}`}
                data-mol-id="flashcards-deck-link"
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.flex({ direction: 'col', gap: 'md' }),
                  'group',
                  cm.cornerRadius({ rem: 1.5 }),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.bgColor('surface-container-lowest'),
                  cm.transition('shadow'),
                  'hover:shadow-ambient',
                )}
              >
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <div
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('primary-container', 15),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('primary'),
                        cm.textSize('2xl'),
                      )}
                      aria-hidden="true"
                    >
                      style
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.roundedFull,
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.bgColor('secondary-fixed-dim', 30),
                      cm.textColor('secondary'),
                    )}
                  >
                    {deck.due_count > 0
                      ? t(
                          'flashcards.dueCount',
                          { count: deck.due_count },
                          { defaultValue: '{{count}} due' },
                        )
                      : t('flashcards.noneDue', {}, { defaultValue: 'Up to date' })}
                  </span>
                </div>
                <div>
                  <h3
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {deck.name}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.sp('mt', 1),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'flashcards.cardSummary',
                      { count: deck.card_count },
                      { defaultValue: '{{count}} cards' },
                    )}
                  </p>
                </div>
                <div>
                  <div
                    className={cm.cn(
                      cm.flex({ justify: 'between' }),
                      cm.textSize('xs'),
                      cm.sp('mb', 2),
                      cm.fontWeight('medium'),
                    )}
                  >
                    <span className={cm.textColor('on-surface-variant')}>
                      {t('flashcards.mastery', {}, { defaultValue: 'Mastery' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textColor('primary'),
                        cm.tabularNumbers,
                      )}
                    >
                      {deck.mastery_pct}%
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.h(2),
                      cm.w('full'),
                      cm.overflow('hidden'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-highest'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.h('full'),
                        cm.cornerRadius('full'),
                        cm.gradientDirection('r'),
                        cm.gradientFrom('primary'),
                        cm.gradientTo('inverse-primary'),
                        cm.transition('all'),
                        cm.duration(700),
                        cm.ease('out'),
                      )}
                      style={{ width: `${deck.mastery_pct}%` }}
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </PageBody>
    </div>
  )
}
