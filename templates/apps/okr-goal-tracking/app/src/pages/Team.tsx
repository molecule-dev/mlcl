import { useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useGet, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { ProgressRing } from '../components/ProgressRing.js'
import { type ObjectiveRow, toNumber } from '../lib/api.js'

interface TeamRow {
  id: string
  owner_id: string
  name: string
  parent_id: string | null
  lead_user_id: string | null
  created_at: string
  updated_at: string
}

export function Team() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const client = useHttpClient()

  const {
    data: teams,
    execute: refetchTeams,
    loading: teamsLoading,
    error: teamsError,
  } = useGet<TeamRow[]>('/api/teams', { immediate: true })
  const { data: objectives, execute: refetchObjectives } = useGet<ObjectiveRow[]>(
    '/api/objectives',
    { immediate: true },
  )

  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')

  const teamRows = teams ?? []
  // eslint-disable-next-line react-hooks/exhaustive-deps -- objectives ?? [] creates a new array reference each render; memos depend on stable identity from objectives
  const objectiveRows = objectives ?? []

  const overallProgress = useMemo(() => {
    if (objectiveRows.length === 0) return 0
    return Math.round(
      objectiveRows.reduce((sum, o) => sum + toNumber(o.progress), 0) / objectiveRows.length,
    )
  }, [objectiveRows])

  const objectivesByTeam = useMemo(() => {
    const map = new Map<string | null, ObjectiveRow[]>()
    for (const obj of objectiveRows) {
      const k = obj.team_id ?? null
      const arr = map.get(k) ?? []
      arr.push(obj)
      map.set(k, arr)
    }
    return map
  }, [objectiveRows])

  const handleCreate = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    setError(null)
    try {
      const created = await client.post<TeamRow>('/api/teams', { name: newName.trim() })
      // Domain event (fire-and-forget; no-ops without an analytics provider).
      track({ name: 'team.created', properties: { team_id: created.data?.id } })
      setNewName('')
      void refetchTeams()
      void refetchObjectives()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setCreating(false)
    }
  }

  const handleRename = async (team: TeamRow): Promise<void> => {
    setError(null)
    try {
      await client.patch<TeamRow>(`/api/teams/${team.id}`, { name: renameDraft.trim() })
      setRenamingId(null)
      setRenameDraft('')
      void refetchTeams()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  // Confirmation is handled inline by the two-step ConfirmButton (arm →
  // confirm) — no blocking window.confirm dialog.
  const handleDelete = async (team: TeamRow): Promise<void> => {
    setError(null)
    try {
      await client.delete(`/api/teams/${team.id}`)
      void refetchTeams()
      void refetchObjectives()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className={cm.cn(cm.stack(8))} data-testid="team-page">
      <header
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 8),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--color-nav-bg) 0%, var(--color-primary-hover) 60%, var(--color-secondary) 100%)',
        }}
      >
        <div
          aria-hidden
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('top', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('sky-400', 30),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'center', gap: 'lg' }),
            cm.position('relative'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div className={cm.cn(cm.stack(3), cm.maxW('xl'))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.22 }),
                cm.textColor('sky-200'),
              )}
            >
              {t('team.eyebrow', {}, { defaultValue: 'Workspace · Teams' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
                cm.textColor('white'),
              )}
            >
              {t('team.heading', {}, { defaultValue: 'Your teams' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('indigo-100'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'team.subheading',
                { teams: teamRows.length, objectives: objectiveRows.length },
                {
                  defaultValue:
                    '{{teams}} teams · {{objectives}} objectives. Group your OKRs by team to see roll-ups.',
                },
              )}
            </p>
          </div>
          <ProgressRing
            value={overallProgress}
            size={140}
            stroke={12}
            status={
              overallProgress >= 75 ? 'on-track' : overallProgress >= 50 ? 'at-risk' : 'behind'
            }
            label={t('team.progressLabel', {}, { defaultValue: 'Workspace progress' })}
            className={cm.textColor('white')}
          />
        </div>
      </header>

      <form
        onSubmit={handleCreate}
        data-testid="team-create-form"
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
          cm.flexWrap('wrap'),
        )}
      >
        <label
          htmlFor="new-team-name"
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('team.newTeamLabel', {}, { defaultValue: 'New team' })}
        </label>
        <input
          id="new-team-name"
          data-testid="team-name-input"
          type="text"
          required
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={t(
            'team.newTeamPlaceholder',
            {},
            { defaultValue: 'e.g. Customer Experience' },
          )}
          className={cm.cn(
            cm.flex1,
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-low'),
            cm.textColor('on-surface'),
            cm.ring(1),
            cm.ringColor('outline-variant'),
            cm.when({ on: 'focus' }).ringColor('indigo-600'),
            cm.when({ on: 'focus' }).outline('none'),
          )}
        />
        <button
          type="submit"
          disabled={creating || !newName.trim()}
          data-testid="team-create-submit"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {creating
            ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
            : t('team.create', {}, { defaultValue: 'Create team' })}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          data-testid="team-error"
          className={cm.cn(
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error-light'),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('red-200'),
          )}
        >
          {error}
        </p>
      )}

      {teamsLoading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('team.loading', {}, { defaultValue: 'Loading teams…' })}
        </p>
      ) : teamsError ? (
        <p
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error-light'),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('red-200'),
          )}
        >
          {t('team.loadError', {}, { defaultValue: 'Could not load teams.' })}
        </p>
      ) : teamRows.length === 0 ? (
        <div
          data-testid="team-empty"
          className={cm.cn(
            cm.sp('p', 8),
            cm.stack(2),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.textAlign('center'),
          )}
        >
          <h2
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {t('team.empty.heading', {}, { defaultValue: 'No teams yet' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'team.empty.body',
              {},
              {
                defaultValue:
                  'Create your first team above to organize objectives and track roll-ups.',
              },
            )}
          </p>
        </div>
      ) : (
        <section data-testid="team-list" className={cm.cn(cm.grid({ cols: 3, gap: 'lg' }))}>
          {teamRows.map((team) => {
            const teamObjs = objectivesByTeam.get(team.id) ?? []
            const teamProgress =
              teamObjs.length === 0
                ? 0
                : Math.round(
                    teamObjs.reduce((s, o) => s + toNumber(o.progress), 0) / teamObjs.length,
                  )
            const isRenaming = renamingId === team.id
            return (
              <article
                key={team.id}
                data-testid={`team-${team.id}`}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.stack(4),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('all'),
                  cm.duration(200),
                )}
              >
                <header
                  className={cm.cn(cm.flex({ align: 'start', justify: 'between', gap: 'sm' }))}
                >
                  {isRenaming ? (
                    <input
                      type="text"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => handleRename(team)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRename(team)
                        if (e.key === 'Escape') setRenamingId(null)
                      }}
                      data-testid={`team-rename-input-${team.id}`}
                      className={cm.cn(
                        cm.flex1,
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('lg'),
                        cm.bgColor('surface-container'),
                        cm.ring(1),
                        cm.ringColor('indigo-600'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'focus' }).outline('none'),
                      )}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(team.id)
                        setRenameDraft(team.name)
                      }}
                      data-testid={`team-name-${team.id}`}
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                        cm.textAlign('left'),
                        cm.flexFactor(1),
                        cm.when({ on: 'hover' }).textColor('indigo-700'),
                        cm.transition('colors'),
                      )}
                    >
                      {team.name}
                    </button>
                  )}
                  <ConfirmButton
                    data-mol-id={`team-delete-${team.id}`}
                    aria-label={t(
                      'team.deleteAria',
                      { name: team.name },
                      { defaultValue: 'Delete {{name}}' },
                    )}
                    label={
                      <span
                        aria-hidden
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                      >
                        delete
                      </span>
                    }
                    confirmLabel={t(
                      'team.confirmDelete',
                      { name: team.name },
                      { defaultValue: 'Delete team "{{name}}"? Objectives will be unlinked.' },
                    )}
                    onConfirm={() => handleDelete(team)}
                    disarmSeconds={6}
                    color="error"
                    variant="ghost"
                    className={cm.cn(cm.transition('colors'))}
                  />
                </header>
                <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}>
                  <div className={cm.cn(cm.stack(1))}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('team.objectivesLabel', {}, { defaultValue: 'Objectives' })}
                    </span>
                    <span
                      data-testid={`team-objective-count-${team.id}`}
                      className={cm.cn(
                        cm.textSize('xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        cm.textColor('on-surface'),
                      )}
                    >
                      {teamObjs.length}
                    </span>
                  </div>
                  <ProgressRing
                    value={teamProgress}
                    size={64}
                    stroke={6}
                    status={
                      teamProgress >= 75 ? 'on-track' : teamProgress >= 50 ? 'at-risk' : 'behind'
                    }
                  />
                </div>
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}

export default Team
