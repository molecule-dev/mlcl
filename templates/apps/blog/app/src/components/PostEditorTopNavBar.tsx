import { useState } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { UserMenu } from './UserMenu.js'

interface PostEditorTopNavBarProps {
  onPublish: () => void
  onSaveDraft: () => void
  loading: boolean
}
function PostEditorTopNavBar({ onPublish, onSaveDraft, loading }: PostEditorTopNavBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [hint, setHint] = useState<string | null>(null)

  function showHint(message: string) {
    setHint(message)
    window.setTimeout(() => setHint(null), 2500)
  }
  return (
    <>
      {/* TopNavBar Shell */}
      <header
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 8),
          cm.h(16),
          cm.w('full'),
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('left', 0),
          cm.zIndex(50),
          cm.bgColor('background', 80),
          cm.backdropBlur('md'),
          cm.shadow('sm'),
          cm.when({ dark: true }).shadow('none'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xl' }))}>
          <Link
            to="/"
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontFamily('serif'),
              cm.italic,
              cm.textColor('on-background'),
              cm.when({ on: 'hover' }).opacity(80),
              cm.transition('opacity'),
              cm.duration(200),
            )}
          >
            {t(
              'postEditorTopNavBar.brandName',
              { appName: APP_NAME },
              { defaultValue: '{{appName}}' },
            )}
          </Link>
          <nav
            className={cm.cn(
              cm.flex({ gap: 'lg' }),
              cm.textSize('xs'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.fontFamily('sans'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            <Link
              className={cm.cn(
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('on-background'),
                cm.transition('colors'),
                cm.duration(200),
                cm.when({ on: 'hover' }).opacity(80),
                cm.transition('opacity'),
                cm.duration(200),
              )}
              to="/posts"
            >
              {t('postEditorTopNavBar.posts', {}, { defaultValue: 'Posts' })}
            </Link>
          </nav>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.textSize('xs'),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {/* Decorative status icons — dropped on phones to keep the
              publish/draft actions reachable without overflowing. */}
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline-flex'),
            )}
          >
            <button
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).opacity(80),
                cm.transition('opacity'),
                cm.duration(200),
                cm.scale(95),
                cm.when({ on: 'active' }).duration(100),
              )}
              aria-label={t('postEditorTopNavBar.syncStatus', {}, { defaultValue: 'Sync status' })}
              onClick={() =>
                showHint(
                  t(
                    'postEditorTopNavBar.syncHint',
                    {},
                    { defaultValue: 'All changes are local until publish.' },
                  ),
                )
              }
            >
              <span className={cm.fv5b245ffa} data-icon="cloud_done">
                cloud_done
              </span>
            </button>
            <button
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.transition('opacity'),
                cm.duration(200),
                cm.scale(95),
                cm.when({ on: 'active' }).duration(100),
                cm.when({ on: 'disabled' }).opacity(40),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
              )}
              aria-label={t('postEditorTopNavBar.aiAssist', {}, { defaultValue: 'AI assist' })}
              onClick={() =>
                showHint(
                  t(
                    'postEditorTopNavBar.aiHint',
                    {},
                    { defaultValue: 'AI assist is coming soon for this editor.' },
                  ),
                )
              }
              disabled
            >
              <span className={cm.fv5b245ffa} data-icon="auto_awesome">
                auto_awesome
              </span>
            </button>
          </div>
          <button
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.fontWeight('semibold'),
              cm.whiteSpace('nowrap'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).opacity(80),
              cm.transition('opacity'),
              cm.duration(200),
              cm.scale(95),
              cm.when({ on: 'active' }).duration(100),
            )}
            id="button-save-draft"
            onClick={onSaveDraft}
            disabled={loading}
          >
            {t('common.saveDraft', {}, { defaultValue: 'Save draft' })}
          </button>
          <button
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.fontWeight('semibold'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.duration(200),
              cm.scale(95),
              cm.when({ on: 'active' }).duration(100),
            )}
            id="button-publish"
            onClick={onPublish}
            disabled={loading}
          >
            {t('common.publish', {}, { defaultValue: 'Publish' })}
          </button>
          <UserMenu />
        </div>
      </header>
      {hint && (
        <div
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.roundedFull,
            cm.position('fixed'),
            cm.offset('top', 20),
            cm.offset('right', 8),
            cm.zIndex(50),
            cm.bgColor('surface-container-high'),
            cm.textColor('on-surface-variant'),
            cm.shadow('lg'),
          )}
        >
          {hint}
        </div>
      )}
    </>
  )
}

export default PostEditorTopNavBar
export { PostEditorTopNavBar }
