import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { warn as logWarn } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ProfileHeaderCard } from '../components/ProfileHeaderCard.js'
import { useUserPosts, useUserProfile } from '../lib/api.js'
import { fmtCount, vividGradient } from '../lib/sample-feed.js'

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const params = useParams<{ handle?: string }>()
  const handle = (params.handle ?? 'me').toLowerCase()
  const {
    data: profile,
    loading: profileLoading,
    error: profileError,
    refetch: refetchProfile,
  } = useUserProfile(handle)
  const { data: posts, loading: postsLoading } = useUserPosts(handle)
  const [followBusy, setFollowBusy] = useState(false)
  const [messageBusy, setMessageBusy] = useState(false)
  const [followError, setFollowError] = useState<string | null>(null)

  const onToggleFollow = useCallback(async () => {
    if (!profile || profile.is_self || followBusy) return
    setFollowBusy(true)
    setFollowError(null)
    try {
      const following = !profile.is_following
      if (following) {
        await http.post(`/follows/users/${profile.id}`)
      } else {
        await http.delete(`/follows/users/${profile.id}`)
      }
      track({
        name: 'follow.toggled',
        properties: { target_id: profile.id, following },
      })
      await refetchProfile()
    } catch (err) {
      setFollowError(err instanceof Error ? err.message : 'Could not update follow')
    } finally {
      setFollowBusy(false)
    }
  }, [profile, followBusy, http, refetchProfile])

  const startConversation = useCallback(async () => {
    if (!profile || profile.is_self || messageBusy) return
    setMessageBusy(true)
    try {
      const res = await http.post<{ id: string }>('/messages/threads', { user_id: profile.id })
      const threadId = res.data?.id
      navigate(`/messages${threadId ? `?thread=${threadId}` : ''}`)
    } catch (err) {
      logWarn('profile.startConversation', err)
      navigate('/messages')
    } finally {
      setMessageBusy(false)
    }
  }, [profile, messageBusy, http, navigate])

  if (profileError) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 6),
          cm.sp('py', 8),
          cm.when({ from: 'lg' }).sp('px', 10),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.maxW('3xl'),
          cm.textAlign('center'),
        )}
      >
        <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('extrabold'))}>
          {t('profile.notFoundTitle', {}, { defaultValue: 'Profile not found' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 2))}>
          {profileError.message}
        </p>
        <Link
          to="/explore"
          className={cm.cn(
            cm.display('inline-block'),
            cm.sp('mt', 6),
            cm.textDecoration('underline'),
          )}
        >
          {t('profile.exploreCta', {}, { defaultValue: 'Browse Explore' })}
        </Link>
      </div>
    )
  }

  if (profileLoading || !profile) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 6),
          cm.sp('py', 8),
          cm.when({ from: 'lg' }).sp('px', 10),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.maxW('6xl'),
        )}
      >
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('nav.loadingProfile', {}, { defaultValue: 'Loading profile…' })}
        </p>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.sp('py', 8),
        cm.when({ from: 'lg' }).sp('px', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('6xl'),
      )}
    >
      <ProfileHeaderCard
        author={{
          id: profile.id,
          display_name: profile.display_name,
          handle: profile.handle,
          cover_index: profile.cover_index,
          is_verified: profile.is_verified,
          bio: profile.bio,
        }}
        postCount={profile.post_count}
        followerCount={profile.follower_count}
        followingCount={profile.following_count}
        isFollowing={profile.is_following ?? false}
        onToggleFollow={profile.is_self ? undefined : onToggleFollow}
        onMessage={profile.is_self ? undefined : startConversation}
        eyebrow={
          profile.is_self ? t('profile.youEyebrow', {}, { defaultValue: 'This is you' }) : undefined
        }
      />

      {followError && (
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('error'), cm.sp('mt', 2))} role="alert">
          {followError}
        </p>
      )}

      {(posts ?? []).length === 0 ? (
        <div
          className={cm.cn(cm.textCenter, cm.sp('py', 16), cm.textColor('on-surface-variant'))}
          data-testid="profile-empty"
        >
          <p className={cm.cn(cm.textSize('sm'), cm.italic)}>
            {postsLoading
              ? t('profile.loadingPosts', {}, { defaultValue: 'Loading posts…' })
              : profile.is_self
                ? t(
                    'profile.emptySelf',
                    {},
                    {
                      defaultValue: "You haven't posted yet — head to New Post to share something.",
                    },
                  )
                : t(
                    'profile.empty',
                    {},
                    { defaultValue: "No posts yet — when there are some, they'll show up here." },
                  )}
          </p>
          {profile.is_self && (
            <Link
              to="/compose"
              className={cm.cn(
                cm.display('inline-block'),
                cm.sp('mt', 4),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
              )}
            >
              {t('profile.composeCta', {}, { defaultValue: 'New post' })}
            </Link>
          )}
        </div>
      ) : (
        <ul
          className={cm.cn(cm.grid({ gap: 'sm' }), cm.gridColumns(3), cm.sp('mt', 8))}
          data-testid="profile-posts-grid"
        >
          {(posts ?? []).map((post) => {
            const cover = vividGradient(post.cover_index)
            return (
              <li key={post.id}>
                <Link
                  to={`/posts/${post.id}`}
                  className={cm.cn(
                    cm.position('relative'),
                    cm.display('block'),
                    cm.aspectRatio('square'),
                    cm.overflow('hidden'),
                    cm.cornerRadius('md'),
                    'group',
                  )}
                  style={{ background: cover }}
                >
                  <span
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
                        cm.textSize({ px: 64 }),
                        cm.when({ group: 'hover' }).scale(110),
                        cm.transition('transform'),
                        cm.duration(300),
                      )}
                    >
                      photo
                    </span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.bgColor('foreground', 30),
                      cm.opacity(0),
                      cm.when({ group: 'hover' }).opacity(100),
                      cm.transition('opacity'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.gap(5),
                      cm.textColor('white'),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1.5),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                        aria-hidden="true"
                      >
                        favorite
                      </span>
                      {fmtCount(post.like_count)}
                    </span>
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1.5),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                        aria-hidden="true"
                      >
                        chat_bubble
                      </span>
                      {fmtCount(post.comment_count)}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
