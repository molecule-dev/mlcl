import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Deck {
  id: string
  name: string
  description: string
  category: string
  card_count: number
  due_count: number
  new_count: number
  retention_rate: number
  total_reviews: number
  created_at: string
}

interface Card {
  id: string
  deck_id: string
  front: string
  back: string
  state: 'new' | 'learning' | 'review' | 'relearning'
  ease_factor: number
  interval_days: number
  next_review: string
  total_reviews: number
  lapses: number
  tags: string[]
}

const STATE_COLOR: Record<Card['state'], string> = {
  get new() {
    return getClassMap().cn(
      getClassMap().bgColor('info-container'),
      getClassMap().textColor('on-info-container'),
    )
  },
  get learning() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-container'),
      getClassMap().textColor('on-warning-container'),
    )
  },
  get review() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container'),
      getClassMap().textColor('on-success-container'),
    )
  },
  get relearning() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
}

export function DeckDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { deckId = '' } = useParams<{ deckId: string }>()
  const [deck, setDeck] = useState<Deck | null>(null)
  const [cards, setCards] = useState<Card[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stateFilter, setStateFilter] = useState<'all' | Card['state']>('all')

  const onDeleteDeck = async () => {
    try {
      await http.delete(`/api/decks/${deckId}`)
      void track({ name: 'deck.deleted', properties: { deck_id: deckId } })
      navigate('/decks')
    } catch (_error) {
      setError(t('deckDetail.deleteError', {}, { defaultValue: 'Failed to delete deck.' }))
    }
  }

  useEffect(() => {
    if (!deckId) return
    let cancelled = false
    setLoading(true)
    Promise.all([http.get(`/api/decks/${deckId}`), http.get(`/api/cards?deck_id=${deckId}`)])
      .then(([d, c]) => {
        if (cancelled) return
        setDeck(unwrapSingle<Deck>(d))
        setCards(unwrapList<Card>(c))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('deckDetail.loadError', {}, { defaultValue: 'Failed to load deck.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, deckId, t])

  const visible = useMemo(
    () => (stateFilter === 'all' ? cards : cards.filter((c) => c.state === stateFilter)),
    [cards, stateFilter],
  )

  if (error)
    return <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
  if (loading)
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </p>
    )
  if (!deck)
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('deckDetail.notFound', {}, { defaultValue: 'Deck not found.' })}
      </p>
    )

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(2),
        )}
      >
        <Link
          to="/decks"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
          )}
        >
          ← {t('deckDetail.backLink', {}, { defaultValue: 'All decks' })}
        </Link>
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'), cm.gap(2))}
        >
          <ConfirmButton
            label={t('decks.delete', {}, { defaultValue: 'Delete deck' })}
            confirmLabel={t(
              'decks.confirmDelete',
              {},
              { defaultValue: 'Delete this deck and all its cards? This cannot be undone.' },
            )}
            pendingLabel={t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })}
            onConfirm={onDeleteDeck}
            disarmSeconds={6}
            color="error"
            variant="outline"
            size="sm"
            data-mol-id="deck-delete"
          />
          <Link
            to={`/decks/${deck.id}/cards/new`}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.cornerRadius('default'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
            )}
          >
            + {t('deckDetail.newCardLabel', {}, { defaultValue: 'New card' })}
          </Link>
        </div>
      </div>

      <header className={cm.cn(cm.card(), cm.sp('p', 6))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'start', justify: 'between' }),
            cm.flexWrap('wrap'),
            cm.gap(3),
          )}
        >
          <div className={cm.minW(0)}>
            <h1
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.wordBreak('words'),
                '[overflow-wrap:anywhere]',
              )}
            >
              {deck.name}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
                cm.wordBreak('words'),
              )}
            >
              {deck.description}
            </p>
          </div>
          {deck.due_count > 0 && (
            <Link
              to={`/study/${deck.id}`}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('md'),
                cm.whiteSpace('nowrap'),
              )}
            >
              {t(
                'deckDetail.studyDueLabel',
                { count: deck.due_count },
                { defaultValue: 'Study {{count}} due' },
              )}
            </Link>
          )}
        </div>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(2),
            cm.gap(4),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.sp('mt', 4),
          )}
        >
          <Stat
            label={t('deckDetail.stat.total', {}, { defaultValue: 'Cards' })}
            value={`${deck.card_count}`}
          />
          <Stat
            label={t('deckDetail.stat.due', {}, { defaultValue: 'Due now' })}
            value={`${deck.due_count}`}
            accent={deck.due_count > 0}
          />
          <Stat label={t('status.new', {}, { defaultValue: 'New' })} value={`${deck.new_count}`} />
          <Stat
            label={t('deckDetail.stat.retain', {}, { defaultValue: 'Retention' })}
            value={`${Math.round(deck.retention_rate * 100)}%`}
          />
        </div>
      </header>

      <nav
        aria-label={t('deckDetail.filterLabel', {}, { defaultValue: 'Filter cards by state' })}
        className={cm.flex({ gap: 'xs', align: 'center' })}
      >
        {(['all', 'new', 'learning', 'review', 'relearning'] as const).map((s) => {
          const active = stateFilter === s
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStateFilter(s)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.cornerRadius('full'),
                active
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface-variant'),
                    ),
              )}
              aria-pressed={active}
            >
              {t(
                `deckDetail.cardState.${s}`,
                {},
                { defaultValue: s.charAt(0).toUpperCase() + s.slice(1) },
              )}
            </button>
          )
        })}
      </nav>

      {cards.length === 0 ? (
        <div
          data-mol-id="deck-cards-empty"
          className={cm.cn(
            cm.sp('p', 10),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('primary'))}
            aria-hidden="true"
          >
            style
          </span>
          <p className={cm.cn(cm.sp('mt', 2), cm.fontWeight('semibold'))}>
            {t('deckDetail.empty.heading', {}, { defaultValue: 'No cards in this deck yet' })}
          </p>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'deckDetail.empty.body',
              {},
              { defaultValue: 'Add your first card to start building memory.' },
            )}
          </p>
          <Link
            to={`/decks/${deck.id}/cards/new`}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.sp('mt', 6),
              cm.display('inline-block'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
            )}
          >
            {/* Distinct copy from the header's "+ New card" — two links whose
                accessible names share a /New card/i prefix break strict-mode
                locators (and double-target real users scanning the page). */}
            {t('deckDetail.empty.cta', {}, { defaultValue: 'Add your first card' })}
          </Link>
        </div>
      ) : visible.length === 0 ? (
        <p
          data-mol-id="deck-cards-filter-empty"
          className={cm.cn(
            cm.card(),
            cm.sp('p', 8),
            cm.textCenter,
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('deckDetail.filterEmpty', {}, { defaultValue: 'No cards match this state filter.' })}
        </p>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
          {visible.map((c) => (
            <li key={c.id}>
              <Link
                to={`/decks/${deck.id}/cards/${c.id}/edit`}
                className={cm.cn(
                  cm.card(),
                  cm.sp('p', 4),
                  cm.display('block'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                )}
              >
                <div className={cm.flex({ align: 'start', justify: 'between', gap: 'md' })}>
                  <div className={cm.cn(cm.flex1, cm.minW(0), cm.spaceBetween(1, 'vertical'))}>
                    <p
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('semibold'),
                        cm.textTruncate,
                      )}
                      style={{ fontFamily: 'var(--mol-font-serif)' }}
                    >
                      {c.front}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.lineClamp(1),
                      )}
                      style={{ fontFamily: 'var(--mol-font-serif)' }}
                    >
                      {c.back}
                    </p>
                  </div>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.shrink0)}>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.textSize('xs'),
                        cm.cornerRadius('default'),
                        STATE_COLOR[c.state],
                      )}
                    >
                      {t(`deckDetail.cardState.${c.state}`, {}, { defaultValue: c.state })}
                    </span>
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {c.interval_days > 0
                        ? t(
                            'deckDetail.intervalDays',
                            { days: c.interval_days },
                            { defaultValue: '{{days}}d' },
                          )
                        : ''}
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  const cm = getClassMap()
  return (
    <div>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
          cm.fontWeight('medium'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.sp('mt', 1),
          accent ? cm.textPrimary : '',
        )}
      >
        {value}
      </p>
    </div>
  )
}
