import { useEffect, useRef, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export default function ListingEditorHeader() {
  const { t } = useTranslation()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [messagesOpen, setMessagesOpen] = useState(false)
  const notificationsRef = useRef<HTMLDivElement>(null)
  const messagesRef = useRef<HTMLDivElement>(null)
  const cm = getClassMap()

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
      if (messagesRef.current && !messagesRef.current.contains(event.target as Node)) {
        setMessagesOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <header
      className={cm.cn(
        cm.h(16),
        cm.sp('px', 12),
        cm.flex({ align: 'center', justify: 'between' }),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.zIndex(10),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('medium'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('listingEditorHeader.listings', {}, { defaultValue: 'Listings' })}
        </span>
        <span
          className={cm.cn(cm.textSize('sm'), cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
        >
          chevron_right
        </span>
        <span
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.textColor('on-surface'),
          )}
        >
          {t('listingEditorHeader.newListing', {}, { defaultValue: 'New Listing' })}
        </span>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.textColor('on-surface-variant'),
          )}
        >
          <div ref={notificationsRef} className={cm.cn(cm.position('relative'))}>
            <button
              type="button"
              className={cm.cn(
                cm.cursorPointer,
                cm.iconGlyphFont,
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              data-icon="notifications"
              onClick={() => setNotificationsOpen((v) => !v)}
              aria-label={t(
                'listingEditorHeader.notificationsLabel',
                {},
                { defaultValue: 'Notifications' },
              )}
              aria-expanded={notificationsOpen}
            >
              notifications
            </button>
            {notificationsOpen && (
              <div
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.sp('p', 4),
                  cm.position('absolute'),
                  cm.offset('right', 0),
                  cm.offset('top', 'full'),
                  cm.w(64),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('lg'),
                  cm.shadow('lg'),
                  cm.zIndex(50),
                )}
              >
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'listingEditorHeader.noNotifications',
                    {},
                    { defaultValue: 'No new notifications' },
                  )}
                </p>
              </div>
            )}
          </div>
          <div ref={messagesRef} className={cm.cn(cm.position('relative'))}>
            <button
              type="button"
              className={cm.cn(
                cm.cursorPointer,
                cm.iconGlyphFont,
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              data-icon="mail"
              onClick={() => setMessagesOpen((v) => !v)}
              aria-label={t('listingEditorHeader.messagesLabel', {}, { defaultValue: 'Messages' })}
              aria-expanded={messagesOpen}
            >
              mail
            </button>
            {messagesOpen && (
              <div
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.sp('p', 4),
                  cm.position('absolute'),
                  cm.offset('right', 0),
                  cm.offset('top', 'full'),
                  cm.w(64),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('lg'),
                  cm.shadow('lg'),
                  cm.zIndex(50),
                )}
              >
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('listingEditorHeader.noMessages', {}, { defaultValue: 'No new messages' })}
                </p>
              </div>
            )}
          </div>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.sp('pl', 6),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          <div className={cm.cn(cm.textRight)}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('listingEditorHeader.userName', {}, { defaultValue: 'Alex Sterling' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('tighter'),
              )}
            >
              {t('listingEditorHeader.partnerTier', {}, { defaultValue: 'Elite Partner' })}
            </p>
          </div>
          <img
            alt={t('listingEditorHeader.profileAlt', {}, { defaultValue: 'Agent Profile' })}
            className={cm.cn(cm.w(8), cm.h(8), cm.roundedFull, cm.objectFit('cover'))}
            data-alt="Close-up portrait of a professional male real estate agent in a tailored charcoal suit, clean minimalist studio background"
            src="https://picsum.photos/seed/ListingEditorHeader-1/1200/800"
          />
        </div>
      </div>
    </header>
  )
}
export { ListingEditorHeader }
