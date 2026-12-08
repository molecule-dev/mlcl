import { useState } from 'react'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Alert, PromptDialog } from '@molecule/app-ui-react'

import { fmtCount, type SampleAuthor, vividGradient } from '../lib/sample-feed.js'

interface ProfileHeaderCardProps {
  author: SampleAuthor
  /** Total posts count rendered in the stats row. */
  postCount: number
  /** Followers count rendered in the stats row. */
  followerCount: number
  /** Following count rendered in the stats row. */
  followingCount: number
  /** Whether the viewer is currently following this profile. */
  isFollowing?: boolean
  /** Optional follow / unfollow toggle handler. */
  onToggleFollow?: () => void
  /** Optional message-author handler — when set, opens or creates a DM thread. */
  onMessage?: () => void
  /** Optional eyebrow text (e.g. "Editor at La Pagina"). */
  eyebrow?: string
}

async function shareProfile(handle: string, openManualCopy: (url: string) => void): Promise<void> {
  const url = `${window.location.origin}/profile/${handle}`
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
 * Profile hero — full-bleed gradient cover, oversized circular avatar
 * overlapping the cover by 50%, follower / following / posts stats
 * row, bio paragraph, and Follow + Message + Share CTA group.
 *
 * Translated from photo-sharing's FeaturedPhotoHeroCard.tsx — kept the
 * gradient orb decoration + frosted-glass pill aesthetic but reshaped
 * to the canonical social-profile layout DESIGN.md "Profile Header"
 * spec'd (200px cover desktop, 128px avatar, 32px stat spacing).
 */
export function ProfileHeaderCard({
  author,
  postCount,
  followerCount,
  followingCount,
  isFollowing = false,
  onToggleFollow,
  onMessage,
  eyebrow,
}: ProfileHeaderCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [shareError, setShareError] = useState<string | null>(null)
  const cover = vividGradient(author.cover_index)

  const handleShare = (): void => {
    void shareProfile(author.handle, (url) => {
      setShareError(null)
      setShareUrl(url)
    })
  }

  const submitShareCopy = async (value: string): Promise<void> => {
    const copied = await copyTextWithFallback(value)
    if (!copied) {
      const message = t(
        'profileHeaderCard.copyFailed',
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

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.shadow('sm'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.h({ px: 180 }),
          cm.when({ from: 'md' }).h({ px: 220 }),
          cm.w('full'),
        )}
        style={{ background: cover }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', 12),
            cm.offset('top', 12),
            cm.w(20),
            cm.h(20),
            cm.cornerRadius('full'),
            cm.bgColor('foreground', 10),
            cm.blur('2xl'),
          )}
          aria-hidden="true"
        />
        {eyebrow && (
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('left', 6),
              cm.offset('top', 6),
              cm.sp('px', 3),
              cm.sp('py', 1),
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
            {eyebrow}
          </span>
        )}
      </div>

      <div
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('pb', 6),
          cm.sp('mt', -16),
          cm.when({ from: 'md' }).sp('mt', -20),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(12),
          cm.gap(5),
          cm.when({ from: 'md' }).gap(8),
          cm.alignItems('end'),
        )}
      >
        <div
          className={cm.cn(
            cm.when({ from: 'md' }).columnSpan(3),
            cm.display('flex'),
            cm.justifyContent('center'),
            cm.when({ from: 'md' }).justifyContent('start'),
          )}
        >
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.w(32),
              cm.h(32),
              cm.when({ from: 'md' }).w(40),
              cm.when({ from: 'md' }).h(40),
              cm.cornerRadius('full'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textColor('white'),
              cm.fontWeight('extrabold'),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.shadow('xl'),
              cm.ring(4),
              cm.ringColor('surface-container-lowest'),
            )}
            style={{ background: cover }}
            aria-hidden="true"
          >
            {author.display_name.charAt(0)}
          </span>
        </div>

        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.when({ from: 'md' }).columnSpan(9),
            cm.when({ from: 'md' }).sp('pt', 16),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.when({ from: 'md' }).textSize('4xl'),
              )}
            >
              {author.display_name}
            </h1>
            {author.is_verified && (
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 24 }),
                  cm.textColor('blue-500'),
                )}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-label={t(
                  'profileHeaderCard.verifiedAria',
                  {},
                  { defaultValue: 'Verified account' },
                )}
              >
                verified
              </span>
            )}
          </div>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            @{author.handle}
          </p>

          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }), cm.sp('mt', 1))}
          >
            <Stat
              label={t('profileHeaderCard.posts', {}, { defaultValue: 'Posts' })}
              value={fmtCount(postCount)}
            />
            <Stat
              label={t('profileHeaderCard.followers', {}, { defaultValue: 'Followers' })}
              value={fmtCount(followerCount)}
            />
            <Stat
              label={t('common.following', {}, { defaultValue: 'Following' })}
              value={fmtCount(followingCount)}
            />
          </div>

          {author.bio && (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface'),
                cm.lineHeight('relaxed'),
                cm.maxW('xl'),
                cm.sp('mt', 2),
              )}
            >
              {author.bio}
            </p>
          )}

          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }), cm.sp('mt', 3))}
          >
            {onToggleFollow && (
              <button
                type="button"
                onClick={onToggleFollow}
                data-testid="follow-toggle"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  isFollowing
                    ? cm.cn(
                        cm.bgColor('surface-container'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).bgColor('error-container'),
                        cm.when({ on: 'hover' }).textColor('on-error-container'),
                        cm.when({ on: 'hover' }).borderColor('error-container'),
                      )
                    : cm.cn(
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.when({ on: 'hover' }).bgColor('primary', 90),
                      ),
                )}
              >
                {isFollowing
                  ? t('common.following', {}, { defaultValue: 'Following' })
                  : t('common.follow', {}, { defaultValue: 'Follow' })}
              </button>
            )}
            {onMessage && (
              <button
                type="button"
                onClick={onMessage}
                data-testid="message-author"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                {t('profileHeaderCard.message', {}, { defaultValue: 'Message' })}
              </button>
            )}
            <button
              type="button"
              onClick={handleShare}
              className={cm.cn(
                cm.h(10),
                cm.w(10),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-label={t('profileHeaderCard.shareAria', {}, { defaultValue: 'Share profile' })}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>share</span>
            </button>
          </div>
        </div>
      </div>

      <PromptDialog
        open={shareUrl !== null}
        onClose={closeShareDialog}
        title={t('profileHeaderCard.copyLinkTitle', {}, { defaultValue: 'Copy this profile link' })}
        description={t(
          'profileHeaderCard.copyLinkDescription',
          {},
          { defaultValue: 'Copy the link below to share this profile.' },
        )}
        initialValue={shareUrl ?? ''}
        confirmLabel={t('common.copy', {}, { defaultValue: 'Copy' })}
        cancelLabel={t('common.cancel', {}, { defaultValue: 'Cancel' })}
        inputMolId="profile-share-link-input"
        confirmMolId="profile-share-link-confirm"
        cancelMolId="profile-share-link-cancel"
        onSubmit={submitShareCopy}
      >
        {shareError ? <Alert status="error">{shareError}</Alert> : null}
      </PromptDialog>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <span className={cm.cn(cm.flex({ direction: 'col' }), cm.minW({ px: 64 }))}>
      <span
        className={cm.cn(
          cm.textSize('xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.tabularNumbers,
        )}
      >
        {value}
      </span>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </span>
    </span>
  )
}
