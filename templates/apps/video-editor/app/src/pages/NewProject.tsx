import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { unwrapSingle } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RushesLayout } from '../components/RushesLayout.js'

interface PresetOption {
  id: string
  label: string
  defaultLabel: string
  meta: string
  icon: string
  width: number
  height: number
  fps: number
  aspect: string
}

const PRESETS: PresetOption[] = [
  {
    id: 'cinema-4k',
    label: 'newProject.preset.cinema4k',
    defaultLabel: 'Cinema 4K · 16:9',
    meta: '3840×2160 · 24fps',
    icon: 'theaters',
    width: 3840,
    height: 2160,
    fps: 24,
    aspect: '16:9',
  },
  {
    id: 'standard-1080p',
    label: 'newProject.preset.standard1080',
    defaultLabel: 'HD · 16:9',
    meta: '1920×1080 · 30fps',
    icon: 'movie',
    width: 1920,
    height: 1080,
    fps: 30,
    aspect: '16:9',
  },
  {
    id: 'vertical-9-16',
    label: 'newProject.preset.vertical',
    defaultLabel: 'Vertical · 9:16',
    meta: '1080×1920 · 30fps',
    icon: 'smartphone',
    width: 1080,
    height: 1920,
    fps: 30,
    aspect: '9:16',
  },
  {
    id: 'square-1-1',
    label: 'newProject.preset.square',
    defaultLabel: 'Square · 1:1',
    meta: '1080×1080 · 30fps',
    icon: 'crop_square',
    width: 1080,
    height: 1080,
    fps: 30,
    aspect: '1:1',
  },
  {
    id: 'cinema-21-9',
    label: 'newProject.preset.cinema21',
    defaultLabel: 'Cinemascope · 21:9',
    meta: '2560×1080 · 24fps',
    icon: 'crop_landscape',
    width: 2560,
    height: 1080,
    fps: 24,
    aspect: '21:9',
  },
  {
    id: 'web-720p',
    label: 'newProject.preset.web',
    defaultLabel: 'Web · 720p',
    meta: '1280×720 · 60fps',
    icon: 'language',
    width: 1280,
    height: 720,
    fps: 60,
    aspect: '16:9',
  },
]

const TEMPLATES = [
  {
    id: 't-blank',
    name: 'Blank timeline',
    icon: 'add_box',
    defaultLabel: 'Blank timeline',
    defaultDesc: 'Start from an empty four-track timeline.',
  },
  {
    id: 't-vertical-promo',
    name: 'Vertical Product Promo',
    icon: 'smartphone',
    defaultLabel: 'Vertical Product Promo',
    defaultDesc: 'Pre-paced 15s social drop with title cards.',
  },
  {
    id: 't-vlog-intro',
    name: 'Vlog Intro Card',
    icon: 'live_tv',
    defaultLabel: 'Vlog Intro Card',
    defaultDesc: '6s intro with logo reveal and music bed.',
  },
]

export function NewProject() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [name, setName] = useState('Untitled Cut')
  const [presetId, setPresetId] = useState<string>('standard-1080p')
  const [templateId, setTemplateId] = useState<string>('t-blank')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const preset = PRESETS.find((p) => p.id === presetId)!

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (creating) return
    setCreating(true)
    setError(null)
    try {
      const res = await http.post('/api/projects', {
        name: name.trim() || 'Untitled Cut',
        width: preset.width,
        height: preset.height,
        fps: preset.fps,
        template_id: templateId === 't-blank' ? undefined : templateId,
      })
      const created = unwrapSingle<{ id?: string }>(res.data)
      if (!created?.id) throw new Error('No project id returned')
      void track({
        name: 'project.created',
        properties: {
          project_id: created.id,
          preset: presetId,
          width: preset.width,
          height: preset.height,
        },
      })
      navigate(`/editor/${created.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <RushesLayout
      title={t('nav.newProject', {}, { defaultValue: 'New project' })}
      breadcrumb="// projects › new"
    >
      <div className={cm.cn(cm.maxW({ px: 860 }), cm.sp('mx', 'auto'), cm.stack(6))}>
        <header>
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.textColor({ var: '--video-text-primary' }),
              cm.letterSpacing('tight'),
            )}
          >
            {t('newProject.heading', {}, { defaultValue: 'Start a new cut' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 1),
              cm.textColor({ var: '--video-text-muted-alt' }),
            )}
          >
            {t(
              'newProject.subhead',
              {},
              {
                defaultValue:
                  'Pick a preset, name the project, and you’re in the editor in seconds.',
              },
            )}
          </p>
        </header>

        {error && (
          <p
            role="alert"
            data-mol-id="new-project-error"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {error}
          </p>
        )}

        <form onSubmit={handleCreate} className={cm.cn(cm.stack(6))} data-mol-id="new-project-form">
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('xl'),
              cm.bgColor({ var: '--video-panel-bg' }),
              cm.borderWidth(),
              cm.borderColor({ var: '--video-border-subtle' }),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor({ var: '--video-text-primary' }),
              )}
            >
              {t('newProject.section.name', {}, { defaultValue: 'Project name' })}
            </h3>
            <input
              id="project-name"
              name="name"
              type="text"
              required
              data-mol-id="new-project-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor({ var: '--video-input-bg' }),
                cm.textColor({ var: '--video-text-primary' }),
                cm.borderWidth(),
                cm.borderColor({ var: '--video-border-subtle' }),
                cm.when({ on: 'focus' }).borderColor({ var: '--video-cta-from' }),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor({ var: '--video-cta-from' }, 40),
                cm.when({ on: 'focus' }).outline('none'),
                cm.transition('colors'),
              )}
            />
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('xl'),
              cm.bgColor({ var: '--video-panel-bg' }),
              cm.borderWidth(),
              cm.borderColor({ var: '--video-border-subtle' }),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor({ var: '--video-text-primary' }),
              )}
            >
              {t('newProject.section.preset', {}, { defaultValue: 'Resolution & aspect' })}
            </h3>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(3),
                cm.gap(3),
              )}
            >
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetId(p.id)}
                  data-mol-id={`preset-${p.id}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.stack(2),
                    cm.textAlign('left'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.transition('all'),
                    presetId === p.id
                      ? cm.cn(
                          cm.borderColor({ var: '--video-cta-from' }),
                          cm.bgColor({ var: '--video-cta-from' }, 10),
                          cm.shadow({
                            x: 0,
                            y: 0,
                            blur: 24,
                            spread: -10,
                            color: { var: '--video-cta-from' },
                            alpha: 70,
                          }),
                        )
                      : cm.cn(
                          cm.borderColor({ var: '--video-border-subtle' }),
                          cm.bgColor({ var: '--video-input-bg' }),
                          cm
                            .when({ on: 'hover' })
                            .borderColor({ var: '--video-cta-from' }, undefined, 40),
                        ),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 18 }),
                        presetId === p.id
                          ? cm.textColor({ var: '--video-link' })
                          : cm.textColor({ var: '--video-text-muted-alt' }),
                      )}
                    >
                      {p.icon}
                    </span>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor({ var: '--video-text-primary' }),
                      )}
                    >
                      {t(p.label, {}, { defaultValue: p.defaultLabel })}
                    </p>
                  </div>
                  <p
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor({ var: '--video-text-muted-alt' }),
                    )}
                  >
                    {p.meta}
                  </p>
                </button>
              ))}
            </div>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('xl'),
              cm.bgColor({ var: '--video-panel-bg' }),
              cm.borderWidth(),
              cm.borderColor({ var: '--video-border-subtle' }),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor({ var: '--video-text-primary' }),
              )}
            >
              {t('newProject.section.template', {}, { defaultValue: 'Template (optional)' })}
            </h3>
            <div className={cm.cn(cm.stack(2))}>
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTemplateId(tpl.id)}
                  data-mol-id={`template-${tpl.id}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.flex({ align: 'center', gap: 4 }),
                    cm.textAlign('left'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.transition('colors'),
                    templateId === tpl.id
                      ? cm.cn(
                          cm.borderColor({ var: '--video-cta-from' }),
                          cm.bgColor({ var: '--video-cta-from' }, 10),
                        )
                      : cm.cn(
                          cm.borderColor({ var: '--video-border-subtle' }),
                          cm.bgColor({ var: '--video-input-bg' }),
                          cm
                            .when({ on: 'hover' })
                            .borderColor({ var: '--video-cta-from' }, undefined, 40),
                        ),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 24 }),
                      templateId === tpl.id
                        ? cm.textColor({ var: '--video-link' })
                        : cm.textColor({ var: '--video-text-muted-alt' }),
                    )}
                  >
                    {tpl.icon}
                  </span>
                  <div className={cm.stack(0)}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor({ var: '--video-text-primary' }),
                      )}
                    >
                      {t(
                        `newProject.template.${tpl.id}.name`,
                        {},
                        { defaultValue: tpl.defaultLabel },
                      )}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor({ var: '--video-text-muted-alt' }),
                      )}
                    >
                      {t(
                        `newProject.template.${tpl.id}.desc`,
                        {},
                        { defaultValue: tpl.defaultDesc },
                      )}
                    </p>
                  </div>
                </button>
              ))}
            </div>
            <Link
              to="/templates"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--video-link' }),
                cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
                cm.transition('colors'),
              )}
            >
              {t('newProject.browseAll', {}, { defaultValue: 'Browse all templates →' })}
            </Link>
          </section>

          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 3 }))}>
            <p
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--video-text-dim' }),
              )}
            >
              {t(
                'newProject.summary',
                { aspect: preset.aspect, fps: preset.fps },
                { defaultValue: '// {{aspect}} · {{fps}}fps' },
              )}
            </p>
            <div className={cm.cn(cm.flex({ gap: 2 }))}>
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--video-border-subtle' }),
                  cm.when({ on: 'hover' }).borderColor({ var: '--video-cta-from' }, undefined, 40),
                  cm.textColor({ var: '--video-text-primary' }),
                  cm.transition('colors'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </Link>
              <button
                type="submit"
                data-mol-id="new-project-submit"
                disabled={creating}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--video-cta-from' }),
                  cm.gradientTo({ var: '--video-cta-to' }),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                <span>
                  {creating
                    ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                    : t('newProject.create', {}, { defaultValue: 'Open editor' })}
                </span>
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  arrow_forward
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </RushesLayout>
  )
}

export default NewProject
