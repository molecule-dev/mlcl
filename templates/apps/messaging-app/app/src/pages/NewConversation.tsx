import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AVATAR_BG } from '../lib/avatarColors.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Contact {
  id: string
  contact_user_id: string
  name: string
  initials: string
  avatar_index: number
  presence: 'online' | 'away' | 'offline'
}

export function NewConversation() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Contact | null>(null)
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/contacts')
      .then((res) => {
        if (!cancelled) setContacts(unwrapList<Contact>(res))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q ? contacts.filter((c) => c.name.toLowerCase().includes(q)) : contacts
  }, [contacts, search])

  const handleStart = async () => {
    if (!selected || starting) return
    setStarting(true)
    setError(null)
    try {
      const res = await http.post('/api/conversations', {
        type: 'direct',
        participant_ids: [selected.contact_user_id],
      })
      const created = unwrapSingle<{ id: string }>(res)
      if (created?.id) {
        track({
          name: 'conversation.created',
          properties: { conversation_id: created.id, type: 'direct' },
        })
        navigate(`/conversations/${created.id}`)
      } else throw new Error('no id returned')
    } catch (error) {
      logError('newConversation.start', error)
      setError(
        t(
          'newConversation.startError',
          {},
          { defaultValue: 'Could not start the conversation. Try again.' },
        ),
      )
    } finally {
      setStarting(false)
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
      <Link
        to="/inbox"
        className={cm.cn(
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('on-surface'),
        )}
      >
        ← {t('newConversation.backLink', {}, { defaultValue: 'Back to inbox' })}
      </Link>

      <header>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
          {t('newConversation.heading', {}, { defaultValue: 'New conversation' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'newConversation.subheading',
            {},
            { defaultValue: 'Pick a contact to start a private, encrypted conversation.' },
          )}
        </p>
      </header>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t(
          'newConversation.searchPlaceholder',
          {},
          { defaultValue: 'Search contacts…' },
        )}
        className={cm.cn(
          cm.sp('px', 3),
          cm.sp('py', 2),
          cm.w('full'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.cornerRadius('md'),
        )}
      />

      {error && <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p>}

      {loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : (
        <ul className={cm.spaceBetween(1, 'vertical')}>
          {visible.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setSelected(c)}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.sp('px', 3),
                  cm.sp('py', 3),
                  cm.display('block'),
                  cm.w('full'),
                  cm.cornerRadius('default'),
                  cm.textAlign('left'),
                  selected?.id === c.id
                    ? cm.bgColor('primary-container')
                    : cm.when({ on: 'hover' }).bgColor('surface-container'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(11),
                    cm.w(11),
                    cm.cornerRadius('full'),
                    cm.textColor('white'),
                    cm.fontWeight('semibold'),
                  )}
                  style={{ backgroundColor: AVATAR_BG[c.avatar_index % AVATAR_BG.length] }}
                >
                  {c.initials}
                </div>
                <span className={cm.cn(cm.flex1, cm.textSize('sm'), cm.fontWeight('medium'))}>
                  {c.name}
                </span>
                {selected?.id === c.id && (
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <div className={cm.flex({ align: 'center', justify: 'end' })}>
          <button
            type="button"
            onClick={handleStart}
            disabled={starting}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.cornerRadius('md'),
              starting && cm.opacity(50),
            )}
          >
            {starting
              ? t('common.startingEllipsis', {}, { defaultValue: 'Starting…' })
              : t('newConversation.startLabel', {}, { defaultValue: 'Start conversation →' })}
          </button>
        </div>
      )}
    </div>
  )
}
