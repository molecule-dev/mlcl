import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'
function PostListHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <header className={cm.cn(cm.flex({ justify: 'between', align: 'end' }))}>
      <div>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('bold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('postListHeader.myStories', {}, { defaultValue: 'My Stories' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 1),
            cm.fontFamily('body'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'postListHeader.archiveSubtitle',
            {},
            { defaultValue: 'Manage and curate your intellectual archive.' },
          )}
        </p>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
        <button
          onClick={() => navigate('/posts/new')}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 5),
            cm.sp('py', 2.5),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.cornerRadius('xl'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.when({ on: 'active' }).scale(95),
            cm.duration(200),
          )}
        >
          <span className={cm.fv5b245ffa}>add</span>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.fontFamily('body'),
              cm.letterSpacing('wide'),
            )}
          >
            {t('postListHeader.newStory', {}, { defaultValue: 'New Story' })}
          </span>
        </button>
        <UserMenu />
      </div>
    </header>
  )
}

export default PostListHeader
export { PostListHeader }
