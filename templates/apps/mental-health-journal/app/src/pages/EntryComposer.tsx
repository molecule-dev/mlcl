import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { unwrapSingle } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { MoodLevel } from '../components/MoodHeroCard.js'

const MOOD_OPTIONS: { key: MoodLevel; icon: string; label: string; color: string }[] = [
  { key: 'radiant', icon: 'mood', label: 'Radiant', color: 'var(--color-mood-radiant-dot)' },
  { key: 'good', icon: 'sentiment_satisfied', label: 'Good', color: 'var(--color-mood-good-dot)' },
  {
    key: 'neutral',
    icon: 'sentiment_neutral',
    label: 'Neutral',
    color: 'var(--color-mood-neutral-dot)',
  },
  { key: 'low', icon: 'sentiment_dissatisfied', label: 'Low', color: 'var(--color-mood-low-dot)' },
  {
    key: 'struggling',
    icon: 'sentiment_very_dissatisfied',
    label: 'Struggling',
    color: 'var(--color-mood-struggling-dot)',
  },
]

// `slug` matches the seeded prompt library (api/migrations/0011_seed_prompts.sql)
// so saved entries link to their prompt row via the API's slug → id lookup.
const DEFAULT_PROMPTS = [
  {
    key: 'gratitude',
    slug: 'gratitude-small-thing',
    defaultText: 'What is one small thing you are grateful for today?',
  },
  { key: 'feeling', slug: 'feeling-honest', defaultText: 'How are you feeling — really?' },
  {
    key: 'kindness',
    slug: 'kindness-witness',
    defaultText: 'Where did you witness kindness today (yours or someone else’s)?',
  },
  {
    key: 'learn',
    slug: 'learn-self',
    defaultText: 'What is something you learned about yourself recently?',
  },
  {
    key: 'release',
    slug: 'release-sleep',
    defaultText: 'What can you let go of, gently, before sleep?',
  },
] as const

export function EntryComposer() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  // Arriving from the prompt library ("Write about this") carries the chosen
  // prompt along: ?prompt=<slug>&text=<prompt text>.
  const [searchParams] = useSearchParams()
  const queryPromptSlug = searchParams.get('prompt')
  const queryPromptText = searchParams.get('text')

  const [mood, setMood] = useState<MoodLevel>('good')
  const [activePrompt, setActivePrompt] = useState<string>(
    queryPromptSlug ?? DEFAULT_PROMPTS[0].slug,
  )
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagDraft, setTagDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const wordCount = body.trim().length === 0 ? 0 : body.trim().split(/\s+/).length

  const addTag = () => {
    const v = tagDraft.trim().toLowerCase()
    if (!v || tags.includes(v)) {
      setTagDraft('')
      return
    }
    setTags([...tags, v])
    setTagDraft('')
  }
  const removeTag = (tag: string) => setTags(tags.filter((t) => t !== tag))

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await http.post('/api/journal/entries', {
        mood,
        title,
        body,
        tags,
        prompt: activePrompt,
      })
      // Domain event at the commit point — fire-and-forget (no-op without a
      // provider bonded; never blocks navigation on tracking).
      const created = unwrapSingle<{ id?: string }>(res)
      void track({
        name: 'entry.created',
        properties: { entry_id: created?.id, mood, word_count: wordCount, prompt: activePrompt },
      })
      navigate('/journal', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('entryComposer.saveError', {}, { defaultValue: 'Could not save your entry.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  const promptText =
    activePrompt === queryPromptSlug && queryPromptText
      ? queryPromptText
      : (DEFAULT_PROMPTS.find((p) => p.slug === activePrompt)?.defaultText ??
        DEFAULT_PROMPTS[0].defaultText)

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.maxW('4xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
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
            {t('entryComposer.heading', {}, { defaultValue: 'Today’s reflection' })}
          </h1>
        </div>
        <Link
          to="/journal"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textPrimary,
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_back</span>
          {t('entryComposer.cancel', {}, { defaultValue: 'Back to journal' })}
        </Link>
      </header>

      <form onSubmit={handleSave} className={cm.cn(cm.spaceBetween(6, 'vertical'))}>
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h3
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('entryComposer.moodLabel', {}, { defaultValue: 'How are you feeling?' })}
          </h3>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.flexWrap('wrap'),
              cm.justifyContent('start'),
              cm.gap(2),
            )}
          >
            {MOOD_OPTIONS.map((opt) => {
              const selected = mood === opt.key
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setMood(opt.key)}
                  aria-pressed={selected}
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
                    cm.sp('py', 3),
                    cm.sp('px', 4),
                    cm.cornerRadius('2xl'),
                    cm.transition('all'),
                    selected
                      ? cm.cn(cm.shadow('md'), cm.scale(105), cm.textColor('white'))
                      : cm.cn(
                          cm.bgColor('surface-container'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        ),
                  )}
                  style={selected ? { backgroundColor: opt.color } : undefined}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                    aria-hidden="true"
                    style={selected ? { color: 'white' } : { color: opt.color }}
                  >
                    {opt.icon}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      selected ? cm.textColor('white') : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`entryComposer.mood.${opt.key}`, {}, { defaultValue: opt.label })}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <div className={cm.flex({ align: 'center', justify: 'between' })}>
            <h3
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('entryComposer.promptLabel', {}, { defaultValue: 'A gentle prompt' })}
            </h3>
            <Link
              to="/prompts"
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.textPrimary)}
            >
              {t('entryComposer.promptsLibrary', {}, { defaultValue: 'See all prompts →' })}
            </Link>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
            {DEFAULT_PROMPTS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setActivePrompt(p.slug)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  activePrompt === p.slug
                    ? cm.cn(cm.textColor('white'), cm.shadow('sm'))
                    : cm.cn(
                        cm.bgColor('surface-container'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                      ),
                )}
                style={
                  activePrompt === p.slug
                    ? {
                        background:
                          'linear-gradient(90deg, var(--mol-color-primary), var(--mol-color-secondary))',
                      }
                    : undefined
                }
              >
                {t(`entryComposer.prompt.${p.key}.label`, {}, { defaultValue: p.key })}
              </button>
            ))}
          </div>
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.accentCard({ tone: 'primary' }),
              cm.cornerRadius('2xl'),
            )}
            style={{
              background:
                'linear-gradient(135deg, rgba(99, 102, 241, 0.08), rgba(167, 139, 250, 0.05))',
            }}
          >
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('semibold'),
                cm.italic,
                cm.textColor('on-surface'),
              )}
            >
              “{t(`entryComposer.prompt.${activePrompt}.text`, {}, { defaultValue: promptText })}”
            </p>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t(
              'entryComposer.titlePlaceholder',
              {},
              { defaultValue: 'Give this reflection a name…' },
            )}
            className={cm.cn(
              cm.fontWeight('extrabold'),
              cm.w('full'),
              cm.textSize('2xl'),
              cm.bgColor('transparent'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.borderWidth(0),
              cm.when({ on: 'focus' }).outline('none'),
            )}
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t(
              'entryComposer.bodyPlaceholder',
              {},
              { defaultValue: 'Write whatever feels honest. No one else will read this.' },
            )}
            rows={12}
            className={cm.cn(
              cm.sp('p', 4),
              cm.w('full'),
              cm.textSize('base'),
              cm.bgColor('surface-container'),
              cm.cornerRadius('xl'),
              cm.borderWidth(2),
              cm.borderColor('transparent'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.transition('colors'),
              cm.lineHeight('relaxed'),
            )}
            style={{ fontFamily: '"Lora", Georgia, serif' }}
          />
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('common.countWords', { count: wordCount }, { defaultValue: '{{count}} words' })}
            </span>
            <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                lock
              </span>
              {t('common.endToEndEncrypted', {}, { defaultValue: 'End-to-end encrypted' })}
            </span>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.spaceBetween(3, 'vertical'),
          )}
        >
          <h3
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.tags', {}, { defaultValue: 'Tags' })}
          </h3>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
            {tags.map((tag) => (
              <span
                key={tag}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 11 }),
                  cm.sp('py', 0.5),
                )}
                style={{
                  backgroundColor: 'rgba(167, 139, 250, 0.18)',
                  color: 'var(--mol-color-primary)',
                }}
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  aria-label={t(
                    'entryComposer.removeTag',
                    { tag },
                    { defaultValue: 'Remove {{tag}}' },
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>close</span>
                </button>
              </span>
            ))}
            <input
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addTag()
                }
              }}
              placeholder={t(
                'entryComposer.tagPlaceholder',
                {},
                { defaultValue: 'Add a tag and press enter' },
              )}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.flexFactor(1),
                cm.minW({ px: 180 }),
                cm.bgColor('surface-container'),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.borderWidth(0),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary'),
              )}
            />
          </div>
        </section>

        {error ? (
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {error}
          </div>
        ) : null}

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.flexWrap('wrap'),
          )}
        >
          <Link
            to="/journal"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.borderWidth(2),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).borderColor('primary'),
              cm.textColor('on-surface-variant'),
              cm.transition('colors'),
            )}
          >
            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
          </Link>
          <button
            type="submit"
            disabled={saving || body.trim().length === 0}
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('base'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.when({ on: 'disabled' }).cursor('not-allowed'),
            )}
            style={{
              background:
                'linear-gradient(90deg, var(--mol-color-primary), var(--mol-color-secondary))',
            }}
          >
            <span className="material-symbols-outlined">check_circle</span>
            {saving
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('entryComposer.save', {}, { defaultValue: 'Save reflection' })}
          </button>
        </div>
      </form>
    </div>
  )
}
