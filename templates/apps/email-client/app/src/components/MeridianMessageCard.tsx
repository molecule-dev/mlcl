import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface MessageAttachment {
  name: string
  sizeLabel: string
  /** Optional download URL. When unset, the chip is purely decorative. */
  url?: string
  /** Material Symbols glyph (e.g. picture_as_pdf, description, table). */
  icon?: string
  /** Tailwind tone for the icon chip. */
  tone?: 'pdf' | 'doc' | 'sheet' | 'image' | 'generic'
}

export interface MessageCardData {
  sender: string
  senderEmail: string
  initials?: string
  recipients?: string
  timestamp: string
  body: string[]
  attachments?: MessageAttachment[]
}

interface MeridianMessageCardProps {
  message: MessageCardData
  /** Optional eyebrow line (e.g. "Yesterday · 4:23 PM (18 hours ago)"). */
  contextLine?: string
}

const ATTACHMENT_TONES: Record<NonNullable<MessageAttachment['tone']>, string> = {
  get pdf() {
    return getClassMap().cn(getClassMap().bgColor('error-light'), getClassMap().textColor('error'))
  },
  get doc() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary-dark'),
    )
  },
  get sheet() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get image() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 10),
      getClassMap().textColor('secondary'),
    )
  },
  get generic() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

/**
 * Reading-pane message card — sender header band with avatar chip + email
 * + timestamp, body paragraphs, and an attachment strip with branded icon
 * chips.
 *
 * Translated from personal-finance's AccountRecentTransactions card +
 * blog's ArticleListItem reading layout.
 */
export function MeridianMessageCard({ message, contextLine }: MeridianMessageCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const initials = message.initials || message.sender.slice(0, 2).toUpperCase()

  return (
    <article
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 50),
        cm.shadow('sm'),
        cm.overflow('hidden'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-lowest'),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <span
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('white'),
            )}
            aria-hidden="true"
          >
            {initials}
          </span>
          <div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
            >
              {message.sender}{' '}
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('normal'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                &lt;{message.senderEmail}&gt;
              </span>
            </p>
            {message.recipients && (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'meridian.message.toLine',
                  { recipients: message.recipients },
                  { defaultValue: 'to {{recipients}}' },
                )}
              </p>
            )}
          </div>
        </div>
        <div className={cm.cn(cm.flex({ direction: 'col', align: 'end', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.tabularNumbers,
            )}
          >
            {message.timestamp}
          </span>
          {contextLine && (
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {contextLine}
            </span>
          )}
        </div>
      </header>

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.sp('px', 8),
          cm.sp('py', 6),
          cm.textSize('sm'),
          cm.textColor('on-surface'),
          cm.lineHeight('relaxed'),
        )}
      >
        {message.body.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>

      {message.attachments && message.attachments.length > 0 && (
        <footer
          className={cm.cn(
            cm.flex({ wrap: 'wrap', gap: 'sm' }),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          {message.attachments.map((a) => (
            <span
              key={a.name}
              data-mol-id={`attachment-${a.name}`}
              role="note"
              aria-label={t(
                'meridian.message.attachmentLabel',
                { name: a.name, size: a.sizeLabel },
                { defaultValue: 'Attachment {{name}} ({{size}})' },
              )}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.minW({ px: 200 }),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.textAlign('left'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.cornerRadius('lg'),
                  cm.flexShrink(0),
                  ATTACHMENT_TONES[a.tone ?? 'generic'],
                )}
                aria-hidden="true"
              >
                <span
                  className="material-symbols-outlined"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {a.icon || 'description'}
                </span>
              </span>
              <span className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0), cm.gap(0))}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textTruncate,
                    cm.textColor('on-surface'),
                  )}
                >
                  {a.name}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  {a.sizeLabel}
                </span>
              </span>
            </span>
          ))}
        </footer>
      )}
    </article>
  )
}
