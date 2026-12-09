import type { FormEvent } from 'react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

interface CreatedSpace {
  id: string
  key: string
}

const ICON_OPTIONS: { key: string; label: string }[] = [
  { key: 'engineering', label: 'Engineering' },
  { key: 'group', label: 'People' },
  { key: 'lightbulb', label: 'Product' },
  { key: 'shield', label: 'Security' },
  { key: 'palette', label: 'Design' },
  { key: 'support_agent', label: 'Support' },
  { key: 'menu_book', label: 'Library' },
  { key: 'campaign', label: 'Marketing' },
]

const COLOR_OPTIONS = [
  '#0f766e',
  '#d97706',
  '#7c3aed',
  '#b91c1c',
  '#16a34a',
  '#0d9488',
  '#2563eb',
  '#db2777',
]

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

export function NewSpace() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [keyTouched, setKeyTouched] = useState(false)
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState<string>(ICON_OPTIONS[0].key)
  const [color, setColor] = useState<string>(COLOR_OPTIONS[0])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function handleNameChange(value: string) {
    setName(value)
    if (!keyTouched) setKey(slugify(value))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim() || !key.trim()) {
      setError(t('newSpace.required', {}, { defaultValue: 'Name and key are required.' }))
      return
    }
    setSaving(true)
    try {
      const res = await http.post('/spaces', {
        key,
        name,
        description,
        icon,
        color,
      })
      const space = unwrapSingle<CreatedSpace>(res)
      const target = space?.key ?? key
      void track({
        name: 'space.created',
        properties: { space_id: space?.id, space_key: target },
      })
      navigate(`/spaces/${target}`)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('newSpace.createFailed', {}, { defaultValue: 'Could not create space' }),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('2xl'),
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('secondary'),
          )}
        >
          {t('newSpace.eyebrow', {}, { defaultValue: 'Open a knowledge space' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('newSpace.heading', {}, { defaultValue: 'New space' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'newSpace.subtitle',
            {},
            {
              defaultValue:
                'Spaces group articles for a team or topic. Pick a name and an icon — you can change them later.',
            },
          )}
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.ring(1),
          cm.ringColor('outline-variant'),
          cm.spaceBetween(5, 'vertical'),
        )}
      >
        <div>
          <label
            htmlFor="space-name"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.display('block'),
            )}
          >
            {t('form.name', {}, { defaultValue: 'Name' })}
          </label>
          <input
            id="space-name"
            type="text"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder={t('newSpace.namePlaceholder', {}, { defaultValue: 'Engineering' })}
            required
            className={cm.cn(
              cm.sp('mt', 2),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary'),
            )}
          />
        </div>

        <div>
          <label
            htmlFor="space-key"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.display('block'),
            )}
          >
            {t('newSpace.keyLabel', {}, { defaultValue: 'URL key' })}
          </label>
          <input
            id="space-key"
            type="text"
            value={key}
            onChange={(e) => {
              setKey(slugify(e.target.value))
              setKeyTouched(true)
            }}
            placeholder={t('newSpace.keyPlaceholder', {}, { defaultValue: 'engineering' })}
            required
            className={cm.cn(
              cm.sp('mt', 2),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.bgColor('surface'),
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary'),
            )}
          />
          <p
            className={cm.cn(cm.sp('mt', 1), cm.textSize('xs'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'newSpace.keyHint',
              { key: key || 'engineering' },
              {
                defaultValue:
                  'Lives at /spaces/{{key}} — lowercase letters, numbers, and dashes only.',
              },
            )}
          </p>
        </div>

        <div>
          <label
            htmlFor="space-description"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.display('block'),
            )}
          >
            {t('form.description', {}, { defaultValue: 'Description' })}
          </label>
          <textarea
            id="space-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t(
              'newSpace.descriptionPlaceholder',
              {},
              { defaultValue: 'Runbooks, on-call playbooks, postmortems\u2026' },
            )}
            rows={3}
            className={cm.cn(
              cm.sp('mt', 2),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary'),
            )}
          />
        </div>

        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('newSpace.iconLabel', {}, { defaultValue: 'Icon' })}
          </p>
          <div className={cm.cn(cm.sp('mt', 2), cm.flex({ wrap: 'wrap', gap: 'sm' }))}>
            {ICON_OPTIONS.map((opt) => {
              const active = icon === opt.key
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setIcon(opt.key)}
                  aria-pressed={active}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.transition('colors'),
                    active
                      ? cm.cn(
                          cm.borderColor('primary'),
                          cm.bgColor('primary'),
                          cm.textColor('white'),
                          cm.shadow('sm'),
                        )
                      : cm.cn(
                          cm.borderColor('outline'),
                          cm.bgColor('surface'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        ),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    aria-hidden="true"
                    style={{ fontSize: '1rem' }}
                  >
                    {opt.key}
                  </span>
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('newSpace.colorLabel', {}, { defaultValue: 'Accent colour' })}
          </p>
          <div className={cm.cn(cm.sp('mt', 2), cm.flex({ wrap: 'wrap', gap: 'sm' }))}>
            {COLOR_OPTIONS.map((c) => {
              const active = color === c
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={t(
                    'newSpace.colorAria',
                    { color: c },
                    { defaultValue: 'Pick colour {{color}}' },
                  )}
                  aria-pressed={active}
                  style={{ backgroundColor: c }}
                  className={cm.cn(
                    cm.h(9),
                    cm.w(9),
                    cm.cornerRadius('full'),
                    cm.ring(2),
                    cm.transition('transform'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    active ? cm.ringColor('on-surface') : cm.ringColor('transparent'),
                  )}
                />
              )
            })}
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('lg'),
              cm.bgColor('error', 10),
              cm.textColor('error'),
            )}
          >
            {error}
          </p>
        ) : null}

        <div className={cm.flex({ align: 'center', justify: 'between', gap: 'md' })}>
          <Link
            to="/spaces"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
          >
            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
          </Link>
          <button
            type="submit"
            disabled={saving}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('extrabold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.transition('transform'),
              cm.when({ on: 'hover' }).translateY(-0.5),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.when({ on: ['disabled', 'hover'] }).translateY(0),
            )}
          >
            {saving
              ? t('newSpace.saving', {}, { defaultValue: 'Creating\u2026' })
              : t('newSpace.submit', {}, { defaultValue: 'Create space' })}
          </button>
        </div>
      </form>
    </div>
  )
}

export default NewSpace
