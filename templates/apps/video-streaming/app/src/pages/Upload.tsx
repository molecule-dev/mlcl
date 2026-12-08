import { useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ACCENT_COLOR, APP_NAME, BRAND_COLOR } from '../branding.js'
import { unwrapSingle } from '../lib/unwrap.js'

type Stage = 'choose' | 'details' | 'visibility'

const STAGES: Stage[] = ['choose', 'details', 'visibility']

const STAGE_LABEL: Record<Stage, string> = {
  choose: 'Upload',
  details: 'Details',
  visibility: 'Visibility',
}

const VISIBILITY_OPTIONS = [
  {
    key: 'public',
    defaultLabel: 'Public',
    defaultDescription: 'Anyone with a link or who lands on your channel can watch.',
    icon: 'public',
  },
  {
    key: 'unlisted',
    defaultLabel: 'Unlisted',
    defaultDescription: 'Only people with the link can find this video.',
    icon: 'link',
  },
  {
    key: 'private',
    defaultLabel: 'Private',
    defaultDescription: 'Only you can watch — until you publish it.',
    icon: 'lock',
  },
] as const
type Visibility = (typeof VISIBILITY_OPTIONS)[number]['key']

export function Upload() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [stage, setStage] = useState<Stage>('choose')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('public')
  const [submitting, setSubmitting] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)
  const stageIndex = STAGES.indexOf(stage)

  const handlePublish = async () => {
    if (!title.trim()) return
    setSubmitting(true)
    setPublishError(null)
    try {
      // The videos schema accepts a single `tag` string, not the
      // comma-separated `tags` UI. We promote the first comma-separated
      // entry as the canonical tag and let the rest live in the
      // description so the metadata isn't lost.
      const allTags = tags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const primaryTag = allTags[0]
      const extraTags = allTags.slice(1)
      const descriptionWithTags =
        extraTags.length > 0
          ? `${description.trim()}\n\nTags: ${extraTags.join(', ')}`.trim()
          : description.trim()
      const body: Record<string, unknown> = {
        title: title.trim(),
        description: descriptionWithTags,
        category: 'general',
      }
      if (primaryTag) body.tag = primaryTag
      // The visibility selector is presentational only in v1 — the API
      // exposes a single `published`/`processing` distinction (a `hls_url`
      // promotes the row to published; without it the upload sits in
      // processing). We don't have a transcoder pipeline wired in v1, so
      // leave the row as `processing` which is the API default.
      const res = await http.post('/api/videos', body)
      const created = unwrapSingle<{ id?: string }>(res?.data) ?? {}
      track({
        name: 'upload.completed',
        properties: { videoId: String(created.id ?? ''), tag: primaryTag ?? '' },
      })
      navigate('/studio')
    } catch (_error) {
      // Inline, retryable feedback — never a silent stop-the-spinner failure.
      setPublishError(
        t('upload.publishError', {}, { defaultValue: 'Publishing failed — please try again.' }),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('upload.eyebrow', { appName: APP_NAME }, { defaultValue: 'Publish to {{appName}}' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
          )}
        >
          {t('upload.heading', {}, { defaultValue: 'Upload a video' })}
        </h1>
      </header>

      {/* gap + connector shrink below `sm` so all three steps fit a 390px
          column instead of clipping the Visibility step off-screen. */}
      <ol
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.when({ from: 'sm' }).gap(4),
        )}
      >
        {STAGES.map((s, i) => {
          const reached = i <= stageIndex
          return (
            <li key={s} className={cm.flex({ align: 'center', gap: 'sm' })}>
              <div
                className={cm.cn(
                  cm.w(9),
                  cm.h(9),
                  cm.cornerRadius('full'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textSize('sm'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.flexShrink(0),
                  cm.shadow(),
                  reached
                    ? cm.textColor('white')
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                      ),
                )}
                style={
                  reached
                    ? { background: `linear-gradient(135deg, ${BRAND_COLOR}, ${ACCENT_COLOR})` }
                    : undefined
                }
              >
                {i + 1}
              </div>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.whiteSpace('nowrap'),
                  reached ? cm.textColor('on-surface') : cm.textColor('on-surface-variant'),
                )}
              >
                {t(`upload.stage.${s}`, {}, { defaultValue: STAGE_LABEL[s] })}
              </span>
              {i < STAGES.length - 1 && (
                <span
                  className={cm.cn(
                    cm.w(6),
                    cm.when({ from: 'sm' }).w(12),
                    cm.h({ px: 2 }),
                    cm.bgColor('outline-variant'),
                    cm.flexShrink(0),
                    cm.display('hidden'),
                    cm.when({ from: 'sm' }).display('block'),
                  )}
                  aria-hidden="true"
                />
              )}
            </li>
          )
        })}
      </ol>

      {stage === 'choose' && (
        <section className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(2),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-lowest'),
              cm.sp('p', 12),
              cm.textAlign('center'),
              cm.when({ on: 'hover' }).borderColor('primary'),
              cm.transition('colors'),
            )}
          >
            <div
              className={cm.cn(
                cm.sp('mx', 'auto'),
                cm.w(20),
                cm.h(20),
                cm.cornerRadius('full'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.shadow(),
              )}
              style={{ background: `linear-gradient(135deg, ${BRAND_COLOR}, ${ACCENT_COLOR})` }}
              aria-hidden="true"
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 40 }), cm.textColor('white'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                upload
              </span>
            </div>
            <h2
              className={cm.cn(
                cm.sp('mt', 6),
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'upload.dropzoneHeading',
                {},
                { defaultValue: 'Drag a file here, or click to choose' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.maxW('md'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'upload.dropzoneSub',
                {},
                {
                  defaultValue:
                    'MP4, MOV, or WebM up to 8 GB. We\u2019ll generate captions and chapters automatically.',
                },
              )}
            </p>
            <button
              type="button"
              onClick={() => setStage('details')}
              className={cm.cn(
                cm.sp('mt', 6),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 6),
                cm.h(11),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white'),
                cm.shadow(),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
              style={{ background: `linear-gradient(135deg, ${BRAND_COLOR}, ${ACCENT_COLOR})` }}
            >
              {t('upload.chooseFileCta', {}, { defaultValue: 'Choose a file' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          <ul
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(3),
              cm.textSize('xs'),
            )}
          >
            <li
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('xl'),
                cm.sp('p', 4),
                cm.display('flex'),
                cm.alignItems('start'),
                cm.gap(3),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.sp('mt', 0.5))}
                aria-hidden="true"
              >
                closed_caption
              </span>
              <span>
                <strong className={cm.cn(cm.display('block'), cm.textSize('sm'))}>
                  {t('upload.tipCaptionsTitle', {}, { defaultValue: 'Auto captions' })}
                </strong>
                {t(
                  'upload.tipCaptionsBody',
                  {},
                  { defaultValue: 'Generated in 90+ languages within minutes.' },
                )}
              </span>
            </li>
            <li
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('xl'),
                cm.sp('p', 4),
                cm.display('flex'),
                cm.alignItems('start'),
                cm.gap(3),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('error'), cm.sp('mt', 0.5))}
                aria-hidden="true"
              >
                view_module
              </span>
              <span>
                <strong className={cm.cn(cm.display('block'), cm.textSize('sm'))}>
                  {t('upload.tipChaptersTitle', {}, { defaultValue: 'Smart chapters' })}
                </strong>
                {t(
                  'upload.tipChaptersBody',
                  {},
                  { defaultValue: 'AI suggests chapter cuts you can edit.' },
                )}
              </span>
            </li>
            <li
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('xl'),
                cm.sp('p', 4),
                cm.display('flex'),
                cm.alignItems('start'),
                cm.gap(3),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('success'), cm.sp('mt', 0.5))}
                aria-hidden="true"
              >
                verified
              </span>
              <span>
                <strong className={cm.cn(cm.display('block'), cm.textSize('sm'))}>
                  {t('upload.tipCopyrightTitle', {}, { defaultValue: 'Copyright check' })}
                </strong>
                {t(
                  'upload.tipCopyrightBody',
                  {},
                  { defaultValue: 'Music ID runs while you fill in details.' },
                )}
              </span>
            </li>
          </ul>
        </section>
      )}

      {stage === 'details' && (
        <section className={cm.cn(cm.spaceBetween(5, 'vertical'), cm.maxW('2xl'))}>
          <div className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
            <label
              htmlFor="upload-title"
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.title', {}, { defaultValue: 'Title' })}
            </label>
            <input
              id="upload-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(
                'upload.titlePlaceholder',
                {},
                { defaultValue: 'Add a title that captures your video' },
              )}
              className={cm.cn(
                cm.sp('px', 4),
                cm.w('full'),
                cm.h(12),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('xl'),
                cm.textSize('base'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 40),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
          </div>
          <div className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
            <label
              htmlFor="upload-description"
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.description', {}, { defaultValue: 'Description' })}
            </label>
            <textarea
              id="upload-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              placeholder={t(
                'upload.descriptionPlaceholder',
                {},
                {
                  defaultValue:
                    'Tell viewers about your video — what it covers, who it\u2019s for, and timestamps.',
                },
              )}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.w('full'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('xl'),
                cm.textSize('base'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 40),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
          </div>
          <div className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
            <label
              htmlFor="upload-tags"
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('upload.tagsLabel', {}, { defaultValue: 'Tags · comma-separated' })}
            </label>
            <input
              id="upload-tags"
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder={t(
                'upload.tagsPlaceholder',
                {},
                { defaultValue: 'film, archive, brooklyn, documentary' },
              )}
              className={cm.cn(
                cm.sp('px', 4),
                cm.w('full'),
                cm.h(12),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('xl'),
                cm.textSize('base'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 40),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
          </div>

          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.sp('pt', 2),
            )}
          >
            <button
              type="button"
              onClick={() => setStage('choose')}
              className={cm.cn(
                cm.sp('px', 5),
                cm.h(11),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('common.back', {}, { defaultValue: 'Back' })}
            </button>
            <button
              type="button"
              onClick={() => setStage('visibility')}
              className={cm.cn(
                cm.sp('ml', 'auto'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 6),
                cm.h(11),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white'),
                cm.shadow(),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
              style={{ background: `linear-gradient(135deg, ${BRAND_COLOR}, ${ACCENT_COLOR})` }}
            >
              {t('common.continue', {}, { defaultValue: 'Continue' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </section>
      )}

      {stage === 'visibility' && (
        <section className={cm.cn(cm.spaceBetween(5, 'vertical'), cm.maxW('2xl'))}>
          <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
            {VISIBILITY_OPTIONS.map((opt) => {
              const active = visibility === opt.key
              return (
                <li key={opt.key}>
                  <button
                    type="button"
                    onClick={() => setVisibility(opt.key)}
                    className={cm.cn(
                      cm.w('full'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(4),
                      cm.sp('p', 5),
                      cm.cornerRadius('2xl'),
                      cm.borderWidth(2),
                      cm.transition('colors'),
                      cm.textAlign('left'),
                      active
                        ? cm.cn(cm.bgColor('primary', 5), cm.borderColor('primary'), cm.shadow())
                        : cm.cn(
                            cm.bgColor('surface-container-lowest'),
                            cm.borderColor('outline-variant'),
                            cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                          ),
                    )}
                    aria-pressed={active}
                  >
                    <span
                      className={cm.cn(
                        cm.w(12),
                        cm.h(12),
                        cm.cornerRadius('full'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.flexShrink(0),
                        active
                          ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                          : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface')),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}
                        aria-hidden="true"
                      >
                        {opt.icon}
                      </span>
                    </span>
                    <span className={cm.cn(cm.flexFactor(1))}>
                      <strong
                        className={cm.cn(
                          cm.display('block'),
                          cm.textSize('base'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tight'),
                        )}
                      >
                        {t(
                          `upload.visibility.${opt.key}.label`,
                          {},
                          { defaultValue: opt.defaultLabel },
                        )}
                      </strong>
                      <span
                        className={cm.cn(
                          cm.display('block'),
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(
                          `upload.visibility.${opt.key}.description`,
                          {},
                          { defaultValue: opt.defaultDescription },
                        )}
                      </span>
                    </span>
                    {active && (
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>

          {publishError && (
            <p
              role="alert"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.bgColor('error-container'),
                cm.textColor('on-error-container'),
                cm.textSize('sm'),
              )}
            >
              {publishError}
            </p>
          )}

          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.sp('pt', 2),
            )}
          >
            <button
              type="button"
              onClick={() => setStage('details')}
              className={cm.cn(
                cm.sp('px', 5),
                cm.h(11),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('upload.backCta', {}, { defaultValue: 'Back' })}
            </button>
            <button
              type="button"
              onClick={handlePublish}
              disabled={submitting || !title.trim()}
              className={cm.cn(
                cm.sp('ml', 'auto'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.h(11),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white'),
                cm.shadow(),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              style={{ background: `linear-gradient(135deg, ${BRAND_COLOR}, ${ACCENT_COLOR})` }}
            >
              {submitting
                ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                : t('common.publish', {}, { defaultValue: 'Publish' })}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
