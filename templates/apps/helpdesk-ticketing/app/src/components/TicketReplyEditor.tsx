import { useEffect, useRef, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface TicketReplyEditorProps {
  replyBody: string
  setReplyBody: (v: string) => void
  isInternal: boolean
  setIsInternal: (v: boolean) => void
  submitting: boolean
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void
}

function TicketReplyEditor({
  replyBody,
  setReplyBody,
  isInternal,
  setIsInternal,
  submitting,
  onSubmit,
}: TicketReplyEditorProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [cannedOpen, setCannedOpen] = useState(false)
  const cannedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!cannedOpen) return
    function handleOutside(e: MouseEvent) {
      if (cannedRef.current && !cannedRef.current.contains(e.target as Node)) {
        setCannedOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [cannedOpen])

  function applyFormat(prefix: string, suffix: string) {
    const el = textareaRef.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = replyBody.slice(start, end)
    const next = replyBody.slice(0, start) + prefix + selected + suffix + replyBody.slice(end)
    setReplyBody(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + prefix.length, end + prefix.length)
    })
  }

  return (
    <form
      onSubmit={onSubmit}
      className={cm.cn(
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('3xl'),
        cm.shadow('sm'),
        cm.overflow('hidden'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('surface-container-high'),
        )}
      >
        <div className={cm.cn(cm.flex(), cm.gap(2))}>
          <button
            type="button"
            className={cm.cn(
              cm.sp('p', 2),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.textColor('outline'),
              cm.transition('all'),
            )}
            data-mol-id="editor-bold"
            onClick={() => applyFormat('**', '**')}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="format_bold">
              format_bold
            </span>
          </button>
          <button
            type="button"
            className={cm.cn(
              cm.sp('p', 2),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.textColor('outline'),
              cm.transition('all'),
            )}
            data-mol-id="editor-italic"
            onClick={() => applyFormat('*', '*')}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="format_italic">
              format_italic
            </span>
          </button>
          <button
            type="button"
            className={cm.cn(
              cm.sp('p', 2),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.textColor('outline'),
              cm.transition('all'),
            )}
            data-mol-id="editor-link"
            onClick={() => applyFormat('[', '](url)')}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="link">
              link
            </span>
          </button>
          <div
            className={cm.cn(
              cm.sp('mx', 1),
              cm.w({ px: 1 }),
              cm.h(6),
              cm.bgColor('surface-container-high'),
              cm.alignSelf('center'),
            )}
          ></div>
          <div
            className={cm.cn(cm.position('relative'), cm.display('inline-block'))}
            ref={cannedRef}
          >
            <button
              type="button"
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.gap(2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.cornerRadius('lg'),
                cm.transition('all'),
              )}
              data-mol-id="dropdown-canned"
              onClick={() => setCannedOpen((o) => !o)}
            >
              {t('ticketReplyEditor.cannedResponses', {}, { defaultValue: 'Canned responses' })}
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                data-icon="keyboard_arrow_down"
              >
                keyboard_arrow_down
              </span>
            </button>
            {cannedOpen && (
              <div
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.sp('py', 1),
                  cm.position('absolute'),
                  cm.offset('top', 'full'),
                  cm.offset('left', 0),
                  cm.w(56),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.zIndex(10),
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('xs'),
                    cm.textColor('outline'),
                  )}
                >
                  {t('ticketReplyEditor.cannedEmpty', {}, { defaultValue: 'No templates yet' })}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(3))}>
          <label
            className={cm.cn(cm.flex({ align: 'center' }), cm.cursorPointer, cm.gap(2), 'group')}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('outline'),
                cm.when({ group: 'hover' }).textColor('tertiary'),
                cm.transition('colors'),
              )}
            >
              {t('ticketReplyEditor.internalNote', {}, { defaultValue: 'Internal note' })}
            </span>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
              )}
            >
              <input
                className={cm.cn(cm.srOnly, 'peer')}
                type="checkbox"
                checked={isInternal}
                onChange={(e) => setIsInternal(e.target.checked)}
              />
              <div
                className={cm.cn(
                  cm.w(8),
                  cm.h(4),
                  cm.bgColor('surface-container-highest'),
                  cm.cornerRadius('full'),
                  'peer',
                  cm.when({ peer: 'checked' }).bgColor('tertiary'),
                  cm.transition('all'),
                )}
              ></div>
              <div
                className={cm.cn(
                  cm.w(3),
                  cm.h(3),
                  cm.position('absolute'),
                  cm.offset('left', 0.5),
                  cm.bgColor('surface'),
                  cm.cornerRadius('full'),
                  cm.when({ peer: 'checked' }).translateX(4),
                  cm.transition('all'),
                )}
              ></div>
            </div>
          </label>
        </div>
      </div>
      <textarea
        className={cm.cn(
          cm.sp('p', 6),
          cm.textSize('sm'),
          cm.w('full'),
          cm.bgColor('transparent'),
          cm.borderStyle('none'),
          cm.when({ on: 'focus' }).ring(0),
          cm.minH({ px: 160 }),
          cm.resize('none'),
          cm.textColor('on-surface-variant'),
          cm.when({ part: 'placeholder' }).textColor('outline', 50),
        )}
        data-mol-id="reply-textarea"
        ref={textareaRef}
        placeholder={t(
          'ticketReplyEditor.replyPlaceholder',
          {},
          { defaultValue: 'Type your reply here...' },
        )}
        value={replyBody}
        onChange={(e) => setReplyBody(e.target.value)}
      ></textarea>
      <div
        className={cm.cn(
          cm.flex({ justify: 'end' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.bgColor('surface-container-low', 30),
        )}
      >
        <button
          type="submit"
          className={cm.cn(
            cm.sp('px', 6),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.flex({ align: 'center' }),
            cm.sp('py', 2.5),
            cm.cornerRadius('xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.when({ on: 'active' }).scale(95),
            cm.transition('all'),
            cm.gap(2),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
          data-mol-id="btn-send"
          disabled={submitting}
        >
          {submitting
            ? t('common.sending', {}, { defaultValue: 'Sending...' })
            : t('ticketReplyEditor.sendReply', {}, { defaultValue: 'Send Reply' })}

          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="send">
            send
          </span>
        </button>
      </div>
    </form>
  )
}

export default TicketReplyEditor
export { TicketReplyEditor }
