import { useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { EmailTemplate, TemplateCategory } from '../components/TemplateLibraryGrid.js'
import { TemplateLibraryGrid } from '../components/TemplateLibraryGrid.js'

interface TemplateRow {
  id: string
  name: string
  description: string
  subject: string
  body: string
  category: string
  variables?: unknown
  created_at?: string
  updated_at?: string
}

const CATEGORIES: ReadonlyArray<{ key: 'all' | TemplateCategory; defaultLabel: string }> = [
  { key: 'all', defaultLabel: 'All templates' },
  { key: 'sales', defaultLabel: 'Sales' },
  { key: 'recruiting', defaultLabel: 'Recruiting' },
  { key: 'executive', defaultLabel: 'Executive' },
  { key: 'follow_up', defaultLabel: 'Follow-ups' },
  { key: 'apology', defaultLabel: 'Apologies' },
  { key: 'announcement', defaultLabel: 'Announcements' },
]

const ACCENT_FOR_CATEGORY: Record<string, 'primary' | 'secondary' | 'tertiary'> = {
  sales: 'primary',
  recruiting: 'secondary',
  executive: 'tertiary',
  follow_up: 'primary',
  apology: 'tertiary',
  announcement: 'secondary',
  general: 'primary',
}

function rowToCard(row: TemplateRow): EmailTemplate {
  const category = (row.category as TemplateCategory) ?? 'sales'
  return {
    id: row.id,
    name: row.name,
    category,
    preview: row.description || row.subject || '',
    usage_count: 0,
    accent: ACCENT_FOR_CATEGORY[row.category] ?? 'primary',
  }
}

interface TemplateFormValues {
  name: string
  category: TemplateCategory
  description: string
  subject: string
  body: string
}

const EMPTY_FORM: TemplateFormValues = {
  name: '',
  category: 'sales',
  description: '',
  subject: '',
  body: '',
}

// The three starter patterns from the design, offered when the library is
// still empty. "Use" opens the create form prefilled — the template only
// exists once the user saves it through the normal POST /templates flow.
const STARTER_TEMPLATES: ReadonlyArray<{
  key: 'cold-outreach' | 'senior-sourcing' | 'quarterly-review'
  defaultName: string
  category: TemplateCategory
  defaultDescription: string
  defaultSubject: string
  defaultBody: string
  icon: string
}> = [
  {
    key: 'cold-outreach',
    defaultName: 'Cold Outreach — Tech Decision Makers',
    category: 'sales',
    defaultDescription: 'First touch to a technical buyer — lead with their stack, not your pitch.',
    defaultSubject: 'A quick idea for the {{company}} platform team',
    defaultBody:
      'Hi {{recipient}},\n\nI noticed {{company}} is scaling its platform work this quarter. Teams in the same spot usually hit two walls: review latency and on-call burnout.\n\nWe built something that addresses both — happy to send a two-paragraph summary, or a 15-minute walkthrough if easier.\n\nEither way, have a great week,\n{{sender}}',
    icon: 'outbound',
  },
  {
    key: 'senior-sourcing',
    defaultName: 'Senior Eng Candidate Sourcing',
    category: 'recruiting',
    defaultDescription: 'Sourcing note for senior engineers — specific, respectful of their time.',
    defaultSubject: 'Your work on {{project}} caught my eye',
    defaultBody:
      'Hi {{recipient}},\n\nYour post about {{project}} made the rounds with our team — the debugging breakdown alone was worth the read.\n\nWe are hiring a senior engineer to own {{area}}, and I would love 20 minutes to hear what you are excited about next. No recruiter script, just a conversation.\n\n— {{sender}}',
    icon: 'person_search',
  },
  {
    key: 'quarterly-review',
    defaultName: 'Quarterly Review Summary',
    category: 'executive',
    defaultDescription: 'Executive-ready quarterly recap — outcomes first, detail on request.',
    defaultSubject: 'Q{{quarter}} in review: wins, misses, and the next bet',
    defaultBody:
      "Team,\n\nThe quarter closed with three outcomes worth naming:\n\n1. {{win1}}\n2. {{win2}}\n3. {{win3}}\n\nWhat we missed: {{miss}} — and what we are changing as a result.\n\nThe full deck is attached; bring questions to Thursday's review.\n\n{{sender}}",
    icon: 'summarize',
  },
]

export function Templates() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [activeCategory, setActiveCategory] = useState<'all' | TemplateCategory>('all')
  const [query, setQuery] = useState('')

  const [templates, setTemplates] = useState<TemplateRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<TemplateFormValues>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  const refresh = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const response = await http.get<TemplateRow[] | { data: TemplateRow[] }>('/templates')
      const rows = Array.isArray(response.data) ? response.data : (response.data.data ?? [])
      setTemplates(rows)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load templates')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const filtered = useMemo(() => {
    return templates.filter((tmpl) => {
      if (activeCategory !== 'all' && tmpl.category !== activeCategory) return false
      if (query) {
        const q = query.toLowerCase()
        const haystack = `${tmpl.name} ${tmpl.description} ${tmpl.subject}`.toLowerCase()
        return haystack.includes(q)
      }
      return true
    })
  }, [activeCategory, query, templates])

  const cards = useMemo(() => filtered.map(rowToCard), [filtered])

  const openNewForm = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setSaveError(null)
    setFormOpen(true)
  }

  const openStarterForm = (starter: (typeof STARTER_TEMPLATES)[number]) => {
    setEditingId(null)
    setForm({
      name: t(`templates.starter.${starter.key}.name`, {}, { defaultValue: starter.defaultName }),
      category: starter.category,
      description: t(
        `templates.starter.${starter.key}.description`,
        {},
        { defaultValue: starter.defaultDescription },
      ),
      subject: t(
        `templates.starter.${starter.key}.subject`,
        {},
        { defaultValue: starter.defaultSubject },
      ),
      body: t(`templates.starter.${starter.key}.body`, {}, { defaultValue: starter.defaultBody }),
    })
    setSaveError(null)
    setFormOpen(true)
  }

  const openEditForm = (template: EmailTemplate) => {
    const row = templates.find((t) => t.id === template.id)
    if (!row) return
    setEditingId(row.id)
    setForm({
      name: row.name,
      category: (row.category as TemplateCategory) ?? 'sales',
      description: row.description ?? '',
      subject: row.subject ?? '',
      body: row.body ?? '',
    })
    setSaveError(null)
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setSaveError(null)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setSaveError(t('templates.nameRequired', {}, { defaultValue: 'Template name is required.' }))
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      if (editingId) {
        await http.put(`/templates/${editingId}`, {
          name: form.name,
          category: form.category,
          description: form.description,
          subject: form.subject,
          body: form.body,
        })
        void track({
          name: 'template.updated',
          properties: { template_id: editingId, category: form.category },
        })
      } else {
        await http.post('/templates', {
          name: form.name,
          category: form.category,
          description: form.description,
          subject: form.subject,
          body: form.body,
        })
        void track({
          name: 'template.created',
          properties: { category: form.category },
        })
      }
      closeForm()
      await refresh()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    setSaving(true)
    try {
      await http.delete(`/templates/${id}`)
      void track({ name: 'template.deleted', properties: { template_id: id } })
      setDeleteConfirmId(null)
      closeForm()
      await refresh()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Delete failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      data-mol-id="templates-page"
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.when({ from: 'md' }).sp('py', 8),
        cm.maxW('7xl'),
        cm.sp('mx', 'auto'),
        cm.stack(8),
      )}
    >
      <header className={cm.flex({ align: 'start', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {t('templates.heading', {}, { defaultValue: 'Template library' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'templates.subheading',
              {},
              { defaultValue: 'Battle-tested patterns for the messages that matter.' },
            )}
          </p>
        </div>
        <button
          type="button"
          data-mol-id="templates-new"
          onClick={openNewForm}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.textColor('white'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).shadow('md'),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 70%, #a78bfa))',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add
          </span>
          {t('templates.newTemplate', {}, { defaultValue: 'New template' })}
        </button>
      </header>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' }),
          cm.sp('p', 4),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', wrap: 'wrap', gap: 'xs' }))}>
          {CATEGORIES.map((cat) => {
            const active = cat.key === activeCategory
            return (
              <button
                key={cat.key}
                type="button"
                data-mol-id={`templates-filter-${cat.key}`}
                onClick={() => setActiveCategory(cat.key)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  active
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('white'))
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                {t(`templates.category.${cat.key}`, {}, { defaultValue: cat.defaultLabel })}
              </button>
            )
          })}
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.minW({ px: 260 }),
            cm.flexFactor(1),
            cm.maxW('md'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            data-mol-id="templates-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('templates.search', {}, { defaultValue: 'Search templates' })}
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.flexFactor(1),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.outline('none'),
              cm.when({ on: 'focus' }).ring(0),
            )}
          />
        </div>
      </div>

      {loading ? (
        <p
          data-mol-id="templates-loading"
          className={cm.cn(cm.textCenter, cm.sp('py', 6), cm.textColor('on-surface-variant'))}
        >
          {t('nav.loadingTemplates', {}, { defaultValue: 'Loading templates…' })}
        </p>
      ) : loadError ? (
        <p
          data-mol-id="templates-error"
          role="alert"
          className={cm.cn(cm.textCenter, cm.sp('py', 6), cm.textColor('on-error'))}
        >
          {loadError}
        </p>
      ) : cards.length === 0 ? (
        !query && activeCategory === 'all' ? (
          <section data-mol-id="templates-starters" className={cm.cn(cm.stack(4))}>
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('templates.starterHeading', {}, { defaultValue: 'Starter patterns' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 1),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'templates.starterSubheading',
                  {},
                  {
                    defaultValue:
                      'Proven structures from the design library — open one, edit, and save it as your own.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ gap: 'md' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(3),
              )}
            >
              {STARTER_TEMPLATES.map((starter) => (
                <article
                  key={starter.key}
                  data-mol-id={`templates-starter-${starter.key}`}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.flex({ direction: 'col' }),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.roundedFull,
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('mb', 4),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      {starter.icon}
                    </span>
                  </span>
                  <h3 className={cm.cn(cm.fontWeight('bold'), cm.lineHeight('snug'))}>
                    {t(
                      `templates.starter.${starter.key}.name`,
                      {},
                      { defaultValue: starter.defaultName },
                    )}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 2),
                      cm.flexFactor(1),
                    )}
                  >
                    {t(
                      `templates.starter.${starter.key}.description`,
                      {},
                      { defaultValue: starter.defaultDescription },
                    )}
                  </p>
                  <button
                    type="button"
                    data-mol-id={`templates-starter-use-${starter.key}`}
                    onClick={() => openStarterForm(starter)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.sp('mt', 4),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.roundedFull,
                      cm.alignSelf('start'),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).bgColor('primary', 20),
                      cm.transition('colors'),
                    )}
                  >
                    {t('templates.starterUse', {}, { defaultValue: 'Use' })}
                  </button>
                </article>
              ))}
            </div>
          </section>
        ) : (
          <div
            data-mol-id="templates-empty"
            className={cm.cn(
              cm.sp('p', 8),
              cm.textCenter,
              cm.cornerRadius('2xl'),
              cm.borderWidth(2),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 60),
              cm.textColor('on-surface-variant'),
            )}
          >
            <p className={cm.cn(cm.textSize('sm'))}>
              {t('templates.noResults', {}, { defaultValue: 'No templates match your filters.' })}
            </p>
          </div>
        )
      ) : (
        <TemplateLibraryGrid templates={cards} onSelect={openEditForm} />
      )}

      {formOpen && (
        <div
          data-mol-id="templates-modal"
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.bgColor('foreground', 40),
            cm.backdropBlur('sm'),
          )}
          role="dialog"
          aria-modal="true"
        >
          <form
            data-mol-id="templates-form"
            onSubmit={handleSave}
            className={cm.cn(
              cm.sp('p', 6),
              cm.w('full'),
              cm.maxW('xl'),
              cm.sp('mx', 4),
              cm.maxH({ vh: 92 }),
              cm.overflow('auto', 'y'),
              cm.bgColor('surface'),
              cm.cornerRadius('2xl'),
              cm.shadow('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.flex({ direction: 'col', gap: 'md' }),
            )}
          >
            <header className={cm.flex({ align: 'center', justify: 'between' })}>
              <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
                {editingId
                  ? t('templates.editHeading', {}, { defaultValue: 'Edit template' })
                  : t('templates.createHeading', {}, { defaultValue: 'New template' })}
              </h2>
              <button
                type="button"
                data-mol-id="templates-form-close"
                onClick={closeForm}
                aria-label={t('common.close', {}, { defaultValue: 'Close' })}
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                  close
                </span>
              </button>
            </header>

            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('form.name', {}, { defaultValue: 'Name' })}
              <input
                type="text"
                data-mol-id="templates-form-name"
                name="name"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                required
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.sp('mt', 1),
                  cm.w('full'),
                  cm.textSize('base'),
                  cm.fontWeight('normal'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-low'),
                  cm.outline('none'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.textTransform('normal'),
                  cm.letterSpacing('normal'),
                )}
              />
            </label>

            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('form.category', {}, { defaultValue: 'Category' })}
              <select
                data-mol-id="templates-form-category"
                name="category"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value as TemplateCategory }))
                }
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.sp('mt', 1),
                  cm.w('full'),
                  cm.textSize('base'),
                  cm.fontWeight('normal'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-low'),
                  cm.outline('none'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.textTransform('normal'),
                  cm.letterSpacing('normal'),
                )}
              >
                {CATEGORIES.filter((c) => c.key !== 'all').map((c) => (
                  <option key={c.key} value={c.key}>
                    {t(`templates.category.${c.key}`, {}, { defaultValue: c.defaultLabel })}
                  </option>
                ))}
              </select>
            </label>

            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('templates.field.description', {}, { defaultValue: 'Description' })}
              <input
                type="text"
                data-mol-id="templates-form-description"
                name="description"
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.sp('mt', 1),
                  cm.w('full'),
                  cm.textSize('base'),
                  cm.fontWeight('normal'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-low'),
                  cm.outline('none'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.textTransform('normal'),
                  cm.letterSpacing('normal'),
                )}
              />
            </label>

            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('templates.field.subject', {}, { defaultValue: 'Subject' })}
              <input
                type="text"
                data-mol-id="templates-form-subject"
                name="subject"
                value={form.subject}
                onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.sp('mt', 1),
                  cm.w('full'),
                  cm.textSize('base'),
                  cm.fontWeight('normal'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-low'),
                  cm.outline('none'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.textTransform('normal'),
                  cm.letterSpacing('normal'),
                )}
              />
            </label>

            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('templates.field.body', {}, { defaultValue: 'Body' })}
              <textarea
                data-mol-id="templates-form-body"
                name="body"
                value={form.body}
                onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
                rows={6}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.sp('mt', 1),
                  cm.w('full'),
                  cm.textSize('base'),
                  cm.fontWeight('normal'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-low'),
                  cm.outline('none'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.textTransform('normal'),
                  cm.letterSpacing('normal'),
                )}
              />
            </label>

            {saveError && (
              <p
                data-mol-id="templates-form-error"
                role="alert"
                className={cm.cn(cm.textSize('sm'), cm.textColor('on-error'))}
              >
                {saveError}
              </p>
            )}

            <footer className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}>
              <div className={cm.flex({ gap: 'sm' })}>
                <button
                  type="submit"
                  data-mol-id="templates-form-save"
                  disabled={saving}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.textColor('white'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 70%, #a78bfa))',
                  }}
                >
                  {saving
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('templates.save', {}, { defaultValue: 'Save template' })}
                </button>
                <button
                  type="button"
                  data-mol-id="templates-form-cancel"
                  onClick={closeForm}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                </button>
              </div>
              {editingId && (
                <button
                  type="button"
                  data-mol-id="templates-form-delete"
                  onClick={() => setDeleteConfirmId(editingId)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.textColor('on-error'),
                    cm.when({ on: 'hover' }).bgColor('error-container', 40),
                  )}
                >
                  {t('common.delete', {}, { defaultValue: 'Delete' })}
                </button>
              )}
            </footer>
          </form>
        </div>
      )}

      {deleteConfirmId && (
        <div
          data-mol-id="templates-delete-confirm"
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(60),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.bgColor('foreground', 50),
            cm.backdropBlur('sm'),
          )}
          role="dialog"
          aria-modal="true"
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.w('full'),
              cm.maxW('sm'),
              cm.sp('mx', 4),
              cm.bgColor('surface'),
              cm.cornerRadius('2xl'),
              cm.shadow('xl'),
              cm.flex({ direction: 'col', gap: 'md' }),
            )}
          >
            <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
              {t('templates.confirmDelete', {}, { defaultValue: 'Delete this template?' })}
            </h3>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('templates.confirmDeleteBody', {}, { defaultValue: 'This cannot be undone.' })}
            </p>
            <div className={cm.flex({ gap: 'sm', justify: 'end' })}>
              <button
                type="button"
                data-mol-id="templates-delete-cancel"
                onClick={() => setDeleteConfirmId(null)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
              <button
                type="button"
                data-mol-id="templates-delete-confirm-button"
                onClick={() => void handleDelete(deleteConfirmId)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('error'),
                  cm.textColor('on-error'),
                )}
              >
                {t('common.delete', {}, { defaultValue: 'Delete' })}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Templates
export { Templates as TemplatesPage }
