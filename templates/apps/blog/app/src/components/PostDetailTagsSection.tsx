import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { tagsArray, usePost } from './PostContext.js'

function PostDetailTagsSection() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { post } = usePost()
  const tags = tagsArray(post)
  if (tags.length === 0) return null
  return (
    <div
      data-mol-id="post-tags"
      className={cm.cn(
        cm.flex({ wrap: 'wrap', gap: 'sm' }),
        cm.sp('mt', 16),
        cm.sp('pb', 12),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 20),
      )}
    >
      {tags.map((tag) => (
        <Link
          key={tag}
          to={`/tags?q=${encodeURIComponent(tag)}`}
          data-mol-id="post-tag"
          className={cm.cn(
            cm.sp('px', 4),
            cm.roundedFull,
            cm.textSize('xs'),
            cm.fontWeight('medium'),
            cm.cursorPointer,
            cm.bgColor('surface-container-highest'),
            cm.sp('py', 1.5),
            cm.fontFamily('label'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container-high'),
            cm.transition('colors'),
          )}
        >
          {t('postDetailTagsSection.tag', { name: tag }, { defaultValue: '{{name}}' })}
        </Link>
      ))}
    </div>
  )
}

export default PostDetailTagsSection
export { PostDetailTagsSection }
