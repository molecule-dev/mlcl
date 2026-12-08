/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BookCover } from '../components/BookCover.js'
import { ChallengeHeroCard, type ChallengeSnapshot } from '../components/ChallengeHeroCard.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Book {
  id: string
  title: string
  author: string
  cover_style: string
  page_count: number
  my: {
    shelf: string
    current_page: number
    percent: number
    finished_at: string | null
  } | null
}

const SEASON_CARDS = [
  {
    key: 'winter',
    months: 'Jan — Mar',
    title: 'Cold Hearth & Victorian Prose',
    body: 'Dense syntax and moral tapestries — the long classics kept for the deep cold.',
    meta: 'Lamplight prose • Long evenings',
  },
  {
    key: 'spring',
    months: 'Apr — Jun',
    title: 'Natural Philosophy & Botany',
    body: 'Soil ecology, lichen, and indigenous herbal wisdom as the ground thaws.',
    meta: 'Field guides • Slow nonfiction',
  },
  {
    key: 'summer',
    months: 'Jul — Aug',
    title: 'European Translations & Novellas',
    body: 'Laconic masters and slim meditative reflections on trains and coastal quiet.',
    meta: 'Slim volumes • Travel light',
  },
  {
    key: 'autumn',
    months: 'Sep — Nov',
    title: 'Memory, Solitude & Rain',
    body: 'Interior weather, remembered places, and books that ask for patience.',
    meta: 'Current season • Desk reading',
  },
] as const

function seasonOfMonth(date: Date): 'winter' | 'spring' | 'summer' | 'autumn' {
  const m = date.getMonth() + 1
  if (m >= 3 && m <= 5) return 'spring'
  if (m >= 6 && m <= 8) return 'summer'
  if (m >= 9 && m <= 11) return 'autumn'
  return 'winter'
}

const GOLDEN_QUOTES = [
  {
    key: 'eliot',
    source: 'George Eliot, Middlemarch (p. 284)',
    quote:
      'It is a narrow mind which cannot look at a subject from various points of view with equal interest and curiosity.',
    note: 'Read this by candlelight during the January freeze. A talisman for resisting hasty judgments.',
  },
  {
    key: 'ishiguro',
    source: 'Kazuo Ishiguro, Klara and the Sun (p. 89)',
    quote:
      'In the morning light, her face was like a drawing in graphite on gray paper, subtle and exact, withholding nothing yet asking to be contemplated rather than solved.',
    note: 'The artificial perspective making human grief more gentle and luminous.',
  },
] as const

export function Challenge() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [challenge, setChallenge] = useState<ChallengeSnapshot | null>(null)
  const [finished, setFinished] = useState<Book[]>([])
  const [inProgress, setInProgress] = useState<Book[]>([])
  const [volumeFilter, setVolumeFilter] = useState<'all' | 'finished' | 'reading'>('all')
  const [goal, setGoal, fillGoal] = useForm({
    defaultValues: { goal: '24' },
    resetOptions: { keepDirtyValues: true },
  }).asState('goal')
  const [saving, setSaving] = useState(false)
  const [goalSaved, setGoalSaved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const year = new Date().getFullYear()
  const currentSeason = seasonOfMonth(new Date())
  const SEASON_ORDER = ['winter', 'spring', 'summer', 'autumn'] as const
  const seasonIndex = SEASON_ORDER.indexOf(currentSeason)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([http.get(`/challenge?year=${year}`), http.get('/books?limit=200')])
      .then(([challengeRes, booksRes]) => {
        if (cancelled) return
        const snap = unwrapSingle<ChallengeSnapshot>(challengeRes)
        setChallenge(snap)
        if (snap && snap.goal_books > 0) fillGoal(String(snap.goal_books))
        const books = unwrapList<Book>(booksRes)
        const byFinish = books
          .filter((b) => b.my?.finished_at)
          .sort(
            (a, b) =>
              new Date(b.my?.finished_at ?? 0).getTime() -
              new Date(a.my?.finished_at ?? 0).getTime(),
          )
        setFinished(byFinish)
        setInProgress(books.filter((b) => b.my?.shelf === 'reading'))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('challenge.loadError', {}, { defaultValue: 'Failed to load challenge.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t, year, fillGoal])

  const saveGoal = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(goal)
    if (Number.isNaN(n) || n < 1 || saving) return
    setSaving(true)
    setError(null)
    setGoalSaved(false)
    try {
      const res = await http.put('/challenge', { year, goal_books: n })
      setChallenge(unwrapSingle<ChallengeSnapshot>(res))
      track({
        name: (challenge?.goal_books ?? 0) > 0 ? 'challenge.goal_updated' : 'challenge.joined',
        properties: { year, goal_books: n },
      })
      setGoalSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading)
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </p>
    )

  const hasGoal = (challenge?.goal_books ?? 0) > 0
  const remaining = Math.max(0, (challenge?.goal_books ?? 0) - (challenge?.books_read ?? 0))

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('challenge.eyebrow', {}, { defaultValue: 'Read more, on purpose' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 2),
          )}
        >
          {t(
            'challenge.heading',
            { year },
            { defaultValue: '{{year}} Reading Challenge · Cadence & Companionship' },
          )}
        </h1>
        <p className={cm.cn(cm.textSize('lg'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
          {t(
            'challenge.subheading',
            {},
            { defaultValue: 'Set a goal. Watch the ring close, book by book.' },
          )}
        </p>
      </header>

      <ChallengeHeroCard
        challenge={challenge}
        motivationalMessage={
          hasGoal
            ? t(
                'challenge.heroMessage',
                { remaining },
                { defaultValue: '{{remaining}} books to go. One shelf at a time.' },
              )
            : t(
                'challenge.noGoalMessage',
                {},
                { defaultValue: 'Set a goal below and the ring starts closing.' },
              )
        }
      />

      <section className={cm.cn(cm.card(), cm.sp('p', 6))} data-mol-id="challenge-goal-section">
        <h2 className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.sp('mb', 3))}>
          {t('challenge.goalHeading', {}, { defaultValue: 'Set your goal' })}
        </h2>
        <form
          className={cm.cn(cm.flex({ align: 'end', gap: 'md' }), cm.flexWrap('wrap'))}
          onSubmit={saveGoal}
        >
          <label>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.display('block'),
                cm.sp('mb', 1),
              )}
            >
              {t('challenge.goalLabel', { year }, { defaultValue: 'Books in {{year}}' })}
            </span>
            <input
              type="number"
              min={1}
              max={365}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              data-mol-id="challenge-goal-input"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.w(28),
                cm.borderWidth(2),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('lg'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            data-mol-id="challenge-goal-save"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.cornerRadius('full'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {t('challenge.saveGoal', {}, { defaultValue: 'Save goal' })}
          </button>
          {goalSaved ? (
            <span
              className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
              data-mol-id="challenge-goal-saved"
              role="status"
            >
              {t('challenge.goalSaved', {}, { defaultValue: 'Goal saved' })}
            </span>
          ) : null}
        </form>

        {challenge ? (
          <dl className={cm.cn(cm.grid({ cols: 3, gap: 'md' }), cm.sp('mt', 6))}>
            <div className={cm.cn(cm.card(), cm.sp('p', 4))}>
              <dt
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('challenge.stat.read', {}, { defaultValue: 'Finished' })}
              </dt>
              <dd className={cm.cn(cm.textSize('3xl'), cm.fontWeight('extrabold'))}>
                {challenge.books_read}
              </dd>
            </div>
            <div className={cm.cn(cm.card(), cm.sp('p', 4))}>
              <dt
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('challenge.stat.pace', {}, { defaultValue: 'Pace to goal' })}
              </dt>
              <dd className={cm.cn(cm.textSize('3xl'), cm.fontWeight('extrabold'))}>
                {t(
                  'challenge.stat.paceValue',
                  { rate: challenge.pace_needed_per_week },
                  { defaultValue: '{{rate}}/wk' },
                )}
              </dd>
            </div>
            <div className={cm.cn(cm.card(), cm.sp('p', 4))}>
              <dt
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('challenge.stat.status', {}, { defaultValue: 'Status' })}
              </dt>
              <dd
                className={cm.cn(cm.textSize('2xl'), cm.fontWeight('extrabold'))}
                style={{
                  color: challenge.on_pace ? 'var(--color-success)' : 'var(--color-error)',
                }}
              >
                {challenge.on_pace
                  ? t('challenge.onPace', {}, { defaultValue: 'On pace' })
                  : t(
                      'challenge.behind',
                      { count: challenge.books_behind },
                      { defaultValue: '{{count}} behind' },
                    )}
              </dd>
            </div>
          </dl>
        ) : null}
        {challenge && !challenge.on_pace && challenge.goal_books > 0 ? (
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 3), cm.textColor('on-surface-variant'))}
          >
            {t(
              'challenge.catchUpHint',
              { rate: challenge.pace_needed_per_week },
              { defaultValue: 'Finish {{rate}} books a week from here to land the goal.' },
            )}
          </p>
        ) : null}
      </section>

      {/* Cadence by season — the year's thematic arc */}
      <section>
        <div className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' })}>
          <div>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.when({ from: 'md' }).textSize('2xl'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('primary'),
              )}
              style={{ fontFamily: 'var(--font-headline)' }}
            >
              {t('challenge.seasonsHeading', {}, { defaultValue: 'Cadence by Season' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 1),
              )}
            >
              {t(
                'challenge.seasonsSub',
                {},
                {
                  defaultValue:
                    "The chronological arc of this year's reading themes and interior weather.",
                },
              )}
            </p>
          </div>
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('semibold'),
              cm.textColor('secondary'),
              cm.bgColor('surface-container'),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
            )}
          >
            {t(
              'challenge.seasonsCycle',
              { n: seasonIndex + 1, total: 4 },
              { defaultValue: 'Cycle {{n}} of {{total}} active' },
            )}
          </span>
        </div>
        <div className={cm.cn(cm.grid({ cols: 4, gap: 'md' }), cm.sp('mt', 4))}>
          {SEASON_CARDS.map((card) => {
            const isCurrent = card.key === currentSeason
            return (
              <div
                key={card.key}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.cornerRadius('xl'),
                  cm.transition('all'),
                  cm.position('relative'),
                  isCurrent
                    ? cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.borderWidth(2),
                        cm.borderColor('primary-container'),
                        cm.shadow('sm'),
                      )
                    : cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                      ),
                )}
              >
                {isCurrent ? (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 0),
                      cm.offset('right', 0),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('semibold'),
                      cm.sp('px', 2.5),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('default', 'bottom-left'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t('challenge.seasonCurrent', {}, { defaultValue: 'Current season' })}
                  </span>
                ) : null}
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    isCurrent
                      ? cm.cn(cm.textColor('secondary'), cm.fontWeight('medium'))
                      : cm.textColor('outline'),
                  )}
                >
                  {t(`challenge.seasonMonths.${card.key}`, {}, { defaultValue: card.months })}
                </p>
                <h3
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                    cm.sp('mt', 1),
                    cm.sp('mb', 1),
                  )}
                >
                  {t(`challenge.seasonTitle.${card.key}`, {}, { defaultValue: card.title })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 4),
                  )}
                >
                  {t(`challenge.seasonBody.${card.key}`, {}, { defaultValue: card.body })}
                </p>
                <div
                  className={cm.cn(
                    cm.sp('pt', 3),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('semibold'),
                    cm.textColor('secondary'),
                  )}
                >
                  <span>
                    {t(`challenge.seasonMeta.${card.key}`, {}, { defaultValue: card.meta })}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Volumes in the cadence — every companion title this year */}
      <section>
        <div className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' })}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.when({ from: 'md' }).textSize('2xl'),
              cm.fontWeight('medium'),
              cm.letterSpacing('tight'),
              cm.textColor('primary'),
            )}
            style={{ fontFamily: 'var(--font-headline)' }}
          >
            {t(
              'challenge.volumesHeading',
              { year },
              { defaultValue: 'Volumes in the {{year}} Cadence' },
            )}
          </h2>
          <div
            className={cm.flex({ align: 'center', gap: 1.5, wrap: 'wrap' })}
            role="group"
            aria-label={t('challenge.volumesFilterLabel', {}, { defaultValue: 'Filter volumes' })}
          >
            {(
              [
                ['all', 'challenge.volumesFilter.all', 'All volumes'],
                ['finished', 'challenge.volumesFilter.finished', 'Finished'],
                ['reading', 'challenge.volumesFilter.reading', 'Currently open'],
              ] as const
            ).map(([value, key, def]) => (
              <button
                key={value}
                type="button"
                onClick={() => setVolumeFilter(value)}
                aria-pressed={volumeFilter === value}
                data-mol-id={`challenge-volume-filter-${value}`}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.transition('colors'),
                  volumeFilter === value
                    ? cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container'))
                    : cm.cn(
                        cm.bgColor('surface-container'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                      ),
                )}
              >
                {t(
                  key,
                  {
                    count:
                      value === 'finished'
                        ? finished.length
                        : value === 'reading'
                          ? inProgress.length
                          : finished.length + inProgress.length,
                  },
                  { defaultValue: def },
                )}
              </button>
            ))}
          </div>
        </div>

        {volumeFilter !== 'reading' ? (
          <div className={cm.sp('mt', 4)}>
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 3),
              )}
            >
              {t('challenge.finishedHeading', {}, { defaultValue: 'Books finished this year' })}
            </h3>
            {finished.length === 0 ? (
              <p
                className={cm.cn(
                  cm.card(),
                  cm.sp('p', 8),
                  cm.textCenter,
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'challenge.finishedEmpty',
                  {},
                  { defaultValue: 'No finished books yet — the first one is the sweetest.' },
                )}
              </p>
            ) : (
              <ul className={cm.grid({ cols: 3, gap: 'md' })}>
                {finished.map((b) => (
                  <li key={b.id}>
                    <Link
                      to={`/books/${b.id}`}
                      className={cm.cn(
                        cm.flex({ align: 'start', gap: 'sm' }),
                        cm.card(),
                        cm.sp('p', 4),
                        cm.display('block'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      )}
                    >
                      <BookCover
                        title={b.title}
                        author={b.author}
                        coverStyle={b.cover_style}
                        size="sm"
                      />
                      <span className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'between', gap: 1.5 }),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.sp('px', 2),
                              cm.sp('py', 1),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.cornerRadius('full'),
                              cm.bgColor('success-container'),
                              cm.textColor('on-success-container'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('wider'),
                            )}
                          >
                            {t('challenge.volumeFinished', {}, { defaultValue: 'Finished' })}
                          </span>
                          <span className={cm.cn(cm.textSize('xs'), cm.textColor('outline'))}>
                            {b.my?.finished_at
                              ? new Date(b.my.finished_at).toLocaleDateString()
                              : ''}
                          </span>
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.textTruncate,
                            cm.display('block'),
                            cm.sp('mt', 2),
                          )}
                        >
                          {b.title}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.textTruncate,
                            cm.display('block'),
                          )}
                        >
                          {b.author}
                        </span>
                        <span
                          className={cm.cn(
                            cm.h(1.5),
                            cm.cornerRadius('full'),
                            cm.bgColor('surface-container'),
                            cm.overflow('hidden'),
                            cm.display('block'),
                            cm.sp('mt', 2),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.h('full'),
                              cm.cornerRadius('full'),
                              cm.display('block'),
                              cm.bgColor('primary-container'),
                            )}
                            style={{ width: '100%' }}
                          />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {volumeFilter !== 'finished' ? (
          <div className={cm.sp('mt', 6)}>
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 3),
              )}
            >
              {t('challenge.readingGroupHeading', {}, { defaultValue: 'Active on the desk' })}
            </h3>
            {inProgress.length === 0 ? (
              <p
                className={cm.cn(
                  cm.card(),
                  cm.sp('p', 6),
                  cm.textCenter,
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'challenge.readingEmpty',
                  {},
                  { defaultValue: 'Nothing on the desk right now — shelve a book as reading.' },
                )}
              </p>
            ) : (
              <ul className={cm.grid({ cols: 3, gap: 'md' })}>
                {inProgress.map((b) => {
                  const pct = Math.round(b.my?.percent ?? 0)
                  return (
                    <li key={b.id}>
                      <Link
                        to={`/books/${b.id}`}
                        className={cm.cn(
                          cm.flex({ align: 'start', gap: 'sm' }),
                          cm.card(),
                          cm.sp('p', 4),
                          cm.display('block'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        )}
                      >
                        <BookCover
                          title={b.title}
                          author={b.author}
                          coverStyle={b.cover_style}
                          size="sm"
                        />
                        <span className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                          <span
                            className={cm.cn(
                              cm.flex({ align: 'center', justify: 'between', gap: 1.5 }),
                            )}
                          >
                            <span
                              className={cm.cn(
                                cm.sp('px', 2),
                                cm.sp('py', 1),
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.cornerRadius('full'),
                                cm.bgColor('secondary-container'),
                                cm.textColor('on-secondary-container'),
                                cm.textTransform('uppercase'),
                                cm.letterSpacing('wider'),
                              )}
                            >
                              {t('challenge.volumeReading', {}, { defaultValue: 'Active on desk' })}
                            </span>
                            <span className={cm.cn(cm.textSize('xs'), cm.textColor('outline'))}>
                              {t(
                                'challenge.volumePageOf',
                                { page: b.my?.current_page ?? 0, total: b.page_count },
                                { defaultValue: 'p. {{page}} of {{total}}' },
                              )}
                            </span>
                          </span>
                          <span
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('bold'),
                              cm.textTruncate,
                              cm.display('block'),
                              cm.sp('mt', 2),
                            )}
                          >
                            {b.title}
                          </span>
                          <span
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant'),
                              cm.textTruncate,
                              cm.display('block'),
                            )}
                          >
                            {b.author}
                          </span>
                          <span
                            className={cm.cn(
                              cm.h(1.5),
                              cm.cornerRadius('full'),
                              cm.bgColor('surface-container'),
                              cm.overflow('hidden'),
                              cm.display('block'),
                              cm.sp('mt', 2),
                            )}
                          >
                            <span
                              className={cm.cn(
                                cm.h('full'),
                                cm.cornerRadius('full'),
                                cm.display('block'),
                                cm.bgColor('primary'),
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ) : null}
      </section>

      {/* Golden sentences & transcriptions */}
      <section className={cm.cn(cm.card(), cm.sp('p', 6))}>
        <div className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' })}>
          <h3
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
            )}
          >
            {t(
              'challenge.goldenHeading',
              {},
              { defaultValue: 'Golden Sentences & Transcriptions' },
            )}
          </h3>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('secondary'))}>
            {t('challenge.goldenScope', { year }, { defaultValue: 'Transcribed in {{year}}' })}
          </span>
        </div>
        <ul className={cm.cn(cm.spaceBetween(4, 'vertical'), cm.sp('mt', 4))}>
          {GOLDEN_QUOTES.map((q) => (
            <li
              key={q.key}
              className={cm.cn(
                cm.sp('p', 4),
                cm.bgColor('surface-container-low', 40),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 60),
              )}
            >
              <blockquote
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('primary'),
                  cm.italic,
                  cm.lineHeight('relaxed'),
                )}
                style={{ fontFamily: 'var(--font-headline)' }}
              >
                “{t(`challenge.goldenQuote.${q.key}`, {}, { defaultValue: q.quote })}”
              </blockquote>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
                  cm.textSize('xs'),
                  cm.textColor('secondary'),
                  cm.sp('mt', 2),
                )}
              >
                <span>{t(`challenge.goldenSource.${q.key}`, {}, { defaultValue: q.source })}</span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.italic,
                  cm.borderWidth(2, 'left'),
                  cm.sp('pl', 3),
                  cm.sp('mt', 2),
                )}
                style={{ borderColor: 'var(--color-primary-container)' }}
              >
                {t(`challenge.goldenNote.${q.key}`, {}, { defaultValue: q.note })}
              </p>
            </li>
          ))}
        </ul>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.sp('mt', 3),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'challenge.goldenFootnote',
            {},
            {
              defaultValue:
                'Transcribe your own from any book desk — every quote keeps its page number.',
            },
          )}
        </p>
      </section>

      {error ? <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p> : null}
    </div>
  )
}
