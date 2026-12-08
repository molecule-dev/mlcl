import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const VISIBILITIES = ['public', 'followers', 'private'] as const
type Visibility = (typeof VISIBILITIES)[number]

export function Compose() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [caption, setCaption] = useState('')
  const [tagsInput, setTagsInput] = useState('')
  const [location, setLocation] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('public')
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (posting) return
    setPosting(true)
    setError(null)
    try {
      const hashtags = tagsInput
        .split(/[,\s]+/)
        .map((t) => t.replace(/^#/, '').trim().toLowerCase())
        .filter(Boolean)
      const body = {
        caption: caption.trim(),
        hashtags,
        location: location.trim() || null,
        visibility,
        media_urls: [],
      }
      const res = await http.post<{ id: string }>('/posts', body)
      const id = res.data?.id
      track({
        name: 'post.created',
        properties: { post_id: id ?? null, visibility, hashtags: hashtags.length },
      })
      if (id) {
        navigate(`/posts/${id}`)
      } else {
        navigate('/feed')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish post')
    } finally {
      setPosting(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.sp('py', 8),
        cm.when({ from: 'lg' }).sp('px', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('2xl'),
      )}
    >
      <header className={cm.cn(cm.sp('mb', 6))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('common.create', {}, { defaultValue: 'Create' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.sp('mt', 1),
          )}
        >
          {t('compose.heading', {}, { defaultValue: 'Share a moment' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}>
          {t(
            'compose.subheading',
            {},
            { defaultValue: "Caption first; we'll wire image uploads next." },
          )}
        </p>
      </header>

      <form
        onSubmit={submit}
        data-testid="compose-form"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
          cm.spaceBetween(5, 'vertical'),
        )}
      >
        <div>
          <label
            htmlFor="compose-caption"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('compose.caption', {}, { defaultValue: 'Caption' })}
          </label>
          <textarea
            id="compose-caption"
            data-testid="compose-caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            required
            rows={5}
            maxLength={2200}
            placeholder={t(
              'compose.captionPlaceholder',
              {},
              { defaultValue: "What's on your mind?" },
            )}
            className={cm.cn(
              cm.sp('p', 3),
              cm.sp('mt', 2),
              cm.w('full'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary'),
              cm.textSize('sm'),
            )}
          />
        </div>

        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.gap(4),
          )}
        >
          <div>
            <label
              htmlFor="compose-tags"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('compose.hashtags', {}, { defaultValue: 'Hashtags' })}
            </label>
            <input
              id="compose-tags"
              data-testid="compose-hashtags"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="goldenhour studio"
              className={cm.cn(
                cm.sp('p', 3),
                cm.sp('mt', 2),
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textSize('sm'),
              )}
            />
          </div>
          <div>
            <label
              htmlFor="compose-location"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.location', {}, { defaultValue: 'Location' })}
            </label>
            <input
              id="compose-location"
              data-testid="compose-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Tokyo"
              className={cm.cn(
                cm.sp('p', 3),
                cm.sp('mt', 2),
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textSize('sm'),
              )}
            />
          </div>
        </div>

        <div>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('compose.visibility', {}, { defaultValue: 'Audience' })}
          </span>
          <div
            className={cm.cn(cm.sp('mt', 2), cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}
          >
            {VISIBILITIES.map((v) => (
              <label
                key={v}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.cursor('pointer'),
                  cm.borderWidth(),
                  visibility === v
                    ? cm.cn(
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.borderColor('primary'),
                      )
                    : cm.cn(
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      ),
                )}
              >
                <input
                  type="radio"
                  name="visibility"
                  value={v}
                  data-testid={`compose-visibility-${v}`}
                  checked={visibility === v}
                  onChange={() => setVisibility(v)}
                  className={cm.cn(cm.srOnly)}
                />
                {t(`compose.audience.${v}`, {}, { defaultValue: v })}
              </label>
            ))}
          </div>
        </div>

        {error && (
          <div
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('red-300'),
              cm.bgColor('error-light'),
              cm.textColor('error'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
            )}
            role="alert"
          >
            {error}
          </div>
        )}

        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('pt', 2))}>
          <Link
            to="/feed"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
            )}
          >
            {t('compose.cancel', {}, { defaultValue: 'Cancel' })}
          </Link>
          <button
            type="submit"
            data-testid="compose-submit"
            disabled={posting || !caption.trim()}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'disabled' }).bgColor('surface-container-high'),
              cm.when({ on: 'disabled' }).textColor('on-surface-variant'),
            )}
          >
            {posting
              ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
              : t('common.publish', {}, { defaultValue: 'Publish' })}
          </button>
        </div>
      </form>
    </div>
  )
}
