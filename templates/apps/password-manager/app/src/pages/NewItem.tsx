import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PasswordStrengthMeter } from '../components/PasswordStrengthMeter.js'
import type { VaultCategoryId } from '../components/VaultItemRow.js'

const CATEGORY_TILES: {
  id: VaultCategoryId
  icon: string
  labelKey: string
  defaultLabel: string
  apiType: string
}[] = [
  {
    id: 'login',
    icon: 'lock',
    labelKey: 'newItem.cat.login',
    defaultLabel: 'Login',
    apiType: 'login',
  },
  {
    id: 'card',
    icon: 'credit_card',
    labelKey: 'newItem.cat.card',
    defaultLabel: 'Credit Card',
    apiType: 'card',
  },
  {
    id: 'identity',
    icon: 'badge',
    labelKey: 'newItem.cat.identity',
    defaultLabel: 'Identity',
    apiType: 'identity',
  },
  {
    id: 'note',
    icon: 'description',
    labelKey: 'newItem.cat.note',
    defaultLabel: 'Secure Note',
    apiType: 'note',
  },
  {
    id: 'api',
    icon: 'vpn_key',
    labelKey: 'newItem.cat.api',
    defaultLabel: 'API Key',
    apiType: 'api_key',
  },
  {
    id: 'wifi',
    icon: 'wifi',
    labelKey: 'newItem.cat.wifi',
    defaultLabel: 'Wi-Fi',
    apiType: 'wifi',
  },
]

export function NewItem() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const http = useHttpClient()
  // The Generator's "Use in new login" button hands its output over via
  // router state so it pre-fills the password field here.
  const generatedPassword =
    (location.state as { generatedPassword?: string } | null)?.generatedPassword ?? ''
  const [category, setCategory] = useState<VaultCategoryId>('login')
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState(generatedPassword)
  const [uri, setUri] = useState('')
  const [notes, setNotes] = useState('')
  const [folder, setFolder] = useState('personal')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const segments: 1 | 2 | 3 | 4 | null = !password
    ? null
    : password.length >= 16
      ? 4
      : password.length >= 12
        ? 3
        : password.length >= 8
          ? 2
          : 1

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError(t('auth.signup.nameRequired', {}, { defaultValue: 'Name is required.' }))
      return
    }
    setSaving(true)
    setError(null)
    try {
      const apiType = CATEGORY_TILES.find((c) => c.id === category)?.apiType ?? 'login'
      const payload: Record<string, unknown> = {
        name: name.trim(),
        type: apiType,
        username: username.trim() || null,
        url: uri.trim() || null,
        password: password || null,
        notes: notes.trim() || null,
        folder,
      }
      const res = await http.post<unknown>('/api/items', payload)
      const data = (
        res && typeof res === 'object' && 'data' in res
          ? (res as { data: { id: string } }).data
          : res
      ) as { id?: string }
      if (data?.id) {
        // Domain analytics — ids/metadata only, never the secret itself.
        void track({ name: 'credential.added', properties: { item_id: data.id, type: apiType } })
        navigate(`/vault/${data.id}`, { replace: true })
      } else {
        navigate('/vault', { replace: true })
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save item'
      setError(message)
      setSaving(false)
    }
  }

  const inputClass = cm.cn(
    cm.w('full'),
    cm.sp('px', 4),
    cm.sp('py', 2),
    cm.textSize('sm'),
    cm.cornerRadius('lg'),
    cm.borderWidth(),
    cm.borderColor('primary-light', undefined, 40),
    cm.bgColor('surface'),
    cm.textColor('on-surface'),
    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
    cm.when({ on: 'focus' }).outline('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 30),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.transition('all'),
  )

  return (
    <form
      onSubmit={handleSubmit}
      className={cm.cn(
        cm.sp('p', 4),
        cm.when({ from: 'md' }).sp('p', 8),
        cm.flex({ direction: 'col', gap: 'xl' }),
        cm.maxW('4xl'),
        cm.sp('mx', 'auto'),
      )}
    >
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/vault"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('newItem.breadcrumb.vault', {}, { defaultValue: 'Vault' })}
        </Link>
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
          chevron_right
        </span>
        <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('medium'))}>
          {t('newItem.breadcrumb.new', {}, { defaultValue: 'New item' })}
        </span>
      </nav>

      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary-dark'),
          )}
        >
          {t('newItem.eyebrow', {}, { defaultValue: 'Vault · New entry' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('newItem.heading', {}, { defaultValue: 'Add a new vault entry' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}>
          {t(
            'newItem.subhead',
            {},
            {
              defaultValue:
                'Choose a type, fill in what you have, and we will encrypt the rest locally before it leaves your device.',
            },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('primary-light', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
          )}
        >
          {t('form.type', {}, { defaultValue: 'Type' })}
        </h2>
        <div
          className={cm.cn(
            cm.grid({ gap: 'sm' }),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(3),
          )}
        >
          {CATEGORY_TILES.map((tile) => {
            const active = category === tile.id
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => setCategory(tile.id)}
                data-testid={`new-item-cat-${tile.id}`}
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'start', gap: 'sm' }),
                  cm.sp('p', 4),
                  cm.cursorPointer,
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  active
                    ? cm.cn(
                        cm.bgColor('primary-light'),
                        cm.borderColor('primary'),
                        cm.textColor('primary'),
                      )
                    : cm.cn(
                        cm.bgColor('surface-container-low', 60),
                        cm.borderColor('primary-light', undefined, 30),
                        cm.textColor('on-surface-variant'),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}
                  aria-hidden="true"
                >
                  {tile.icon}
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                  {t(tile.labelKey, {}, { defaultValue: tile.defaultLabel })}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('primary-light', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.details', {}, { defaultValue: 'Details' })}
        </h2>

        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.name', {}, { defaultValue: 'Name' })}
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('newItem.namePlaceholder', {}, { defaultValue: 'GitHub work account' })}
            className={inputClass}
            data-testid="new-item-name"
            required
          />
        </label>

        <div
          className={cm.cn(
            cm.grid({ gap: 'sm' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
          )}
        >
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.username', {}, { defaultValue: 'Username' })}
            </span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t(
                'auth.passwordPlaceholderEmail',
                {},
                { defaultValue: 'you@example.com' },
              )}
              className={inputClass}
              data-testid="new-item-username"
            />
          </label>
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.login.password', {}, { defaultValue: 'Password' })}
            </span>
            <div className={cm.position('relative')}>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className={cm.cn(inputClass, cm.fontFamily('mono'), cm.sp('pr', 10))}
                data-testid="new-item-password"
              />
              <Link
                to="/generator"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', 2),
                  cm.offset('top', '1/2'),
                  cm.translateY('-1/2'),
                  cm.sp('p', 1),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-light'),
                  cm.cornerRadius('md'),
                )}
                aria-label={t('newItem.openGenerator', {}, { defaultValue: 'Open generator' })}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  auto_awesome
                </span>
              </Link>
            </div>
            {segments && <PasswordStrengthMeter segments={segments} width="full" />}
          </label>
        </div>

        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('newItem.uri', {}, { defaultValue: 'Site / URI' })}
          </span>
          <input
            type="url"
            value={uri}
            onChange={(e) => setUri(e.target.value)}
            placeholder="https://github.com/login"
            className={inputClass}
            data-testid="new-item-url"
          />
        </label>

        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.notes', {}, { defaultValue: 'Notes' })}
          </span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t(
              'newItem.notesPlaceholder',
              {},
              { defaultValue: 'Any relevant detail (encrypted on save).' },
            )}
            className={cm.cn(inputClass, cm.minH({ px: 80 }), cm.resize('y'))}
            data-testid="new-item-notes"
            rows={3}
          />
        </label>

        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('newItem.folder', {}, { defaultValue: 'Folder' })}
          </span>
          <select value={folder} onChange={(e) => setFolder(e.target.value)} className={inputClass}>
            <option value="personal">
              {t('newItem.folder.personal', {}, { defaultValue: 'Personal' })}
            </option>
            <option value="work">{t('newItem.folder.work', {}, { defaultValue: 'Work' })}</option>
            <option value="family">
              {t('newItem.folder.family', {}, { defaultValue: 'Family' })}
            </option>
          </select>
        </label>

        {error && (
          <p
            className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}
            data-testid="new-item-error"
          >
            {error}
          </p>
        )}
      </section>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <p
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.textColor('success'))}
            aria-hidden="true"
          >
            lock
          </span>
          {t(
            'newItem.encryptedHint',
            {},
            { defaultValue: 'Encrypted with your master key before it ever leaves this device.' },
          )}
        </p>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <button
            type="button"
            onClick={() => navigate('/vault')}
            className={cm.cn(
              cm.sp('px', 4),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.sp('py', 2),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('primary-light', undefined, 40),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
          </button>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            data-testid="new-item-save"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 5),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.sp('py', 2),
              cm.bgColor('primary'),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              {saving ? 'progress_activity' : 'save'}
            </span>
            {saving
              ? t('newItem.saving', {}, { defaultValue: 'Sealing…' })
              : t('newItem.save', {}, { defaultValue: 'Seal & save' })}
          </button>
        </div>
      </footer>
    </form>
  )
}

export default NewItem
