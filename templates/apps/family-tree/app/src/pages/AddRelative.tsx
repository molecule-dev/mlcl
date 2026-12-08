import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { EMPTY_PERSON_FORM, PersonForm, type PersonFormValue } from '../components/PersonForm.js'
import { displayName, formatFullDate, type Person, type RelativeRelation } from '../lib/people.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface RelationOption {
  key: RelativeRelation
  icon: string
  label: string
  help: string
}

const RELATIONS: RelationOption[] = [
  {
    key: 'parent',
    icon: 'family_restroom',
    label: 'Parent',
    help: 'The new person is a parent of {{name}} — {{name}} appears as their child automatically.',
  },
  {
    key: 'partner',
    icon: 'favorite',
    label: 'Partner',
    help: 'The new person is a partner (spouse) of {{name}} — one link, shown on both profiles.',
  },
  {
    key: 'child',
    icon: 'child_care',
    label: 'Child',
    help: 'The new person is a child of {{name}} — {{name}} appears as their parent automatically.',
  },
  {
    key: 'sibling',
    icon: 'group',
    label: 'Sibling',
    help: 'The new person shares {{name}}’s parents — half-siblings included when parents overlap.',
  },
]

export function AddRelative() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [anchor, setAnchor] = useState<Person | null>(null)
  const [relation, setRelation] = useState<RelativeRelation>('parent')
  const [form, setForm] = useState<PersonFormValue>(EMPTY_PERSON_FORM)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/people/${id}`)
      .then((res) => {
        if (cancelled) return
        const payload = unwrapSingle<Person>(res)
        if (!payload) {
          setError(t('personDetail.notFound', {}, { defaultValue: 'Person not found.' }))
        } else {
          setAnchor(payload)
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const onChange = (patch: Partial<PersonFormValue>) => setForm((f) => ({ ...f, ...patch }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!anchor) return
    setSaving(true)
    setError(null)
    try {
      const res = await http.post('/api/people', {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim() || undefined,
        maiden_name: form.maiden_name.trim() || undefined,
        gender: form.gender || undefined,
        birth_date: form.birth_date || undefined,
        birth_place: form.birth_place.trim() || undefined,
        death_date: form.death_date || undefined,
        death_place: form.death_place.trim() || undefined,
        notes: form.notes.trim() || undefined,
        relative: { personId: anchor.id, relation },
      })
      const created = unwrapSingle<Person>(res)
      track({
        name: 'person.created',
        properties: { person_id: created?.id, anchor_id: anchor.id, relation },
      })
      track({
        name: 'relationship.added',
        properties: { anchor_id: anchor.id, relative_id: created?.id, relation },
      })
      navigate(`/people/${anchor.id}`)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('addRelative.error', {}, { defaultValue: 'Could not add this relative.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div
        className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.sp('p', 8))}
        data-mol-id="page-add-relative"
      >
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      </div>
    )
  }

  if (error && !anchor) {
    return (
      <div
        className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.sp('p', 8))}
        data-mol-id="page-add-relative"
      >
        <Link
          to="/people"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.sp('mb', 3),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_back</span>
          {t('personDetail.back', {}, { defaultValue: 'All people' })}
        </Link>
        <p className={cm.cn(cm.sp('py', 8), cm.textColor('error'), cm.fontWeight('bold'))}>
          {error}
        </p>
      </div>
    )
  }

  const anchorName = anchor ? displayName(anchor) : ''

  // Live tapestry preview — what the thread will say once woven.
  const newPersonName = [form.first_name.trim(), form.last_name.trim()].filter(Boolean).join(' ')
  const relationWord = t(
    `addRelative.relation.${relation}.label`,
    {},
    {
      defaultValue: RELATIONS.find((r) => r.key === relation)?.label ?? relation,
    },
  )

  return (
    <div
      className={cm.cn(
        cm.maxW('2xl'),
        cm.mxAuto,
        cm.sp('p', 6),
        cm.when({ from: 'lg' }).sp('p', 8),
      )}
      data-mol-id="page-add-relative"
    >
      <Link
        to={anchor ? `/people/${anchor.id}` : '/people'}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('primary'),
          cm.when({ on: 'hover' }).textDecoration('underline'),
          cm.sp('mb', 3),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_back</span>
        {t('addRelative.back', { name: anchorName }, { defaultValue: 'Back to {{name}}' })}
      </Link>

      <h1
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.letterSpacing('tight'),
          cm.sp('mb', 1),
        )}
      >
        {t(
          'addRelative.title',
          { name: anchorName },
          { defaultValue: 'Weave a New Kinship Thread for {{name}}' },
        )}
      </h1>
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 6))}>
        {t(
          'addRelative.subtitle',
          {},
          {
            defaultValue:
              'Pick the relationship first — the link is created in both directions automatically.',
          },
        )}
      </p>

      <form onSubmit={handleSubmit} className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
        {/* Anchor identity card — the person this thread attaches to */}
        {anchor && (
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
            )}
            data-mol-id="add-relative-anchor"
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 2),
              )}
            >
              {t('addRelative.anchorLabel', {}, { defaultValue: 'The anchor of this thread' })}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
              <div
                className={cm.cn(
                  cm.w(11),
                  cm.h(11),
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                )}
                style={{
                  backgroundColor: 'var(--color-tree-root-bg)',
                  color: 'var(--color-tree-root)',
                }}
                aria-hidden="true"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}>
                  account_tree
                </span>
              </div>
              <div className={cm.minW(0)}>
                <h2
                  className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}
                  style={{ fontFamily: 'var(--mol-font-tree)' }}
                >
                  {anchorName}
                  {anchor.maiden_name ? ` (${anchor.maiden_name})` : ''}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                  )}
                >
                  {[
                    anchor.birth_date ? anchor.birth_date.slice(0, 4) : null,
                    anchor.death_date ? anchor.death_date.slice(0, 4) : null,
                  ]
                    .filter(Boolean)
                    .join(' – ') ||
                    formatFullDate(anchor.birth_date) ||
                    t('personDetail.datesUnknown', {}, { defaultValue: 'Dates unknown' })}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Relation picker — kinship assignment */}
        <fieldset
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
          data-mol-id="relation-picker"
        >
          <h3 className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.sp('mb', 4))}>
            {t(
              'addRelative.relationHeading',
              {},
              { defaultValue: 'Kinship & Consanguinity Assignment' },
            )}
          </h3>
          <div
            className={cm.cn(
              cm.grid({ gap: 'sm' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
            )}
          >
            {RELATIONS.map((r) => {
              const active = relation === r.key
              return (
                <label
                  key={r.key}
                  className={cm.cn(
                    cm.flex({ align: 'start', gap: 'sm' }),
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.cursor('pointer'),
                    cm.transition('all'),
                    active
                      ? cm.cn(
                          cm.borderColor('primary'),
                          cm.bgColor('primary', 5),
                          cm.ring(2),
                          cm.ringColor('primary', 20),
                        )
                      : cm.cn(
                          cm.borderColor('outline-variant', undefined, 40),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        ),
                  )}
                >
                  <input
                    type="radio"
                    name="relation"
                    value={r.key}
                    checked={active}
                    onChange={() => setRelation(r.key)}
                    className={cm.cn(cm.sp('mt', 1))}
                    data-mol-id={`relation-${r.key}`}
                  />
                  <span>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.fontWeight('semibold'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        aria-hidden="true"
                      >
                        {r.icon}
                      </span>
                      {t(`addRelative.relation.${r.key}.label`, {}, { defaultValue: r.label })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.display('block'),
                      )}
                    >
                      {t(
                        `addRelative.relation.${r.key}.help`,
                        { name: anchorName },
                        { defaultValue: r.help },
                      )}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        {/* Deduplication note — check the registry before weaving */}
        <section
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.bgColor('surface-container-lowest'),
          )}
          style={{ borderColor: 'var(--color-linen-border)' }}
          data-mol-id="add-relative-dedup"
        >
          <h3 className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.sp('mb', 1))}>
            {t(
              'addRelative.dedupTitle',
              {},
              { defaultValue: 'Sanctuary Registry & Deduplication' },
            )}
          </h3>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'addRelative.dedupBody',
              {},
              {
                defaultValue:
                  'Already in the ledger? Search the Ancestral Directory before creating a second record for the same soul.',
              },
            )}{' '}
            <Link
              to="/people"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.whiteSpace('nowrap'),
              )}
            >
              {t('addRelative.dedupLink', {}, { defaultValue: 'Open the directory' })}
            </Link>
          </p>
        </section>

        {/* Person fields */}
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
        >
          <PersonForm value={form} onChange={onChange} idPrefix="add-relative" variant="thread" />

          {error && (
            <div
              role="alert"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.sp('mt', 4),
                cm.textSize('sm'),
                cm.bgColor('error-container'),
                cm.textColor('on-error-container'),
                cm.cornerRadius('xl'),
              )}
            >
              {error}
            </div>
          )}

          <div className={cm.cn(cm.flex({ justify: 'end', gap: 'md' }), cm.sp('mt', 6))}>
            <Link
              to={anchor ? `/people/${anchor.id}` : '/people'}
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 50),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </Link>
            <button
              type="submit"
              disabled={saving || !anchor || !form.first_name.trim()}
              data-mol-id="add-relative-submit"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.textColor('white'),
                cm.cornerRadius('xl'),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              style={{ background: 'linear-gradient(135deg, #15803d, #65a30d)' }}
            >
              {saving
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('addRelative.submit', {}, { defaultValue: 'Add relative' })}
            </button>
          </div>
        </div>

        {/* Live tapestry preview */}
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
          data-mol-id="add-relative-preview"
        >
          <h3 className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.sp('mb', 2))}>
            {t('addRelative.previewTitle', {}, { defaultValue: 'Live Tapestry Preview' })}
          </h3>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {newPersonName
              ? t(
                  'addRelative.previewLine',
                  { name: newPersonName, relation: relationWord, anchor: anchorName },
                  { defaultValue: '{{name}} will be woven in as {{anchor}}’s {{relation}}.' },
                )
              : t(
                  'addRelative.previewEmpty',
                  {},
                  { defaultValue: 'Name the new person above to see the thread preview.' },
                )}
          </p>
        </section>
      </form>
    </div>
  )
}

export default AddRelative
