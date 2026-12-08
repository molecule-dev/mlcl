import React, { useRef } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ReplyInputProps {
  value?: string
  onChange?: (v: string) => void
  onSend?: () => void
  sending?: boolean
  disabled?: boolean
}

export function ReplyInput({ value = '', onChange, onSend, sending, disabled }: ReplyInputProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const insertMarkdown = (before: string, after: string = '') => {
    const el = textareaRef.current
    if (!el || !onChange) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.substring(start, end)
    const newValue = value.substring(0, start) + before + selected + after + value.substring(end)
    onChange(newValue)
    requestAnimationFrame(() => {
      el.focus()
      const cursorPos = selected
        ? start + before.length + selected.length + after.length
        : start + before.length
      el.setSelectionRange(cursorPos, cursorPos)
    })
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onSend?.()
    }
  }
  return (
    <footer
      className={cm.cn(cm.sp('px', 12), cm.sp('pb', 10), cm.sp('pt', 4), cm.bgColor('surface'))}
    >
      <div className={cm.cn(cm.mxAuto, cm.maxW('4xl'))}>
        <div
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.cornerRadius('xl'),
            cm.shadow('xl'),
            cm.shadowColor('primary', 5),
            cm.when({ on: 'focus-within' }).ring(2),
            cm.when({ on: 'focus-within' }).ringColor('primary', 20),
            cm.transition('all'),
          )}
        >
          <div className={cm.sp('p', 4)}>
            <textarea
              data-mol-id="thread-reply-input"
              ref={textareaRef}
              className={cm.cn(
                cm.w('full'),
                cm.h(24),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('outline', 60),
                cm.resize('none'),
                'no-scrollbar',
              )}
              placeholder={t('replyInput.prompt', {}, { defaultValue: 'Reply in thread...' })}
              value={value}
              onChange={(e) => onChange?.(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <div className={cm.flex({ align: 'center', gap: 1 })}>
              <button
                onClick={() => insertMarkdown('**', '**')}
                className={cm.cn(
                  cm.sp('p', 1.5),
                  cm.cornerRadius('default'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
                  data-icon="format_bold"
                >
                  format_bold
                </span>
              </button>
              <button
                onClick={() => insertMarkdown('*', '*')}
                className={cm.cn(
                  cm.sp('p', 1.5),
                  cm.cornerRadius('default'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
                  data-icon="format_italic"
                >
                  format_italic
                </span>
              </button>
              <button
                onClick={() => insertMarkdown('`', '`')}
                className={cm.cn(
                  cm.sp('p', 1.5),
                  cm.cornerRadius('default'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
                  data-icon="code"
                >
                  code
                </span>
              </button>
              <button
                onClick={() =>
                  insertMarkdown(
                    '[',
                    `](${t('replyInput.linkPlaceholder', {}, { defaultValue: 'url' })})`,
                  )
                }
                className={cm.cn(
                  cm.sp('p', 1.5),
                  cm.cornerRadius('default'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
                  data-icon="link"
                >
                  link
                </span>
              </button>
              <div
                className={cm.cn(
                  cm.h(4),
                  cm.sp('mx', 1),
                  cm.w('px'),
                  cm.bgColor('outline-variant', 30),
                )}
              ></div>
              <button
                onClick={() => insertMarkdown(':')}
                className={cm.cn(
                  cm.sp('p', 1.5),
                  cm.cornerRadius('default'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
                  data-icon="sentiment_satisfied"
                >
                  sentiment_satisfied
                </span>
              </button>
              <button
                onClick={() => insertMarkdown('@')}
                className={cm.cn(
                  cm.sp('p', 1.5),
                  cm.cornerRadius('default'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
                  data-icon="alternate_email"
                >
                  alternate_email
                </span>
              </button>
            </div>
            <button
              data-mol-id="thread-reply-send"
              onClick={onSend}
              disabled={sending || disabled}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 4),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('on-primary'),
                cm.sp('py', 1.5),
                cm.cornerRadius('lg'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
              )}
            >
              <span>{t('common.send', {}, { defaultValue: 'Send' })}</span>
              <span
                className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}
                data-icon="send"
              >
                send
              </span>
            </button>
          </div>
        </div>
        <div className={cm.cn(cm.sp('mt', 3), cm.flex({ justify: 'center' }))}>
          <p
            className={cm.cn(
              cm.flex({ align: 'center' }),
              'label-sm',
              cm.textColor('on-surface-variant', 40),
              cm.gap(1.5),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('px', 1),
                cm.borderWidth(),
                cm.borderColor('current'),
                cm.cornerRadius('default'),
                cm.scale(75),
              )}
            >
              {t('common.keyEnter', {}, { defaultValue: 'Enter' })}
            </span>{' '}
            {t('replyInput.sendHint', {}, { defaultValue: 'to send,' })}{' '}
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('px', 1),
                cm.borderWidth(),
                cm.borderColor('current'),
                cm.cornerRadius('default'),
                cm.scale(75),
              )}
            >
              {t('common.keyShiftEnter', {}, { defaultValue: 'Shift + Enter' })}
            </span>{' '}
            {t('replyInput.newLineHint', {}, { defaultValue: 'for new line' })}
          </p>
        </div>
      </div>
    </footer>
  )
}

export default ReplyInput
