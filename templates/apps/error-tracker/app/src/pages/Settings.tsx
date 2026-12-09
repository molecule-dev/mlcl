import { useCallback, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME, BRAND_COLOR } from '../branding.js'
import { SeverityPill } from '../components/SeverityPill.js'

interface OrgIntegration {
  id: string
  user_id: string
  name: string
  detail: string
  connected: boolean
  created_at: string
}

interface OrgSettings {
  id: string
  user_id: string
  org_name: string
  region: string
  retention_days: number
  integrations: OrgIntegration[]
}

interface ProjectHealth {
  id: string
  name: string
  slug: string
  type: string
  unresolved: number
  critical: number
  events_24h: number
}

const SUGGESTED_INTEGRATIONS = ['Slack', 'PagerDuty', 'GitHub', 'Linear', 'Webhooks']

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [settings, setSettings] = useState<OrgSettings | null>(null)
  const [projects, setProjects] = useState<ProjectHealth[]>([])
  const [error, setError] = useState<string | null>(null)
  const [orgNameDraft, setOrgNameDraft] = useState('')
  const [editingOrgName, setEditingOrgName] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [creatingProject, setCreatingProject] = useState(false)
  // Two-step destructive confirm: the id of the project whose Remove is armed.
  const [armingProjectId, setArmingProjectId] = useState<string | null>(null)
  const [newProjectName, setNewProjectName] = useState('')
  const [creatingIntegration, setCreatingIntegration] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deletingWorkspace, setDeletingWorkspace] = useState(false)

  const reload = useCallback(async () => {
    try {
      const [settingsRes, projectsRes] = await Promise.all([
        http.get<OrgSettings>('/api/settings/me'),
        http.get<ProjectHealth[]>('/api/projects-health'),
      ])
      setSettings(settingsRes.data ?? null)
      setProjects(Array.isArray(projectsRes.data) ? projectsRes.data : [])
    } catch (error) {
      logError('settings.reload', error)
      setError(t('settings.loadError', {}, { defaultValue: "Couldn't load settings." }))
    }
  }, [http, t])

  useEffect(() => {
    void reload()
  }, [reload])

  const saveOrgName = useCallback(async () => {
    setSavingSettings(true)
    try {
      await http.patch('/api/settings/me', { org_name: orgNameDraft.trim() })
      await reload()
      setEditingOrgName(false)
    } catch (error) {
      logError('settings.saveOrgName', error)
      setError(t('settings.saveError', {}, { defaultValue: "Couldn't save settings." }))
    } finally {
      setSavingSettings(false)
    }
  }, [http, orgNameDraft, reload, t])

  const createProject = useCallback(async () => {
    if (!newProjectName.trim()) return
    try {
      const created = await http.post<{ id?: string }>('/api/projects', {
        name: newProjectName.trim(),
        projectType: 'app',
      })
      void track({
        name: 'project.created',
        properties: { project_id: created.data?.id, name: newProjectName.trim() },
      })
      setNewProjectName('')
      setCreatingProject(false)
      await reload()
    } catch (error) {
      logError('settings.createProject', error)
      setError(t('settings.projectCreateError', {}, { defaultValue: "Couldn't create project." }))
    }
  }, [http, newProjectName, reload, t])

  const removeProject = useCallback(
    async (id: string) => {
      try {
        await http.delete(`/api/projects/${id}`)
        void track({ name: 'project.deleted', properties: { project_id: id } })
        await reload()
      } catch (error) {
        logError('settings.removeProject', error)
        setError(t('settings.projectDeleteError', {}, { defaultValue: "Couldn't remove project." }))
      }
    },
    [http, reload, t],
  )

  const addIntegration = useCallback(
    async (name: string) => {
      setCreatingIntegration(name)
      try {
        await http.post('/api/settings/integrations', {
          name,
          detail: t(
            'settings.integrationDefaultDetail',
            {},
            { defaultValue: 'Configure in your project settings.' },
          ),
          connected: true,
        })
        await reload()
      } catch (error) {
        logError('settings.addIntegration', error)
        setError(
          t('settings.integrationAddError', {}, { defaultValue: "Couldn't add integration." }),
        )
      } finally {
        setCreatingIntegration(null)
      }
    },
    [http, reload, t],
  )

  const toggleIntegration = useCallback(
    async (i: OrgIntegration) => {
      try {
        await http.put(`/api/settings/integrations/${i.id}`, { connected: !i.connected })
        await reload()
      } catch (error) {
        logError('settings.toggleIntegration', error)
        setError(
          t(
            'settings.integrationToggleError',
            {},
            { defaultValue: "Couldn't update integration." },
          ),
        )
      }
    },
    [http, reload, t],
  )

  const removeIntegration = useCallback(
    async (id: string) => {
      try {
        await http.delete(`/api/settings/integrations/${id}`)
        await reload()
      } catch (error) {
        logError('settings.removeIntegration', error)
        setError(
          t(
            'settings.integrationRemoveError',
            {},
            { defaultValue: "Couldn't remove integration." },
          ),
        )
      }
    },
    [http, reload, t],
  )

  const deleteWorkspace = useCallback(async () => {
    setDeletingWorkspace(true)
    try {
      await http.delete('/api/settings/workspace')
      await reload()
      setConfirmingDelete(false)
    } catch (error) {
      logError('settings.deleteWorkspace', error)
      setError(t('settings.deleteError', {}, { defaultValue: "Couldn't delete workspace." }))
    } finally {
      setDeletingWorkspace(false)
    }
  }, [http, reload, t])

  const integrations = settings?.integrations ?? []
  const presentIntegrationNames = new Set(integrations.map((i) => i.name))
  const suggested = SUGGESTED_INTEGRATIONS.filter((n) => !presentIntegrationNames.has(n))

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <header className={cm.cn(cm.sp('mb', 8))}>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 2),
          )}
          style={{ color: BRAND_COLOR }}
        >
          {t(
            'settings.eyebrow',
            { app: APP_NAME.toLowerCase() },
            { defaultValue: '$ {{app}} settings --org' },
          )}
        </p>
        <h1
          className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          style={{ color: 'var(--color-text)' }}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'settings.subheading',
            {},
            { defaultValue: 'Projects, integrations, and team-wide defaults.' },
          )}
        </p>
      </header>

      {error ? (
        <p
          role="alert"
          data-testid="settings-error"
          className={cm.cn(cm.sp('mb', 4), cm.fontFamily('mono'), cm.textSize('xs'))}
          style={{ color: 'var(--color-severity-critical)' }}
        >
          {error}
        </p>
      ) : null}

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gap(6),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
        )}
      >
        <div
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7), cm.spaceBetween(6, 'vertical'))}
        >
          <section
            className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.sp('mb', 4),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontFamily('mono'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t('settings.projects', {}, { defaultValue: '// projects' })}
              </h2>
              <button
                onClick={() => setCreatingProject(true)}
                type="button"
                data-testid="new-project-open"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.minH({ px: 36 }),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('px', 3),
                  cm.cornerRadius('default'),
                  cm.when({ on: 'hover' }).bgColor('white', 5),
                )}
                style={{ color: 'var(--color-text-code)' }}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  add
                </span>
                {t('status.new', {}, { defaultValue: 'New' })}
              </button>
            </div>
            {creatingProject ? (
              <div
                className={cm.cn(
                  cm.sp('mb', 3),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                )}
              >
                <input
                  data-testid="new-project-name"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder={t(
                    'settings.newProjectPlaceholder',
                    {},
                    { defaultValue: 'web · api · mobile' },
                  )}
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.sp('px', 2),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('default'),
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-background-secondary)',
                    color: 'var(--color-text)',
                    border: '1px solid var(--color-border)',
                  }}
                />
                <button
                  disabled={!newProjectName.trim()}
                  type="button"
                  data-testid="new-project-confirm"
                  onClick={() => void createProject()}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('default'),
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }}
                >
                  {t('common.create', {}, { defaultValue: 'Create' })}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreatingProject(false)
                    setNewProjectName('')
                  }}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('default'),
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.when({ on: 'hover' }).bgColor('white', 5),
                  )}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                </button>
              </div>
            ) : null}
            {projects.length === 0 ? (
              <p
                data-testid="projects-empty"
                className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.sp('py', 2))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t('settings.noProjects', {}, { defaultValue: 'No projects yet.' })}
              </p>
            ) : (
              <ul
                data-testid="projects-list"
                className={cm.cn(cm.divider('y'))}
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                {projects.map((p) => (
                  <li
                    key={p.id}
                    data-testid="project-row"
                    data-project-id={p.id}
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(3),
                      cm.sp('py', 3),
                      cm.when({ first: true }).sp('pt', 0),
                      cm.when({ last: true }).sp('pb', 0),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      style={{ color: BRAND_COLOR }}
                      aria-hidden="true"
                    >
                      inventory_2
                    </span>
                    <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                      <p
                        className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}
                        style={{ color: 'var(--color-text)' }}
                      >
                        {p.name}
                      </p>
                      <p
                        className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.textTruncate)}
                        style={{ color: 'var(--color-text-code)' }}
                      >
                        {p.slug} · {p.type}
                      </p>
                    </div>
                    <span
                      className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {t(
                        'settings.unresolvedCount',
                        { count: p.unresolved },
                        { defaultValue: '{{count}} unresolved' },
                      )}
                    </span>
                    <button
                      type="button"
                      data-testid="project-remove"
                      onClick={() => {
                        if (armingProjectId !== p.id) {
                          setArmingProjectId(p.id)
                          return
                        }
                        setArmingProjectId(null)
                        void removeProject(p.id)
                      }}
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.minH({ px: 36 }),
                        cm.alignItems('center'),
                        cm.sp('my', -2),
                        cm.sp('px', 2),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.cornerRadius('default'),
                        cm.when({ on: 'hover' }).bgColor('white', 5),
                      )}
                      style={{ color: 'var(--color-severity-critical)' }}
                    >
                      {armingProjectId === p.id
                        ? t('common.confirmRemove', {}, { defaultValue: 'Confirm?' })
                        : t('common.remove', {}, { defaultValue: 'Remove' })}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('mono'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 4),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('settings.integrations', {}, { defaultValue: '// integrations' })}
            </h2>
            {integrations.length === 0 ? (
              <p
                data-testid="integrations-empty"
                className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t(
                  'settings.noIntegrations',
                  {},
                  {
                    defaultValue:
                      'No integrations yet — connect Slack, PagerDuty, or GitHub below.',
                  },
                )}
              </p>
            ) : (
              <ul
                data-testid="integrations-list"
                className={cm.cn(cm.divider('y'))}
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                {integrations.map((i) => (
                  <li
                    key={i.id}
                    data-testid="integration-row"
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(3),
                      cm.sp('py', 3),
                      cm.when({ first: true }).sp('pt', 0),
                    )}
                  >
                    <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                      <p
                        className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}
                        style={{ color: 'var(--color-text)' }}
                      >
                        {i.name}
                      </p>
                      <p
                        className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        {i.detail}
                      </p>
                    </div>
                    <SeverityPill
                      severity={i.connected ? 'resolved' : 'ignored'}
                      label={
                        i.connected
                          ? t('status.connected', {}, { defaultValue: 'Connected' })
                          : t('settings.disconnected', {}, { defaultValue: 'Disconnected' })
                      }
                    />
                    <button
                      type="button"
                      data-testid="integration-toggle"
                      onClick={() => void toggleIntegration(i)}
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.minH({ px: 36 }),
                        cm.alignItems('center'),
                        cm.sp('my', -2),
                        cm.sp('px', 2),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.when({ on: 'hover' }).opacity(80),
                      )}
                      style={{
                        color: i.connected
                          ? 'var(--color-severity-critical)'
                          : 'var(--color-text-code)',
                      }}
                    >
                      {i.connected
                        ? t('common.disconnect', {}, { defaultValue: 'Disconnect' })
                        : t('common.connect', {}, { defaultValue: 'Connect' })}
                    </button>
                    <button
                      type="button"
                      data-testid="integration-remove"
                      onClick={() => void removeIntegration(i.id)}
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.minH({ px: 36 }),
                        cm.alignItems('center'),
                        cm.sp('my', -2),
                        cm.sp('px', 2),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.when({ on: 'hover' }).opacity(80),
                      )}
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {t('common.remove', {}, { defaultValue: 'Remove' })}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {suggested.length > 0 ? (
              <div
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.display('flex'),
                  cm.flexWrap('wrap'),
                  cm.gap(2),
                )}
              >
                {suggested.map((name) => (
                  <button
                    type="button"
                    key={name}
                    data-testid={`add-integration-${name.toLowerCase()}`}
                    disabled={creatingIntegration === name}
                    onClick={() => void addIntegration(name)}
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.minH({ px: 36 }),
                      cm.alignItems('center'),
                      cm.sp('px', 3),
                      cm.cornerRadius('md'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.borderWidth(),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                    style={{
                      borderColor: 'color-mix(in srgb, var(--color-info) 30%, transparent)',
                      color: 'var(--color-text-code)',
                    }}
                  >
                    {creatingIntegration === name ? '…' : `+ ${name}`}
                  </button>
                ))}
              </div>
            ) : null}
          </section>
        </div>

        <aside
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5), cm.spaceBetween(6, 'vertical'))}
        >
          <section
            className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('mono'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 4),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('settings.workspace', {}, { defaultValue: '// workspace' })}
            </h2>
            <dl className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              {editingOrgName ? (
                <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.w(32),
                      cm.flexShrink(0),
                    )}
                    style={{ color: 'var(--color-severity-muted)' }}
                  >
                    {t('settings.orgName', {}, { defaultValue: 'Org name' })}
                  </span>
                  <input
                    data-testid="org-name-input"
                    value={orgNameDraft}
                    onChange={(e) => setOrgNameDraft(e.target.value)}
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.cornerRadius('default'),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-background-secondary)',
                      color: 'var(--color-text)',
                      border: '1px solid var(--color-border)',
                    }}
                  />
                  <button
                    type="button"
                    data-testid="org-name-save"
                    onClick={() => void saveOrgName()}
                    disabled={savingSettings}
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.cornerRadius('default'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                    style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }}
                  >
                    {savingSettings ? '…' : t('common.save', {}, { defaultValue: 'Save' })}
                  </button>
                </div>
              ) : (
                <FieldRow
                  label={t('settings.orgName', {}, { defaultValue: 'Org name' })}
                  value={
                    settings?.org_name ||
                    t('settings.orgNameUnset', {}, { defaultValue: 'Untitled workspace' })
                  }
                  mono
                  action={t('common.edit', {}, { defaultValue: 'Edit' })}
                  onAction={() => {
                    setOrgNameDraft(settings?.org_name ?? '')
                    setEditingOrgName(true)
                  }}
                  actionTestId="org-name-edit"
                />
              )}
              <FieldRow
                label={t('settings.region', {}, { defaultValue: 'Region' })}
                value={settings?.region ?? 'us-east-1'}
                mono
              />
              <FieldRow
                label={t('settings.retention', {}, { defaultValue: 'Retention' })}
                value={t(
                  'settings.retentionDays',
                  { count: settings?.retention_days ?? 30 },
                  { defaultValue: '{{count}} days' },
                )}
              />
              <FieldRow
                label={t('nav.plan', {}, { defaultValue: 'Plan' })}
                value={t('nav.free', {}, { defaultValue: 'Free' })}
                valueStyle={{ color: BRAND_COLOR }}
              />
            </dl>
          </section>

          <section
            className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('mono'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 2),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('settings.language.title', {}, { defaultValue: '// language' })}
            </h2>
            <p
              className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'common.chooseTheLanguage',
                {},
                { defaultValue: 'Choose the language used throughout the app.' },
              )}
            </p>
            <LanguagePicker />
          </section>

          <section
            className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('mono'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 2),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('settings.appearance', {}, { defaultValue: '// appearance' })}
            </h2>
            <p
              className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'common.toggleLightDark',
                {},
                { defaultValue: 'Toggle between light and dark mode.' },
              )}
            </p>
            <ThemeToggle />
          </section>
          <section
            className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('mono'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 4),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('settings.danger', {}, { defaultValue: '// danger zone' })}
            </h2>
            <p
              className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'settings.dangerCopy',
                {},
                {
                  defaultValue:
                    'Permanently delete all of the issues, alerts, projects, and audit history in this workspace. Your account stays.',
                },
              )}
            </p>
            {confirmingDelete ? (
              <div className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
                <p
                  className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
                  style={{ color: 'var(--color-severity-critical)' }}
                >
                  {t(
                    'settings.dangerConfirm',
                    {},
                    { defaultValue: 'This cannot be undone — confirm to wipe.' },
                  )}
                </p>
                <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                  <button
                    type="button"
                    data-testid="delete-workspace-confirm"
                    disabled={deletingWorkspace}
                    onClick={() => void deleteWorkspace()}
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.cornerRadius('md'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                    style={{
                      backgroundColor: 'var(--color-severity-critical)',
                      color: 'var(--color-on-error)',
                    }}
                  >
                    {deletingWorkspace
                      ? '…'
                      : t('settings.dangerYes', {}, { defaultValue: 'Yes, wipe it' })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.cornerRadius('md'),
                      cm.when({ on: 'hover' }).bgColor('white', 5),
                    )}
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirmingDelete(true)}
                type="button"
                data-testid="delete-workspace-open"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.minH({ px: 36 }),
                  cm.alignItems('center'),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('px', 4),
                  cm.cornerRadius('md'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).opacity(90),
                )}
                style={{
                  backgroundColor: 'var(--color-severity-critical-light)',
                  color: 'var(--color-severity-critical)',
                  border: '1px solid var(--color-severity-critical)',
                }}
              >
                {t('settings.deleteWorkspace', {}, { defaultValue: 'Delete workspace data' })}
              </button>
            )}
          </section>
        </aside>
      </section>
    </div>
  )
}

function FieldRow({
  label,
  value,
  mono = false,
  valueStyle,
  action,
  onAction,
  actionTestId,
}: {
  label: string
  value: string
  mono?: boolean
  valueStyle?: React.CSSProperties
  action?: string
  onAction?: () => void
  actionTestId?: string
}) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.display('flex'),
        cm.flexWrap('wrap'),
        cm.when({ from: 'md' }).flexWrap('nowrap'),
        cm.alignItems('center'),
        cm.columnGap(3),
        cm.rowGap(1),
      )}
    >
      <span
        className={cm.cn(
          cm.fontFamily('mono'),
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.w('full'),
          cm.when({ from: 'md' }).w(32),
          cm.flexShrink(0),
        )}
        style={{ color: 'var(--color-severity-muted)' }}
      >
        {label}
      </span>
      <span
        className={cm.cn(
          cm.minW(0),
          cm.flexFactor(1),
          cm.wordBreak('words'),
          mono ? cm.cn(cm.fontFamily('mono'), cm.textSize('sm')) : cm.textSize('sm'),
        )}
        style={{ color: 'var(--color-text)', ...(valueStyle ?? {}) }}
      >
        {value}
      </span>
      {action ? (
        <button
          type="button"
          data-testid={actionTestId}
          onClick={onAction}
          className={cm.cn(
            cm.sp('ml', 'auto'),
            cm.display('inline-flex'),
            cm.minH({ px: 36 }),
            cm.alignItems('center'),
            cm.sp('my', -2),
            cm.sp('px', 2),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).opacity(80),
          )}
          style={{ color: 'var(--color-text-code)' }}
        >
          {action}
        </button>
      ) : null}
    </div>
  )
}
