import { getClassMap } from '@molecule/app-ui'

/**
 * Keyboard shortcut chip — `⌘K`-style mono tag with subtle border.
 * Used inside the command palette button, toolbar buttons, status bar,
 * and the auth-page meta footer.
 *
 * Translated from DESIGN.md "Keyboard Shortcut Hints" — `rgba(110,118,129,0.4)`
 * background, 1px border-secondary, mono 11px.
 */

interface CommandHintProps {
  children: React.ReactNode
  /** Visual emphasis for inline-with-text vs standalone. */
  variant?: 'subtle' | 'solid'
  /** Compact 10px size for tight nav strips. */
  size?: 'xs' | 'sm'
}

export function CommandHint({ children, variant = 'subtle', size = 'sm' }: CommandHintProps) {
  const cm = getClassMap()
  return (
    <kbd
      data-mol-id="command-hint"
      className={cm.cn(
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.fontFamily('mono'),
        cm.fontWeight('medium'),
        cm.lineHeight('none'),
        cm.cornerRadius('default'),
        size === 'xs'
          ? cm.cn(cm.textSize({ px: 10 }), cm.sp('px', 1.5), cm.sp('py', 0.5))
          : cm.cn(cm.textSize({ px: 11 }), cm.sp('px', 2), cm.sp('py', 0.5)),
        variant === 'solid'
          ? cm.cn('bg-surface2 text-text', cm.borderWidth(), cm.borderColor('border'))
          : cm.cn(
              cm.borderWidth(),
              cm.borderColor('border', undefined, 70),
              'text-muted',
              cm.bgColor('transparent'),
            ),
      )}
    >
      {children}
    </kbd>
  )
}
