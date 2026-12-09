import { useState } from 'react'
import { Link } from 'react-router'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Alert, PromptDialog } from '@molecule/app-ui-react'

import { fmtCount, fmtRelativeShort, type SamplePost, vividGradient } from '../lib/sample-feed.js'

interface PostCardProps {
  post: SamplePost
  /** Compact variant trims the action footer — used inside the right-rail. */
  compact?: boolean
  /** Optional: handle the like toggle from the parent (Feed) so the icon
   *  can animate on click. */
  onToggleLike?: (postId: string) => void
  /** Optional: handle bookmark/save toggle. */
  onToggleSave?: (postId: string) => void
}

async function copyPostLink(postId: string, openManualCopy: (url: string) => void): Promise<void> {
  const url = `${window.location.origin}/posts/${postId}`
  try {
    if (navigator.share) {
      await navigator.share({ url })
      return
    }
  } catch (_error) {
    // user cancelled the native share — fall through to clipboard
  }
  const copied = await copyTextWithFallback(url)
  if (!copied) {
    // clipboard blocked — open the shared prompt dialog so the URL stays
    // reachable (window.prompt hangs headless e2e and is awkward on touch)
    openManualCopy(url)
  }
}

/**
 * Editorial post card — gradient-tile cover (no real image yet — the
 * mock-server doesn't ship media, so we use the Vivid gradient palette
 * + a `photo` glyph instead), author row with verified badge + LIVE
 * pill, action bar (heart + comment + share + bookmark), like-count
 * line, and caption.
 *
 * Translated from photo-sharing's FeaturedPhotoHeroCard.tsx — kept the
 * full-bleed gradient aesthetic and frosted-glass action chips, but
 * collapsed into a single-column post structure following DESIGN.md
 * "Post Card" spec (rounded-xl on desktop, edge-to-edge on mobile,
 * 12px header padding, 24px action icons).
 */
export function PostCard({ post, compact = false, onToggleLike, onToggleSave }: PostCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [shareError, setShareError] = useState<string | null>(null)
  const cover = vividGradient(post.cover_index)

  const handleShare = (): void => {
    void copyPostLink(post.id, (url) => {
      setShareError(null)
      setShareUrl(url)
    })
  }

  const submitShareCopy = async (value: string): Promise<void> => {
    const copied = await copyTextWithFallback(value)
    if (!copied) {
      const message = t(
        'postCard.copyFailed',
        {},
        { defaultValue: 'Automatic copy failed — select the link and copy it manually.' },
      )
      setShareError(message)
      throw new Error(message)
    }
    setShareError(null)
  }

  const closeShareDialog = (): void => {
    setShareUrl(null)
    setShareError(null)
  }

  const aspectClass =
    post.aspect === 'tall'
      ? cm.aspectRatio([4, 5])
      : post.aspect === 'wide'
        ? cm.aspectRatio([16, 10])
        : cm.aspectRatio('square')

  return (
    <article
      className={cm.cn(
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('shadow'),
        cm.overflow('hidden'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('p', 4))}>
        <Link
          to={`/profile/${post.author.handle}`}
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), 'group')}
        >
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.w(10),
              cm.h(10),
              cm.cornerRadius('full'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textColor('white'),
              cm.fontWeight('extrabold'),
              cm.textSize('base'),
              cm.shadow('sm'),
            )}
            style={{ background: vividGradient(post.author.cover_index) }}
            aria-hidden="true"
          >
            {post.author.display_name.charAt(0)}
          </span>
          <span className={cm.cn(cm.flex({ direction: 'col' }))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
                cm.when({ group: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {post.author.display_name}
              {post.author.is_verified && (
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 16 }),
                    cm.textColor('blue-500'),
                  )}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  verified
                </span>
              )}
            </span>
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              @{post.author.handle}
              {post.location ? ` · ${post.location}` : ''}
            </span>
          </span>
        </Link>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          {post.is_live && (
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('error'),
                cm.textColor('on-error'),
                cm.animation('pulse'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(1.5),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface'),
                )}
                aria-hidden="true"
              />
              {t('postCard.live', {}, { defaultValue: 'LIVE' })}
            </span>
          )}
          <button
            type="button"
            onClick={handleShare}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(10),
              cm.w(10),
              cm.cornerRadius('full'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
            aria-label={t('postCard.moreAria', {}, { defaultValue: 'More options' })}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>more_horiz</span>
          </button>
        </div>
      </header>

      <Link
        to={`/posts/${post.id}`}
        aria-label={t(
          'postCard.openAria',
          { handle: post.author.handle },
          { defaultValue: 'Open post by @{{handle}}' },
        )}
        className={cm.cn(cm.display('block'))}
      >
        <div
          className={cm.cn(cm.position('relative'), cm.overflow('hidden'), aspectClass)}
          style={{ background: cover }}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.pointerEvents('none'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textColor('white', 30),
                cm.textSize({ px: 120 }),
              )}
            >
              photo
            </span>
          </div>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0, 'x'),
              cm.offset('bottom', 0),
              cm.h('1/3'),
              cm.gradientDirection('t'),
              cm.gradientFrom('black', 30),
              cm.gradientTo('transparent'),
              cm.pointerEvents('none'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', 3),
              cm.offset('top', 3),
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.gap(1.5),
              cm.maxW({ percent: 60 }),
              cm.justifyContent('end'),
              cm.pointerEvents('none'),
            )}
          >
            {post.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className={cm.cn(
                  cm.sp('px', 2.5),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                  cm.textColor('white'),
                )}
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>
      </Link>

      {!compact && (
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.flex({ align: 'center', justify: 'between' }),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('mx', -2))}>
            <button
              type="button"
              onClick={() => onToggleLike?.(post.id)}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.minH(11),
                cm.minW(11),
                cm.sp('px', 2),
                cm.cornerRadius('full'),
                post.liked ? cm.textColor('error') : cm.textColor('on-surface'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('error'),
              )}
              aria-label={t('postCard.likeAria', {}, { defaultValue: 'Like' })}
              aria-pressed={post.liked}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}
                style={post.liked ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                favorite
              </span>
              <span className={cm.cn(cm.tabularNumbers)}>{fmtCount(post.like_count)}</span>
            </button>
            <Link
              to={`/posts/${post.id}#comments`}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.minH(11),
                cm.minW(11),
                cm.sp('px', 2),
                cm.cornerRadius('full'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              aria-label={t('postCard.commentAria', {}, { defaultValue: 'View comments' })}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}>chat_bubble</span>
              <span className={cm.cn(cm.tabularNumbers)}>{fmtCount(post.comment_count)}</span>
            </Link>
            <button
              type="button"
              onClick={handleShare}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.minH(11),
                cm.minW(11),
                cm.sp('px', 2),
                cm.cornerRadius('full'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              aria-label={t('common.share', {}, { defaultValue: 'Share' })}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}>send</span>
              <span className={cm.cn(cm.tabularNumbers)}>{fmtCount(post.share_count)}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => onToggleSave?.(post.id)}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.minH(11),
              cm.minW(11),
              cm.cornerRadius('full'),
              post.saved ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            aria-label={t('common.save', {}, { defaultValue: 'Save' })}
            aria-pressed={post.saved}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}
              style={post.saved ? { fontVariationSettings: "'FILL' 1" } : undefined}
            >
              bookmark
            </span>
          </button>
        </div>
      )}

      {!compact && (
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('pb', 4),
            cm.flex({ direction: 'col', gap: 'xs' }),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface'),
              cm.lineHeight('relaxed'),
            )}
          >
            <Link
              to={`/profile/${post.author.handle}`}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.sp('mr', 1),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              @{post.author.handle}
            </Link>
            {post.caption}
          </p>
          {post.comment_count > 0 && (
            <Link
              to={`/posts/${post.id}#comments`}
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t(
                'postCard.viewAllComments',
                { count: post.comment_count },
                {
                  defaultValue: 'View all {{count}} comments',
                },
              )}
            </Link>
          )}
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.tabularNumbers,
            )}
          >
            {fmtRelativeShort(post.posted_at)}
          </span>
        </div>
      )}

      <PromptDialog
        open={shareUrl !== null}
        onClose={closeShareDialog}
        title={t('postCard.copyLinkTitle', {}, { defaultValue: 'Copy this link' })}
        description={t(
          'postCard.copyLinkDescription',
          {},
          { defaultValue: 'Copy the link below to share this post.' },
        )}
        initialValue={shareUrl ?? ''}
        confirmLabel={t('common.copy', {}, { defaultValue: 'Copy' })}
        cancelLabel={t('common.cancel', {}, { defaultValue: 'Cancel' })}
        inputMolId="post-share-link-input"
        confirmMolId="post-share-link-confirm"
        cancelMolId="post-share-link-cancel"
        onSubmit={submitShareCopy}
      >
        {shareError ? <Alert status="error">{shareError}</Alert> : null}
      </PromptDialog>
    </article>
  )
}
