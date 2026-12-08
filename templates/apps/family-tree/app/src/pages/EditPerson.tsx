/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { EMPTY_PERSON_FORM, PersonForm, type PersonFormValue } from '../components/PersonForm.js'
import type { Person } from '../lib/people.js'
import { unwrapSingle } from '../lib/unwrap.js'

export function EditPerson() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [form, setForm, fillForm] = useForm<PersonFormValue>({
    defaultValues: EMPTY_PERSON_FORM as PersonFormValue,
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState()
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
          fillForm({
            first_name: payload.first_name ?? '',
            last_name: payload.last_name ?? '',
            maiden_name: payload.maiden_name ?? '',
            gender: payload.gender ?? '',
            birth_date: payload.birth_date ?? '',
            birth_place: payload.birth_place ?? '',
            death_date: payload.death_date ?? '',
            death_place: payload.death_place ?? '',
            notes: payload.notes ?? '',
          })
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
  }, [id, fillForm])

  const onChange = (patch: Partial<PersonFormValue>) => setForm((f) => ({ ...f, ...patch }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!id) return
    setSaving(true)
    setError(null)
    try {
      await http.put(`/api/people/${id}`, {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim() || null,
        maiden_name: form.maiden_name.trim() || null,
        gender: form.gender || null,
        birth_date: form.birth_date || null,
        birth_place: form.birth_place.trim() || null,
        death_date: form.death_date || null,
        death_place: form.death_place.trim() || null,
        notes: form.notes.trim() || null,
      })
      track({ name: 'person.updated', properties: { person_id: id } })
      navigate(`/people/${id}`)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('editPerson.error', {}, { defaultValue: 'Could not save changes.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  // Archival standards checklist — completeness of the record, live.
  const standards = useMemo(
    () => [
      {
        key: 'name',
        label: t('editPerson.standard.name', {}, { defaultValue: 'Full name recorded' }),
        met: form.first_name.trim().length > 0,
      },
      {
        key: 'birth',
        label: t('editPerson.standard.birth', {}, { defaultValue: 'Birth date set' }),
        met: form.birth_date.length > 0,
      },
      {
        key: 'birthPlace',
        label: t('editPerson.standard.birthPlace', {}, { defaultValue: 'Birth place set' }),
        met: form.birth_place.trim().length > 0,
      },
      {
        key: 'narrative',
        label: t(
          'editPerson.standard.narrative',
          {},
          { defaultValue: 'Archival narrative (notes) started' },
        ),
        met: form.notes.trim().length > 0,
      },
    ],
    [form, t],
  )

  if (loading) {
    return (
      <div
        className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.sp('p', 8))}
        data-mol-id="page-edit-person"
      >
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.maxW('2xl'),
        cm.mxAuto,
        cm.sp('p', 6),
        cm.when({ from: 'lg' }).sp('p', 8),
      )}
      data-mol-id="page-edit-person"
    >
      <Link
        to={id ? `/people/${id}` : '/people'}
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
        {t('editPerson.back', {}, { defaultValue: 'Back to profile' })}
      </Link>

      <h1
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.letterSpacing('tight'),
          cm.sp('mb', 1),
        )}
      >
        {t('editPerson.title', { name: form.first_name }, { defaultValue: 'Edit {{name}}' })}
      </h1>
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 6))}>
        {t(
          'editPerson.subtitle',
          {},
          {
            defaultValue:
              'Dates, places, and research notes. Relationships are managed from the profile.',
          },
        )}
      </p>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.sp('mb', 4),
            cm.textSize('sm'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
            cm.cornerRadius('xl'),
          )}
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <PersonForm
          value={form}
          onChange={onChange}
          idPrefix="edit-person"
          variant="ledger"
          betweenSections={
            <>
              {/* Kinship & Lineage Associations — wired from the profile */}
              <section className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                <h2
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'editPerson.section.kinship',
                    {},
                    { defaultValue: 'Kinship & Lineage Associations' },
                  )}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'editPerson.section.kinshipBody',
                    {},
                    {
                      defaultValue:
                        'Parents, partners, children, and siblings are linked from the profile — open it and use “Add relative”; every link is woven in both directions.',
                    },
                  )}
                </p>
              </section>

              {/* Keepsakes, Evidence & Biometric Media — notes today */}
              <section className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                <h2
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'editPerson.section.keepsakes',
                    {},
                    { defaultValue: 'Keepsakes, Evidence & Biometric Media' },
                  )}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'editPerson.section.keepsakesBody',
                    {},
                    {
                      defaultValue:
                        'Record sources and where original keepsakes are kept in the archival narrative below. The archive deliberately stores no biometric or DNA media.',
                    },
                  )}
                </p>
              </section>
            </>
          }
        />

        <div className={cm.cn(cm.flex({ justify: 'end', gap: 'md' }), cm.sp('mt', 6))}>
          <Link
            to={id ? `/people/${id}` : '/people'}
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
            disabled={saving || !form.first_name.trim() || !id}
            data-mol-id="edit-person-submit"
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
              : t('editPerson.submit', {}, { defaultValue: 'Save changes' })}
          </button>
        </div>
      </form>

      {/* Archival standards checklist — how complete is this record? */}
      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.sp('mt', 6),
        )}
        data-mol-id="edit-person-standards"
      >
        <h2
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 3),
          )}
        >
          {t('editPerson.standardsTitle', {}, { defaultValue: 'Archival Standards Checklist' })}
        </h2>
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {standards.map((s) => (
            <li
              key={s.key}
              className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.textSize('sm'))}
            >
              <span
                className={cm.cn(
                  cm.w(5),
                  cm.h(5),
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                )}
                style={{
                  backgroundColor: s.met
                    ? 'var(--color-tree-parent-bg)'
                    : 'var(--color-surface-container)',
                  color: s.met ? 'var(--color-tree-parent)' : 'var(--color-outline)',
                }}
                aria-hidden="true"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                  {s.met ? 'check' : 'radio_button_unchecked'}
                </span>
              </span>
              <span
                className={s.met ? cm.textColor('on-surface') : cm.textColor('on-surface-variant')}
              >
                {s.label}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export default EditPerson
