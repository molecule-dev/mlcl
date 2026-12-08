import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Message {
  id: string
  sender_name: string
  body: string
  sent_at: string
  delivered: boolean
  read: boolean
  self: boolean
  reactions: { emoji: string; count: number }[]
}

interface MessageThreadProps {
  messages: Message[]
  /** Header label for the thread; e.g. contact name or sample-card label. */
  headerLabel?: string
  /** Show E2EE banner over the thread. */
  showEncryptionBanner?: boolean
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/**
 * Editorial message thread preview — sender-grouped bubbles with rounded
 * asymmetric corners (sent: 18-18-4-18, received: 18-18-18-4), reaction pills,
 * read-receipt double-checks, encryption banner. Used as the right-pane
 * preview on Inbox and as the auth'd-style sample on Landing.
 */
export function MessageThread({
  messages,
  headerLabel,
  showEncryptionBanner = true,
}: MessageThreadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (messages.length === 0) {
    return (
      <div
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-low'),
          cm.sp('p', 12),
          cm.textAlign('center'),
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('5xl'),
            cm.textColor('on-surface-variant', 40),
          )}
          aria-hidden="true"
        >
          forum
        </span>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 3))}>
          {t('messageThread.empty', {}, { defaultValue: 'Pick a conversation to start reading.' })}
        </p>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.overflow('hidden'),
      )}
    >
      {headerLabel && (
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <p
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {headerLabel}
          </p>
          {showEncryptionBanner && (
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 2.5),
                cm.sp('py', 0.5),
                cm.cornerRadius('full'),
                cm.bgColor('emerald-500', 10),
                cm.textColor('success'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))} aria-hidden="true">
                lock
              </span>
              {t('common.endToEndEncrypted', {}, { defaultValue: 'End-to-end encrypted' })}
            </span>
          )}
        </div>
      )}

      <div
        className={cm.cn(cm.sp('px', 5), cm.sp('py', 5), cm.spaceBetween(3, 'vertical'))}
        style={{ background: 'var(--color-bg-sidebar)' }}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={cm.cn(
              cm.display('flex'),
              m.self ? cm.justifyContent('end') : cm.justifyContent('start'),
            )}
          >
            <div className={cm.maxW({ percent: 78 })}>
              {!m.self && (
                <p
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                    cm.sp('px', 1),
                    cm.sp('mb', 0.5),
                  )}
                >
                  {m.sender_name}
                </p>
              )}
              <div
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.lineHeight('relaxed'),
                  cm.shadow('sm'),
                  m.self
                    ? cm.cn(
                        cm.bgColor('primary'),
                        cm.textColor('white'),
                        cm.cornerRadius({ px: 18 }),
                        cm.cornerRadius({ px: 4 }, 'bottom-right'),
                      )
                    : cm.cn(
                        cm.bgColor('surface'),
                        cm.textColor('on-surface'),
                        cm.cornerRadius({ px: 18 }),
                        cm.cornerRadius({ px: 4 }, 'bottom-left'),
                      ),
                )}
              >
                {m.body}
              </div>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(1.5),
                  cm.sp('mt', 1),
                  cm.sp('px', 1),
                  m.self ? cm.justifyContent('end') : cm.justifyContent('start'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  {fmtTime(m.sent_at)}
                </span>
                {m.self && (
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 14 }),
                      m.read ? cm.textColor('primary') : cm.textColor('foreground-tertiary'),
                    )}
                    aria-label={
                      m.read
                        ? t('messageThread.readAria', {}, { defaultValue: 'Read' })
                        : t('messageThread.deliveredAria', {}, { defaultValue: 'Delivered' })
                    }
                  >
                    {m.read ? 'done_all' : m.delivered ? 'done_all' : 'done'}
                  </span>
                )}
                {m.reactions.length > 0 && (
                  <span
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(0.5),
                      cm.sp('px', 1.5),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.textSize({ px: 11 }),
                    )}
                  >
                    {m.reactions.map((r) => (
                      <span
                        key={r.emoji}
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(0.5),
                        )}
                      >
                        <span aria-hidden="true">{r.emoji}</span>
                        <span
                          className={cm.cn(
                            cm.fontWeight('medium'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {r.count}
                        </span>
                      </span>
                    ))}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
