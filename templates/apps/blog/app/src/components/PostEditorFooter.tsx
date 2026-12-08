import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
interface PostEditorFooterProps {
  body: string
}
function PostEditorFooter({ body }: PostEditorFooterProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0
  return (
    <footer
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 8),
        cm.sp('py', 6),
        cm.w('full'),
        cm.position('fixed'),
        cm.offset('bottom', 0),
        cm.offset('left', 0),
        cm.zIndex(40),
        cm.bgColor('transparent'),
        cm.pointerEvents('none'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.pointerEvents('auto'),
          cm.fontFamily('sans'),
          cm.textSize({ px: 10 }),
          cm.textColor('foreground-secondary'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        <span
          className={cm.cn(
            cm.roundedFull,
            cm.w(1.5),
            cm.h(1.5),
            cm.bgColor('primary'),
            cm.animation('pulse'),
          )}
        ></span>

        {t(
          'common.countWords',
          { count: wordCount.toLocaleString() },
          { defaultValue: '{{count}} words' },
        )}
      </div>
      <nav
        className={cm.cn(
          cm.flex({ gap: 'xl' }),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
          cm.pointerEvents('auto'),
          cm.fontFamily('sans'),
          cm.textSize({ px: 10 }),
          cm.textColor('foreground-secondary'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        <a
          className={cm.fvc4fc3d91}
          href="#editor-shortcuts"
          onClick={(e) => e.preventDefault()}
          title={t(
            'postEditorFooter.shortcutsHint',
            {},
            { defaultValue: 'Shortcut overlay will be available soon' },
          )}
        >
          {t('postEditorFooter.keyboardShortcuts', {}, { defaultValue: 'Keyboard Shortcuts' })}
        </a>
        <Link className={cm.fvc4fc3d91} to="/help">
          {t('postEditorFooter.help', {}, { defaultValue: 'Help' })}
        </Link>
        <Link className={cm.fvc4fc3d91} to="/help">
          {t('postEditorFooter.markdownGuide', {}, { defaultValue: 'Markdown Guide' })}
        </Link>
      </nav>
    </footer>
  )
}

export default PostEditorFooter
export { PostEditorFooter }
