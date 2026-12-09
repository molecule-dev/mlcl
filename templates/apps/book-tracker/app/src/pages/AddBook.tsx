import { useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BookCover } from '../components/BookCover.js'

const GENRE_OPTIONS = [
  'fiction',
  'nonfiction',
  'sci-fi',
  'fantasy',
  'mystery',
  'history',
  'biography',
  'science',
  'poetry',
  'classics',
  'mythology',
  'nature',
] as const

const SHELF_OPTIONS = [
  { id: 'want_to_read', label: 'Want to read' },
  { id: 'reading', label: 'Reading' },
  { id: 'read', label: 'Read' },
] as const

export function AddBook() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [pageCount, setPageCount] = useState('300')
  const [coverStyle, setCoverStyle] = useState<string>('teal')
  const [genres, setGenres] = useState<string[]>([])
  const [shelf, setShelf] = useState<(typeof SHELF_OPTIONS)[number]['id']>('want_to_read')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const toggleGenre = (g: string) => {
    setGenres((curr) => (curr.includes(g) ? curr.filter((x) => x !== g) : [...curr, g]))
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !author.trim() || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const resp = await http.post('/books', {
        title: title.trim(),
        author: author.trim(),
        page_count: Math.max(1, Number(pageCount) || 300),
        genres,
        cover_style: coverStyle,
        description: description.trim() || undefined,
        shelf,
      })
      const created =
        (resp && (resp as { data?: { id?: string } }).data) ?? (resp as { id?: string })
      const id = (created as { id?: string })?.id
      track({ name: 'book.created', properties: { book_id: id, shelf } })
      navigate(id ? `/books/${id}` : '/books')
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('2xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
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
          {t('addBook.eyebrow', {}, { defaultValue: 'Grow the library' })}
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
          {t('addBook.heading', {}, { defaultValue: 'Add a book' })}
        </h1>
        <p className={cm.cn(cm.textSize('lg'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
          {t(
            'addBook.subheading',
            {},
            { defaultValue: 'Enter it by hand, pick a cover, shelve it. Two minutes.' },
          )}
        </p>
      </header>

      <form
        onSubmit={onSubmit}
        className={cm.cn(
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(4, 'top'),
          cm.borderColor('primary'),
          cm.sp('p', 8),
          cm.spaceBetween(7, 'vertical'),
        )}
      >
        <div>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.display('block'),
            )}
          >
            {t('books.title', {}, { defaultValue: 'Title' })}
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(
                'addBook.titlePlaceholder',
                {},
                { defaultValue: 'e.g. The Left Hand of Darkness' },
              )}
              data-mol-id="add-book-title"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.sp('mt', 2),
                cm.w('full'),
                cm.textSize('lg'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
                cm.bgColor('surface-container'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('transparent'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.transition('colors'),
              )}
            />
          </label>
        </div>

        <div className={cm.grid({ cols: 2, gap: 'md' })}>
          <div>
            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.display('block'),
              )}
            >
              {t('books.author', {}, { defaultValue: 'Author' })}
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder={t(
                  'addBook.authorPlaceholder',
                  {},
                  { defaultValue: 'e.g. Ursula K. Le Guin' },
                )}
                data-mol-id="add-book-author"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.sp('mt', 2),
                  cm.w('full'),
                  cm.textSize('base'),
                  cm.textColor('on-surface'),
                  cm.bgColor('surface-container'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(2),
                  cm.borderColor('transparent'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.transition('colors'),
                )}
              />
            </label>
          </div>
          <div>
            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.display('block'),
              )}
            >
              {t('books.pageCount', {}, { defaultValue: 'Page count' })}
              <input
                type="number"
                min={1}
                max={20000}
                value={pageCount}
                onChange={(e) => setPageCount(e.target.value)}
                data-mol-id="add-book-pages"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.sp('mt', 2),
                  cm.w('full'),
                  cm.textSize('base'),
                  cm.textColor('on-surface'),
                  cm.bgColor('surface-container'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(2),
                  cm.borderColor('transparent'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.transition('colors'),
                )}
              />
            </label>
          </div>
        </div>

        <div>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('addBook.coverLabel', {}, { defaultValue: 'Cover' })}
          </span>
          <div
            role="group"
            aria-label={t('addBook.coverLabel', {}, { defaultValue: 'Cover' })}
            className={cm.cn(cm.sp('mt', 3), cm.flex({ align: 'start', gap: 'lg' }))}
          >
            <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'), cm.flexFactor(1))}>
              {(
                ['teal', 'amber', 'wine', 'indigo', 'forest', 'slate', 'plum', 'clay'] as const
              ).map((style) => {
                const active = coverStyle === style
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setCoverStyle(style)}
                    aria-label={t(
                      'addBook.coverSwatch',
                      { style },
                      { defaultValue: 'Cover style {{style}}' },
                    )}
                    aria-pressed={active}
                    className={cm.cn(
                      cm.w(9),
                      cm.h(12),
                      cm.cornerRadius('md', 'right'),
                      cm.cornerRadius('sm', 'left'),
                      cm.transition('transform'),
                      cm.when({ on: 'hover' }).scale(110),
                    )}
                    style={{
                      background: `var(--color-cover-${style})`,
                      boxShadow: active
                        ? `0 0 0 3px var(--color-surface), 0 0 0 5px var(--color-cover-${style})`
                        : 'none',
                    }}
                  />
                )
              })}
            </div>
            <BookCover
              title={title || t('addBook.previewTitle', {}, { defaultValue: 'Untitled' })}
              author={author || '—'}
              coverStyle={coverStyle}
              size="md"
            />
          </div>
        </div>

        <div>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('addBook.genresLabel', {}, { defaultValue: 'Genres' })}
          </span>
          <div
            role="group"
            aria-label={t('addBook.genresLabel', {}, { defaultValue: 'Genres' })}
            className={cm.cn(cm.sp('mt', 3), cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}
          >
            {GENRE_OPTIONS.map((g) => {
              const active = genres.includes(g)
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => toggleGenre(g)}
                  aria-pressed={active}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.transition('all'),
                    active
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow('md'))
                      : cm.cn(
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.when({ on: 'hover' }).borderColor('primary'),
                          cm.textColor('on-surface'),
                        ),
                  )}
                >
                  {t(`genre.${g}`, {}, { defaultValue: g })}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('addBook.shelfLabel', {}, { defaultValue: 'Shelve as' })}
          </span>
          <div
            role="group"
            aria-label={t('addBook.shelfLabel', {}, { defaultValue: 'Shelve as' })}
            className={cm.cn(cm.sp('mt', 3), cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}
          >
            {SHELF_OPTIONS.map((s) => {
              const active = shelf === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setShelf(s.id)}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.transition('all'),
                    active
                      ? cm.cn(cm.textColor('on-primary'), cm.shadow('md'))
                      : cm.cn(
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.when({ on: 'hover' }).borderColor('primary'),
                          cm.textColor('on-surface'),
                        ),
                  )}
                  style={
                    active
                      ? {
                          background:
                            'linear-gradient(90deg, var(--color-gradient-hero-start), var(--color-gradient-hero-end))',
                        }
                      : undefined
                  }
                >
                  {t(`shelf.${s.id}`, {}, { defaultValue: s.label })}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.display('block'),
            )}
          >
            {t('form.description', {}, { defaultValue: 'Description' })}
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(
                'addBook.descriptionPlaceholder',
                {},
                { defaultValue: 'One line about why it is on your list.' },
              )}
              rows={3}
              data-mol-id="add-book-description"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.sp('mt', 2),
                cm.w('full'),
                cm.textSize('base'),
                cm.textColor('on-surface'),
                cm.bgColor('surface-container'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('transparent'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.transition('colors'),
                cm.resize('none'),
              )}
            />
          </label>
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.sp('pt', 2),
          )}
        >
          <button
            type="button"
            onClick={() => navigate('/books')}
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.borderWidth(2),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).borderColor('primary'),
              cm.textColor('on-surface'),
            )}
          >
            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
          </button>
          <button
            type="submit"
            disabled={submitting || !title.trim() || !author.trim()}
            data-mol-id="add-book-submit"
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.textColor('on-primary'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.transition('shadow'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            style={{
              background:
                'linear-gradient(90deg, var(--color-gradient-hero-start), var(--color-gradient-hero-end))',
            }}
          >
            {submitting
              ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
              : t('addBook.createButton', {}, { defaultValue: 'Add book' })}
            <span className="material-symbols-outlined">arrow_forward</span>
          </button>
        </div>
        {error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.sp('mt', 2))}>{error}</p>
        ) : null}
      </form>
    </div>
  )
}
