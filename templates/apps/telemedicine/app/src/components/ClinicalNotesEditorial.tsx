import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Patient {
  id: string
  name: string
  dob: string
  age: number
  sex: 'M' | 'F' | 'X'
  primary_concern: string
  last_visit: string | null
  next_visit: string | null
  flag: 'none' | 'urgent' | 'new' | 'overdue'
}

interface ClinicalNotesEditorialProps {
  patients: Patient[]
}

const FLAG_PILL: Record<Patient['flag'], { bg: string; label: string }> = {
  none: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    label: 'Active',
  },
  urgent: {
    get bg() {
      return getClassMap().cn(getClassMap().bgColor('error', 10), getClassMap().textColor('error'))
    },
    label: 'Urgent',
  },
  new: {
    get bg() {
      return getClassMap().cn(getClassMap().bgColor('info', 10), getClassMap().textColor('info'))
    },
    label: 'New',
  },
  overdue: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('warning', 10),
        getClassMap().textColor('warning'),
      )
    },
    label: 'Overdue',
  },
}

const FLAG_DOT: Record<Patient['flag'], string> = {
  get none() {
    return getClassMap().cn(
      getClassMap().bgColor('on-surface-variant'),
      getClassMap().textColor('surface'),
    )
  },
  get urgent() {
    return getClassMap().cn(getClassMap().bgColor('error'), getClassMap().textColor('on-error'))
  },
  get new() {
    return getClassMap().cn(getClassMap().bgColor('primary'), getClassMap().textColor('on-primary'))
  },
  get overdue() {
    return getClassMap().cn(getClassMap().bgColor('warning'), getClassMap().textColor('on-surface'))
  },
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/**
 * Editorial patient activity feed translated from CRM's
 * RecentActivities pattern. Avatar disk colored by flag tone (urgent/new/
 * overdue), bold name, age/sex meta, primary concern body, last/next-visit
 * meta strip in mono. Flag pill on the right.
 */
export function ClinicalNotesEditorial({ patients }: ClinicalNotesEditorialProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (patients.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 8),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('clinicalNotesEditorial.empty', {}, { defaultValue: 'No patients to show.' })}
      </p>
    )
  }

  return (
    <ul className={cm.spaceBetween(1, 'vertical')}>
      {patients.map((p) => {
        const initial = p.name.charAt(0).toUpperCase()
        const flag = FLAG_PILL[p.flag]
        return (
          <li key={p.id}>
            <Link
              to={`/patients`}
              className={cm.cn(
                cm.flex({ align: 'start', gap: 'md' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w(11),
                  cm.h(11),
                  cm.cornerRadius('full'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.flexShrink(0),
                  FLAG_DOT[p.flag],
                )}
                aria-hidden="true"
              >
                {initial}
              </div>
              <div className={cm.cn(cm.flex1, cm.minW(0))}>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('baseline'),
                    cm.gap(2),
                    cm.flexWrap('wrap'),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('extrabold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                    )}
                  >
                    {p.name}
                  </p>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {t(
                      'clinicalNotesEditorial.demo',
                      { age: p.age, sex: p.sex },
                      { defaultValue: '{{age}} {{sex}}' },
                    )}
                  </span>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineClamp(1),
                    cm.sp('mt', 0.5),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {p.primary_concern}
                </p>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('mt', 1.5),
                    cm.textSize({ px: 10 }),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  <span>
                    {t(
                      'clinicalNotesEditorial.lastVisit',
                      { date: fmtDate(p.last_visit) },
                      { defaultValue: 'Last {{date}}' },
                    )}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t(
                      'clinicalNotesEditorial.nextVisit',
                      { date: fmtDate(p.next_visit) },
                      { defaultValue: 'Next {{date}}' },
                    )}
                  </span>
                </div>
              </div>
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 9 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.flexShrink(0),
                  flag.bg,
                )}
              >
                {flag.label}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
