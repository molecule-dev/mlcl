import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface ApiList {
  id: string
  owner_id: string
  name: string
  description: string
  cover_url: string | null
  visibility: 'public' | 'private'
  created_at: string
}

interface ListWithCount extends ApiList {
  itemCount: number
}

const FALLBACK_COVER = 'https://picsum.photos/seed/morsel-list-fallback/1200/700'

/** Design "List ideas" sidebar — starter prompts that pre-fill the create form. */
const LIST_IDEAS: Array<{ key: string; label: string }> = [
  { key: 'lists.ideas.cocktailBars', label: 'Cocktail bars under $15' },
  { key: 'lists.ideas.ramenByNeighborhood', label: 'Ramen by neighborhood' },
  { key: 'lists.ideas.bestBrunchBrooklyn', label: 'Best brunch in Brooklyn' },
  { key: 'lists.ideas.birthdayDinners', label: 'Birthday-worthy dinners' },
]

function ListCard({ list, isYours }: { list: ListWithCount; isYours: boolean }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const pill = isYours
    ? t('lists.pill.personal', {}, { defaultValue: 'Personal' })
    : t('lists.pill.public', {}, { defaultValue: 'Public' })
  return (
    <Link
      to={`/lists/${list.id}`}
      data-testid={`list-card-${list.id}`}
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.display('block'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.aspectRatio([16, 9]),
          cm.overflow('hidden'),
          cm.bgColor('surface-variant'),
        )}
      >
        <img
          src={list.cover_url ?? FALLBACK_COVER}
          alt={t('lists.coverAlt', { name: list.name }, { defaultValue: '{{name}} list cover' })}
          className={cm.cn(
            cm.w('full'),
            cm.h('full'),
            cm.objectFit('cover'),
            cm.transition('transform'),
            cm.duration(500),
            cm.when({ group: 'hover' }).scale(105),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('t'),
            cm.gradientFrom('black', 60),
            cm.gradientVia('black', 10),
            cm.gradientTo('transparent'),
          )}
          aria-hidden="true"
        />
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('left', 3),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
            cm.bgColor('accent'),
            cm.textColor('on-secondary'),
            cm.backdropBlur('md'),
          )}
        >
          {pill}
        </span>
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.position('absolute'),
            cm.offset('bottom', 3),
            cm.offset('right', 3),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
            cm.bgColor('foreground', 60),
            cm.textColor('white'),
          )}
        >
          {t('lists.count', { n: list.itemCount }, { defaultValue: '{{n}} spots' })}
        </span>
      </div>
      <div className={cm.sp('p', 5)}>
        <h3
          className={cm.cn(cm.textSize('xl'), cm.lineHeight('tight'))}
          style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
        >
          {list.name}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.lineClamp(2),
            cm.lineHeight('relaxed'),
          )}
        >
          {list.description ||
            t(
              'lists.descriptionEmpty',
              {},
              { defaultValue: 'A curated stack — open to add a note.' },
            )}
        </p>
      </div>
    </Link>
  )
}

export function Lists() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [yourLists, setYourLists] = useState<ListWithCount[]>([])
  const [trendingLists, setTrendingLists] = useState<ListWithCount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [showCreate, setShowCreate] = useState(false)
  const [createName, setCreateName] = useState('')
  const [createDescription, setCreateDescription] = useState('')
  const [createVisibility, setCreateVisibility] = useState<'private' | 'public'>('private')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  async function loadAll() {
    setLoading(true)
    setError(null)
    try {
      const [mineRes, publicRes] = await Promise.all([
        http.get('/api/lists?scope=mine&limit=50').catch(() => null),
        http.get('/api/lists?scope=public&limit=50').catch(() => null),
      ])
      const mine = unwrapList<ApiList>(mineRes)
      const pub = unwrapList<ApiList>(publicRes)
      // Hydrate item counts so cards can show "12 spots".
      const hydrate = (list: ApiList): Promise<ListWithCount> =>
        http
          .get(`/api/lists/${list.id}/items`)
          .then((r) => ({ ...list, itemCount: unwrapList(r).length }))
          .catch(() => ({ ...list, itemCount: 0 }))
      const [hydratedMine, hydratedPublic] = await Promise.all([
        Promise.all(mine.map(hydrate)),
        Promise.all(pub.filter((l) => !mine.some((m) => m.id === l.id)).map(hydrate)),
      ])
      setYourLists(hydratedMine)
      setTrendingLists(hydratedPublic)
    } catch (_error) {
      // Error is surfaced to the user via setError; individual http failures already caught above
      setError(t('lists.loadError', {}, { defaultValue: 'Failed to load lists.' }))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get('/api/lists?scope=mine&limit=50').catch(() => null),
      http.get('/api/lists?scope=public&limit=50').catch(() => null),
    ])
      .then(async ([mineRes, publicRes]) => {
        if (cancelled) return
        const mine = unwrapList<ApiList>(mineRes)
        const pub = unwrapList<ApiList>(publicRes)
        const hydrate = (list: ApiList): Promise<ListWithCount> =>
          http
            .get(`/api/lists/${list.id}/items`)
            .then((r) => ({ ...list, itemCount: unwrapList(r).length }))
            .catch(() => ({ ...list, itemCount: 0 }))
        const [hydratedMine, hydratedPublic] = await Promise.all([
          Promise.all(mine.map(hydrate)),
          Promise.all(pub.filter((l) => !mine.some((m) => m.id === l.id)).map(hydrate)),
        ])
        if (cancelled) return
        setYourLists(hydratedMine)
        setTrendingLists(hydratedPublic)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('lists.loadError', {}, { defaultValue: 'Failed to load lists.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!createName.trim() || creating) return
    setCreating(true)
    setCreateError(null)
    try {
      const res = await http.post('/api/lists', {
        name: createName.trim(),
        description: createDescription.trim(),
        visibility: createVisibility,
      })
      const created = unwrapSingle<ApiList>(res)
      if (created) {
        setYourLists((prev) => [{ ...created, itemCount: 0 }, ...prev])
        void track({
          name: 'list.created',
          properties: { list_id: created.id, visibility: created.visibility },
        })
      } else {
        // fall back: refetch
        await loadAll()
      }
      setShowCreate(false)
      setCreateName('')
      setCreateDescription('')
      setCreateVisibility('private')
    } catch (err) {
      console.error('[Lists] create failed', err)
      setCreateError(t('lists.create.error', {}, { defaultValue: 'Could not create list.' }))
    } finally {
      setCreating(false)
    }
  }

  return (
    <main className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 10), cm.mxAuto)}>
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
          cm.sp('mb', 8),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.3 }),
              cm.textColor('primary'),
            )}
          >
            {t('lists.eyebrow', {}, { defaultValue: 'Curated stacks' })}
          </p>
          <h1
            className={cm.cn(cm.textSize('5xl'), cm.sp('mt', 2), cm.lineHeight('tight'))}
            style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
          >
            {t('lists.heading', {}, { defaultValue: 'Lists' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.sp('mt', 2),
              cm.maxW('xl'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'lists.subheading',
              {},
              {
                defaultValue:
                  'Curated by neighbors, editors, and the foodies whose palate you trust — start one of your own or follow a lead.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          data-testid="lists-new"
          onClick={() => setShowCreate(true)}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-container'),
            cm.transition('colors'),
            cm.shadow('md'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add
          </span>
          {t('lists.newList', {}, { defaultValue: 'New list' })}
        </button>
      </header>

      <aside
        data-testid="list-ideas"
        aria-labelledby="list-ideas-title"
        className={cm.cn(
          cm.sp('mb', 8),
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <h2
          id="list-ideas-title"
          className={cm.cn(
            cm.textSize('lg'),
            cm.lineHeight('tight'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
          )}
          style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textColor('accent'))} aria-hidden="true">
            lightbulb
          </span>
          {t('lists.ideas.heading', {}, { defaultValue: 'List ideas' })}
        </h2>
        <ul className={cm.cn(cm.sp('mt', 4), cm.flex({ direction: 'col', gap: 'sm' }))}>
          {LIST_IDEAS.map((idea) => (
            <li key={idea.key}>
              <button
                type="button"
                data-mol-id="lists-idea-start"
                onClick={() => {
                  setCreateName(idea.label)
                  setShowCreate(true)
                }}
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.underlineOffset(2),
                  cm.textAlign('left'),
                  cm.transition('colors'),
                )}
              >
                {t(idea.key, {}, { defaultValue: idea.label })}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {showCreate ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('lists.create.heading', {}, { defaultValue: 'Create list' })}
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.bgColor('foreground', 40),
            cm.backdropBlur('sm'),
            cm.sp('p', 4),
          )}
        >
          <form
            onSubmit={handleCreate}
            className={cm.cn(
              cm.sp('p', 6),
              cm.maxW('md'),
              cm.w('full'),
              cm.bgColor('surface'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('2xl'),
            )}
          >
            <h2
              className={cm.cn(cm.textSize('2xl'), cm.lineHeight('tight'))}
              style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
            >
              {t('lists.create.heading', {}, { defaultValue: 'Create list' })}
            </h2>
            <div className={cm.cn(cm.sp('mt', 5), cm.flex({ direction: 'col', gap: 'md' }))}>
              <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.name', {}, { defaultValue: 'Name' })}
                </span>
                <input
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  data-testid="list-create-name"
                  required
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.outline('none'),
                    cm.transition('colors'),
                  )}
                />
              </label>
              <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.description', {}, { defaultValue: 'Description' })}
                </span>
                <textarea
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  data-testid="list-create-description"
                  rows={3}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.outline('none'),
                    cm.transition('colors'),
                    cm.lineHeight('relaxed'),
                  )}
                  style={{ fontFamily: '"Lora", Georgia, serif' }}
                />
              </label>
              <fieldset>
                <legend
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.display('block'),
                  )}
                >
                  {t('lists.create.visibilityLabel', {}, { defaultValue: 'Visibility' })}
                </legend>
                <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.sp('mt', 2))}>
                  {(['private', 'public'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setCreateVisibility(v)}
                      data-testid={`list-create-visibility-${v}`}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.cornerRadius('full'),
                        cm.transition('colors'),
                        createVisibility === v
                          ? cm.cn(
                              cm.bgColor('primary'),
                              cm.textColor('on-primary'),
                              cm.shadow('sm'),
                            )
                          : cm.cn(
                              cm.bgColor('surface-container-low'),
                              cm.textColor('on-surface'),
                              cm.when({ on: 'hover' }).bgColor('surface-container'),
                            ),
                      )}
                    >
                      {t(
                        `lists.create.visibility.${v}`,
                        {},
                        { defaultValue: v === 'private' ? 'Private' : 'Public' },
                      )}
                    </button>
                  ))}
                </div>
              </fieldset>
              {createError ? (
                <p className={cm.cn(cm.textColor('error'), cm.textSize('sm'))}>{createError}</p>
              ) : null}
            </div>
            <footer className={cm.cn(cm.flex({ justify: 'end', gap: 'sm' }), cm.sp('mt', 6))}>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false)
                  setCreateError(null)
                }}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('colors'),
                )}
              >
                {t('lists.create.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
              <button
                type="submit"
                disabled={!createName.trim() || creating}
                data-testid="list-create-submit"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-container'),
                  cm.transition('colors'),
                  cm.shadow('sm'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {creating
                  ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                  : t('lists.create.submit', {}, { defaultValue: 'Create list' })}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {loading ? (
        <p className={cm.cn(cm.sp('p', 6), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('lists.loading', {}, { defaultValue: 'Loading lists…' })}
        </p>
      ) : error ? (
        <p className={cm.cn(cm.sp('p', 6), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : (
        <>
          <section className={cm.sp('mb', 12)}>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('lists.yours.heading', {}, { defaultValue: 'Your lists' })}
            </h2>
            {yourLists.length === 0 ? (
              <p
                data-testid="lists-yours-empty"
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.textCenter,
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderStyle('dashed'),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'lists.yours.empty',
                  {},
                  { defaultValue: 'You haven’t started a list yet — try “New list”.' },
                )}
              </p>
            ) : (
              <div
                data-testid="lists-yours"
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                  cm.gap(6),
                )}
              >
                {yourLists.map((l) => (
                  <ListCard key={l.id} list={l} isYours />
                ))}
              </div>
            )}
          </section>

          <section>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('lists.trending.heading', {}, { defaultValue: 'Trending in the community' })}
            </h2>
            {trendingLists.length === 0 ? (
              <p
                data-testid="lists-public-empty"
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.textCenter,
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderStyle('dashed'),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('lists.trending.empty', {}, { defaultValue: 'No public lists yet.' })}
              </p>
            ) : (
              <div
                data-testid="lists-public"
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                  cm.when({ from: 'lg' }).gridColumns(3),
                  cm.gap(6),
                )}
              >
                {trendingLists.map((l) => (
                  <ListCard key={l.id} list={l} isYours={false} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}
