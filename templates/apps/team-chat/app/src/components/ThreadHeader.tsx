import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ThreadHeaderProps {
  /** The :channelId route param — drives the back link + the real channel name. */
  channelId?: string
}

function ThreadHeader({ channelId }: ThreadHeaderProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<{ name?: string; email?: string }>()
  const [channelName, setChannelName] = useState<string | null>(null)

  // The header used to hardcode "#engineering" for every thread; resolve the
  // real channel so the title matches the page you navigated from.
  useEffect(() => {
    if (!channelId) return
    let active = true
    http
      .get<{ name?: string }>(`/api/channels/${channelId}`)
      .then((res) => {
        if (active) setChannelName(String(res.data?.name ?? ''))
      })
      .catch(() => {
        if (active) setChannelName('')
      })
    return () => {
      active = false
    }
  }, [http, channelId])

  const userInitial = (user?.name || user?.email || 'U').charAt(0).toUpperCase()

  return (
    <header
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 6),
        cm.h(14),
        cm.w('full'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.flexShrink(0),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.shadow({ x: 0, y: 1, blur: 0, spread: 0, color: { rgb: [0, 0, 0], alpha: 0.05 } }),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.minW(0))}>
        {channelId && (
          <Link
            data-mol-id="thread-back"
            to={`/channels/${channelId}`}
            aria-label={t('thread.backToChannel', {}, { defaultValue: 'Back to channel' })}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(9),
              cm.w(9),
              cm.flexShrink(0),
              cm.cornerRadius('md'),
              cm.borderStyle('none'),
              cm.bgColor('transparent'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}>arrow_back</span>
          </Link>
        )}
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.minW(0))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.textTruncate,
              cm.textColor('on-surface'),
            )}
          >
            {channelName
              ? t(
                  'threadHeader.channelName',
                  { channel: channelName },
                  { defaultValue: '#{{channel}}' },
                )
              : t('threadHeader.contentType', {}, { defaultValue: 'Thread' })}
          </span>
          {channelName && (
            <>
              <span
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.opacity(40),
                )}
              >
                {t('common.separator', {}, { defaultValue: '·' })}
              </span>
              <span
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('threadHeader.contentType', {}, { defaultValue: 'Thread' })}
              </span>
            </>
          )}
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 6 }),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
        )}
        aria-hidden="true"
      >
        {/* Participant cluster — decorative placeholder chips (the API does not
            expose thread participants), rendered locally instead of the remote
            stock photos this used to fetch. */}
        <div className={cm.cn(cm.flex(), cm.spaceBetween(-2, 'horizontal'))}>
          {['A', 'M', 'J'].map((initial) => (
            <div
              key={initial}
              className={cm.cn(
                cm.w(7),
                cm.h(7),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.fontWeight('bold'),
                cm.cornerRadius('md'),
                cm.borderWidth(2),
                cm.borderColor('surface-container-lowest'),
                cm.bgColor('primary-container'),
                cm.textSize({ px: 11 }),
                cm.textColor('on-primary-container'),
              )}
            >
              {initial}
            </div>
          ))}
          <div
            className={cm.cn(
              cm.w(7),
              cm.h(7),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.fontWeight('bold'),
              cm.cornerRadius('md'),
              cm.borderWidth(2),
              cm.borderColor('surface-container-lowest'),
              cm.bgColor('surface-container-high'),
              cm.textSize({ px: 10 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'threadHeader.additionalParticipants',
              { count: 12 },
              { defaultValue: '+{{count}}' },
            )}
          </div>
        </div>
        <div
          className={cm.cn(
            cm.h(8),
            cm.w(64),
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('px', 3),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('lg'),
            'group',
          )}
        >
          <span
            className={cm.cn(cm.textSize('sm'), cm.iconGlyphFont, cm.textColor('outline'))}
            data-icon="search"
          >
            search
          </span>
          <input
            className={cm.cn(
              cm.textSize('xs'),
              cm.w('full'),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(0),
              cm.when({ part: 'placeholder' }).textColor('outline'),
            )}
            placeholder={t(
              'threadHeader.searchPlaceholder',
              {},
              { defaultValue: 'Search thread...' },
            )}
            type="text"
            aria-label={t('threadHeader.searchPlaceholder', {}, { defaultValue: 'Search thread' })}
          />
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
        <Link
          to="/settings"
          data-mol-id="thread-header-settings"
          aria-label={t('nav.settings', {}, { defaultValue: 'Settings' })}
          title={t('nav.settings', {}, { defaultValue: 'Settings' })}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(9),
            cm.w(9),
            cm.cornerRadius('md'),
            cm.textColor('outline'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="settings">
            settings
          </span>
        </Link>
        <Link
          to="/settings"
          data-mol-id="thread-header-user"
          aria-label={t('threadHeader.userAvatarAlt', {}, { defaultValue: 'User profile' })}
          title={user?.name || user?.email || undefined}
          className={cm.cn(
            cm.w(8),
            cm.h(8),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cursorPointer,
            cm.cornerRadius('lg'),
            cm.bgColor('primary'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('on-primary'),
            cm.overflow('hidden'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          {userInitial}
        </Link>
      </div>
    </header>
  )
}

export default ThreadHeader
export { ThreadHeader }
