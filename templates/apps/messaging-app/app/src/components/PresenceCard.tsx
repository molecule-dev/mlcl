import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AVATAR_BG } from '../lib/avatarColors.js'

interface Contact {
  id: string
  name: string
  initials: string
  avatar_index: number
  presence: 'online' | 'away' | 'offline'
  status: string | null
  safety_number_verified: boolean
}

interface PresenceCardProps {
  contacts: Contact[]
  /** Number to display next to the heading; defaults to contact count. */
  totalContacts?: number
}

const PRESENCE_LABEL: Record<Contact['presence'], string> = {
  online: 'Online',
  away: 'Away',
  offline: 'Offline',
}

const PRESENCE_DOT: Record<Contact['presence'], string> = {
  get online() {
    return getClassMap().bgColor('emerald-500')
  },
  get away() {
    return getClassMap().bgColor('amber-500')
  },
  get offline() {
    return getClassMap().bgColor('slate-400')
  },
}

const PRESENCE_PILL: Record<Contact['presence'], string> = {
  // Text uses the themed *-text tokens (color-mix with the running theme's
  // foreground), NOT the raw brand green/amber: those only reach 4.5:1 on the
  // DARK surface — on the light card the raw green measured ~2:1 (axe
  // serious). The *-text pair passes both themes on the 10% tint.
  get online() {
    return getClassMap().cn(
      getClassMap().bgColor('emerald-500', 10),
      getClassMap().textColor('success-text'),
    )
  },
  get away() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 10),
      getClassMap().textColor('warning-text'),
    )
  },
  get offline() {
    return getClassMap().cn(
      getClassMap().bgColor('slate-400', 10),
      getClassMap().textColor('foreground-secondary'),
    )
  },
}

/**
 * Companion sidebar card to ConversationList — surfaces friends' presence and
 * verification status. Translated from CRM's RecentActivities + team-chat's
 * SideNavBar avatar+presence pattern.
 */
export function PresenceCard({ contacts, totalContacts }: PresenceCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const top = contacts.slice(0, 5)
  const totalCount = totalContacts ?? contacts.length

  return (
    <div
      className={cm.cn(
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.sp('p', 5),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
        <h3
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('presenceCard.title', {}, { defaultValue: 'Contacts' })}
        </h3>
        <Link
          to="/contacts"
          className={cm.cn(
            cm.display('inline-block'),
            cm.sp('px', 1),
            cm.sp('py', 2.5),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('presenceCard.viewAll', { count: totalCount }, { defaultValue: 'All {{count}} →' })}
        </Link>
      </div>

      {top.length === 0 ? (
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.sp('mt', 4))}>
          {t('presenceCard.empty', {}, { defaultValue: 'Add contacts to see who’s around.' })}
        </p>
      ) : (
        <ul className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(2, 'vertical'))}>
          {top.map((c) => (
            <li key={c.id}>
              <Link
                to={`/contacts/${c.id}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.cornerRadius('lg'),
                  cm.sp('px', 2),
                  cm.sp('py', 1.5),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <div className={cm.cn(cm.position('relative'), cm.flexShrink(0))}>
                  <div
                    className={cm.cn(
                      cm.w(9),
                      cm.h(9),
                      cm.cornerRadius('full'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('white'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                    )}
                    style={{ backgroundColor: AVATAR_BG[c.avatar_index % AVATAR_BG.length] }}
                    aria-hidden="true"
                  >
                    {c.initials || c.name.charAt(0).toUpperCase()}
                  </div>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('bottom', -0.5),
                      cm.offset('right', -0.5),
                      cm.w(2.5),
                      cm.h(2.5),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface-container-lowest'),
                      PRESENCE_DOT[c.presence],
                    )}
                    aria-hidden="true"
                  />
                </div>
                <div className={cm.cn(cm.flex1, cm.minW(0))}>
                  <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1))}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textTruncate,
                        cm.textColor('on-surface'),
                      )}
                    >
                      {c.name}
                    </p>
                    {c.safety_number_verified && (
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('success'),
                          cm.textSize({ px: 12 }),
                        )}
                        aria-label={t(
                          'presenceCard.verifiedAria',
                          {},
                          { defaultValue: 'Verified' },
                        )}
                      >
                        verified
                      </span>
                    )}
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    {c.status ?? PRESENCE_LABEL[c.presence]}
                  </p>
                </div>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 9 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.flexShrink(0),
                    PRESENCE_PILL[c.presence],
                  )}
                >
                  {PRESENCE_LABEL[c.presence]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
