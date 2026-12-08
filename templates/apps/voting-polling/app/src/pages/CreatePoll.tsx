import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type QuestionType, QuestionTypeBadge } from '../components/QuestionTypeBadge.js'
import { unwrap } from '../lib/api.js'

const QUESTION_TYPES: { type: QuestionType; defaultLabel: string; defaultBlurb: string }[] = [
  {
    type: 'single-choice',
    defaultLabel: 'Single choice',
    defaultBlurb: 'One winner, ranked by tally.',
  },
  {
    type: 'multiple-choice',
    defaultLabel: 'Multiple choice',
    defaultBlurb: 'Pick all that apply, votes cap configurable.',
  },
  {
    type: 'ranked',
    defaultLabel: 'Ranked',
    defaultBlurb: 'Order preferences — instant runoff scoring.',
  },
  {
    type: 'open-text',
    defaultLabel: 'Open text',
    defaultBlurb: 'Free response with sentiment + word cloud.',
  },
]

interface CreatedPoll {
  id: string
  title: string
  status: string
}

export function CreatePoll() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [title, setTitle] = useState('')
  const [type, setType] = useState<QuestionType>('single-choice')
  const [options, setOptions] = useState<string[]>(['', ''])
  const [allowAnonymous, setAllowAnonymous] = useState(false)
  const [quorumPct, setQuorumPct] = useState(60)
  const [maxVotes, setMaxVotes] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function updateOption(index: number, value: string) {
    setOptions(options.map((o, i) => (i === index ? value : o)))
  }

  function addOption() {
    setOptions([...options, ''])
  }

  function removeOption(index: number) {
    if (options.length <= 2) return
    setOptions(options.filter((_, i) => i !== index))
  }

  async function persist(intent: 'draft' | 'publish'): Promise<CreatedPoll | null> {
    setSubmitting(true)
    setError(null)
    try {
      const trimmedTitle = title.trim()
      if (!trimmedTitle) {
        setError(
          t(
            'createPoll.error.titleRequired',
            {},
            { defaultValue: 'Please enter a question title.' },
          ),
        )
        return null
      }
      const cleanOpts = options.map((o) => o.trim()).filter(Boolean)
      if (type !== 'open-text' && cleanOpts.length < 2) {
        setError(
          t(
            'createPoll.error.optionsRequired',
            {},
            { defaultValue: 'At least two non-empty options are required.' },
          ),
        )
        return null
      }
      const payload: Record<string, unknown> = {
        title: trimmedTitle,
        type,
        allow_anonymous: allowAnonymous,
        max_votes_per_user: type === 'multiple-choice' ? Math.max(maxVotes, 1) : 1,
      }
      if (quorumPct > 0) payload.quorum_threshold = quorumPct
      if (type !== 'open-text') payload.options = cleanOpts
      const created = await http.post<{ data?: CreatedPoll } | CreatedPoll>('/api/polls', payload)
      const poll = unwrap<CreatedPoll>(created.data)
      if (!poll?.id) {
        setError(
          t('createPoll.error.createFailed', {}, { defaultValue: 'Could not save the poll.' }),
        )
        return null
      }
      if (intent === 'publish') {
        await http.post<unknown>(`/api/polls/${poll.id}/publish`, {})
        track({ name: 'poll.published', properties: { pollId: poll.id, via: 'create' } })
      }
      track({ name: 'poll.created', properties: { pollId: poll.id, type } })
      return poll
    } catch (err) {
      setError(
        (err as { response?: { data?: { error?: string } } }).response?.data?.error ??
          (err as Error).message ??
          t(
            'createPoll.error.unknown',
            {},
            { defaultValue: 'Something went wrong saving the poll.' },
          ),
      )
      return null
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    const poll = await persist('publish')
    if (poll) navigate(`/polls/${poll.id}/live`, { replace: true })
  }

  async function handleSaveDraft() {
    if (submitting) return
    const poll = await persist('draft')
    if (poll) navigate(`/polls/${poll.id}`, { replace: true })
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <div className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('createPoll.eyebrow', {}, { defaultValue: 'New ballot' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('createPoll.heading', {}, { defaultValue: 'Open the floor' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'createPoll.subheading',
              {},
              {
                defaultValue:
                  'Configure the question, eligibility, and quorum threshold — publish when ready.',
              },
            )}
          </p>
        </div>
        <Link
          to="/dashboard"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            close
          </span>
          {t('common.cancel', {}, { defaultValue: 'Cancel' })}
        </Link>
      </div>

      {error ? (
        <div
          role="alert"
          aria-live="assertive"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
            cm.bgColor('error', 5),
            cm.textColor('error'),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
          )}
          data-test="createpoll-error"
        >
          {error}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className={cm.cn(
          cm.sp('p', 8),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.stack(8),
        )}
      >
        <section className={cm.stack(3)}>
          <label
            htmlFor="poll-title"
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('createPoll.titleLabel', {}, { defaultValue: 'Question' })}
          </label>
          <input
            id="poll-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t(
              'createPoll.titlePlaceholder',
              {},
              { defaultValue: 'e.g. Adopt the revised 2026 charter?' },
            )}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 4),
              cm.textSize('lg'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.bgColor('surface-container-lowest'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.outline('none'),
              cm.transition('all'),
            )}
          />
        </section>

        <section className={cm.stack(3)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('createPoll.typeLabel', {}, { defaultValue: 'Question type' })}
          </p>
          <div className={cm.grid({ cols: 4, gap: 'md' })}>
            {QUESTION_TYPES.map((qt) => {
              const selected = qt.type === type
              return (
                <button
                  key={qt.type}
                  type="button"
                  onClick={() => setType(qt.type)}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.textAlign('left'),
                    cm.borderWidth(),
                    cm.transition('all'),
                    selected
                      ? cm.cn(
                          cm.borderColor('primary'),
                          cm.bgColor('primary', 5),
                          cm.shadow('sm'),
                          cm.shadowColor('primary', 10),
                        )
                      : cm.cn(
                          cm.borderColor('outline-variant', undefined, 30),
                          cm.when({ on: 'hover' }).borderColor('primary', undefined, 50),
                        ),
                  )}
                  aria-pressed={selected}
                  data-test={`createpoll-type-${qt.type}`}
                >
                  <QuestionTypeBadge type={qt.type} />
                  <p
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.textSize('sm'),
                      cm.fontWeight('extrabold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(`createPoll.type.${qt.type}.label`, {}, { defaultValue: qt.defaultLabel })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t(`createPoll.type.${qt.type}.blurb`, {}, { defaultValue: qt.defaultBlurb })}
                  </p>
                </button>
              )
            })}
          </div>
        </section>

        {type !== 'open-text' ? (
          <section className={cm.stack(3)}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('createPoll.optionsLabel', {}, { defaultValue: 'Options' })}
            </p>
            <ul className={cm.stack(3)} data-test="createpoll-options">
              {options.map((opt, i) => (
                <li key={i} className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <span
                    className={cm.cn(
                      cm.display('grid'),
                      cm.h(9),
                      cm.w(9),
                      cm.placeItems('center'),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.tabularNumbers,
                      cm.flexShrink(0),
                    )}
                  >
                    {i + 1}
                  </span>
                  <input
                    type="text"
                    value={opt}
                    aria-label={t(
                      'createPoll.optionAria',
                      { number: i + 1 },
                      { defaultValue: 'Option {{number}}' },
                    )}
                    onChange={(e) => updateOption(i, e.target.value)}
                    placeholder={t(
                      'createPoll.optionPlaceholder',
                      { number: i + 1 },
                      { defaultValue: 'Option {{number}}' },
                    )}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.flexFactor(1),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 30),
                      cm.bgColor('surface-container-lowest'),
                      cm.textColor('on-surface'),
                      cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 20),
                      cm.outline('none'),
                      cm.transition('all'),
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => removeOption(i)}
                    disabled={options.length <= 2}
                    className={cm.cn(
                      cm.display('grid'),
                      cm.h(9),
                      cm.w(9),
                      cm.placeItems('center'),
                      cm.cornerRadius('full'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('error', 10),
                      cm.when({ on: 'hover' }).textColor('error'),
                      cm.when({ on: 'disabled' }).opacity(30),
                      cm.transition('colors'),
                    )}
                    aria-label={t('createPoll.removeOption', {}, { defaultValue: 'Remove option' })}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                      aria-hidden="true"
                    >
                      delete
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={addOption}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.alignSelf('start'),
                cm.cornerRadius('full'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).bgColor('primary', 15),
                cm.transition('colors'),
              )}
              data-test="createpoll-add-option"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                add
              </span>
              {t('createPoll.addOption', {}, { defaultValue: 'Add option' })}
            </button>
          </section>
        ) : null}

        <section className={cm.cn(cm.grid({ cols: 2, gap: 'md' }))}>
          <label
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
            )}
          >
            <input
              type="checkbox"
              checked={allowAnonymous}
              onChange={(e) => setAllowAnonymous(e.target.checked)}
              className={cm.cn(cm.accentColor('primary'), cm.h(4), cm.w(4))}
              data-test="createpoll-anonymous"
            />
            <div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('createPoll.anonymousLabel', {}, { defaultValue: 'Allow anonymous voting' })}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'createPoll.anonymousHint',
                  {},
                  {
                    defaultValue: 'Voter names hidden in audit log; tallies remain authenticated.',
                  },
                )}
              </p>
            </div>
          </label>
          <label
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(2),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('createPoll.quorumLabel', {}, { defaultValue: 'Quorum threshold' })}
            </span>
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <input
                type="range"
                min={0}
                max={100}
                value={quorumPct}
                aria-label={t('createPoll.quorumLabel', {}, { defaultValue: 'Quorum threshold' })}
                onChange={(e) => setQuorumPct(Number(e.target.value))}
                className={cm.cn(cm.flexFactor(1), cm.accentColor('primary'))}
                data-test="createpoll-quorum"
              />
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('base'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.textColor('on-surface'),
                  cm.w(12),
                  cm.textAlign('right'),
                )}
              >
                {quorumPct}%
              </span>
            </div>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'createPoll.quorumHint',
                {},
                {
                  defaultValue:
                    'Result auto-certifies when this share of the eligible roll has voted.',
                },
              )}
            </p>
          </label>
        </section>

        {type === 'multiple-choice' ? (
          <section className={cm.stack(2)}>
            <label
              htmlFor="poll-max-votes"
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('createPoll.maxVotesLabel', {}, { defaultValue: 'Max selections per voter' })}
            </label>
            <input
              id="poll-max-votes"
              type="number"
              min={1}
              max={20}
              value={maxVotes}
              onChange={(e) => setMaxVotes(Number(e.target.value))}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.w(32),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
                cm.transition('all'),
              )}
            />
          </section>
        ) : null}

        <footer
          className={cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' })}
        >
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'createPoll.footnote',
              {},
              {
                defaultValue:
                  'Drafts are saved automatically. Publish to open the ballot to voters.',
              },
            )}
          </p>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={submitting}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.transition('colors'),
              )}
              data-test="createpoll-save-draft"
            >
              {t('common.saveDraft', {}, { defaultValue: 'Save draft' })}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.transition('opacity'),
              )}
              data-test="createpoll-publish"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                publish
              </span>
              {submitting
                ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                : t('createPoll.publish', {}, { defaultValue: 'Publish ballot' })}
            </button>
          </div>
        </footer>
      </form>
    </div>
  )
}
