import { useParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PageRow, type PageRowEntry } from '../components/PageRow.js'

interface Badge {
  id: string
  label: string
  icon: string
  earnedAt: string
}

interface ProfileData {
  id: string
  name: string
  initials: string
  role: string
  bio: string
  joinedAt: string
  pagesAuthored: number
  pagesEdited: number
  commentsLeft: number
  badges: Badge[]
  recentContributions: PageRowEntry[]
  ownedPages: PageRowEntry[]
}

// TODO: replace with /api/users/:id once backend lands
const SAMPLE_PROFILE: ProfileData = {
  id: 'alex-lin',
  name: 'Alex Lin',
  initials: 'AL',
  role: 'Engineering · Owner',
  bio: 'Platform tech lead. Lives at the boundary of database and API. Writes the kind of architecture pages other engineers actually read.',
  joinedAt: 'Joined March 2024',
  pagesAuthored: 142,
  pagesEdited: 318,
  commentsLeft: 247,
  badges: [
    { id: 'b1', label: 'First page', icon: 'edit_note', earnedAt: 'Mar 2024' },
    { id: 'b2', label: '100 edits', icon: 'history_edu', earnedAt: 'Sep 2024' },
    { id: 'b3', label: 'Cairn keeper', icon: 'shield', earnedAt: 'Jan 2026' },
    { id: 'b4', label: 'Reviewer', icon: 'reviews', earnedAt: 'Apr 2026' },
  ],
  recentContributions: [
    {
      id: 'arch-overview',
      title: 'Architecture overview — 2026',
      breadcrumb: ['Engineering', 'Reference'],
      authorInitials: 'AL',
      lastEdited: '2 hours ago',
      status: 'published',
      icon: 'description',
    },
    {
      id: 'api-auth-guidelines',
      title: 'API Authentication Guidelines v2',
      breadcrumb: ['Engineering', 'Reference'],
      authorInitials: 'AL',
      lastEdited: '4 hours ago',
      status: 'published',
      icon: 'lock',
    },
    {
      id: 'frontend-adrs',
      title: 'Frontend Architecture Decision Records',
      breadcrumb: ['Engineering', 'Reference'],
      authorInitials: 'AL',
      lastEdited: 'Yesterday',
      status: 'published',
      icon: 'account_tree',
    },
    {
      id: 'rfc-template',
      title: 'RFC template — 0001',
      breadcrumb: ['Engineering', 'Templates'],
      authorInitials: 'AL',
      lastEdited: 'Yesterday',
      status: 'published',
      icon: 'article',
    },
    {
      id: 'oncall',
      title: 'Oncall handbook',
      breadcrumb: ['Engineering', 'Operations'],
      authorInitials: 'AL',
      lastEdited: 'Last week',
      status: 'published',
      icon: 'support_agent',
    },
  ],
  ownedPages: [
    {
      id: 'arch-overview',
      title: 'Architecture overview — 2026',
      breadcrumb: ['Engineering', 'Reference'],
      authorInitials: 'AL',
      lastEdited: '2 hours ago',
      status: 'published',
      icon: 'description',
    },
    {
      id: 'rfc-0014',
      title: 'RFC-0014 — Auth gateway sharding',
      breadcrumb: ['Engineering', 'RFCs'],
      authorInitials: 'AL',
      lastEdited: '3 days ago',
      status: 'draft',
      icon: 'policy',
    },
  ],
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  useParams<{ id: string }>()
  const profile = SAMPLE_PROFILE

  return (
    <div className={cm.stack(8)}>
      {/* Hero header */}
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius('2xl'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('secondary'),
          cm.textColor('white'),
        )}
      >
        <div
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('right', -16),
            cm.offset('top', -20),
            cm.h(64),
            cm.w(64),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.position('relative'),
            cm.zIndex(10),
            cm.flexWrap('wrap'),
          )}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(20),
              cm.w(20),
              cm.flexShrink(0),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
            )}
            aria-hidden="true"
          >
            {profile.initials}
          </span>
          <div className={cm.stack(1)}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 80),
              )}
            >
              {profile.role}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {profile.name}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('white', 85),
                cm.maxW('2xl'),
                cm.lineHeight('relaxed'),
              )}
            >
              {profile.bio}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('white', 70))}>
              {profile.joinedAt}
            </p>
          </div>
        </div>
      </div>

      {/* KPI triad */}
      <div className={cm.cn(cm.display('grid'), cm.gap(4), cm.when({ from: 'md' }).gridColumns(3))}>
        {[
          { key: 'pagesAuthored', label: 'Pages authored', value: profile.pagesAuthored },
          { key: 'pagesEdited', label: 'Pages edited', value: profile.pagesEdited },
          { key: 'commentsLeft', label: 'Comments left', value: profile.commentsLeft },
        ].map((k) => (
          <div
            key={k.key}
            className={cm.cn(
              cm.sp('p', 5),
              cm.accentCard({ tone: 'custom' }),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
            )}
            style={{ ['--mol-accent' as string]: 'var(--color-secondary)' }}
          >
            <p className={cm.accentCardLabel({ tone: 'custom' })}>
              {t(`profile.kpi.${k.key}`, {}, { defaultValue: k.label })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
              )}
            >
              {k.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {/* Badges */}
      <section className={cm.stack(3)}>
        <h2
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('profile.badges.title', {}, { defaultValue: 'Badges' })}
        </h2>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
          {profile.badges.map((b) => (
            <span
              key={b.id}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.h(9),
                cm.cornerRadius('full'),
                cm.bgColor('tertiary-container', 50),
                cm.textColor('on-tertiary-container'),
                cm.borderWidth(),
                cm.borderColor('tertiary', undefined, 30),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
                {b.icon}
              </span>
              {b.label}
              <span className={cm.cn(cm.textColor('on-surface-variant'))}>· {b.earnedAt}</span>
            </span>
          ))}
        </div>
      </section>

      {/* Two-column lists */}
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.when({ from: 'lg' }).flexDirection('row'),
          cm.when({ from: 'lg' }).alignItems('start'),
        )}
      >
        <section className={cm.cn(cm.stack(4), cm.flexFactor(1), cm.minW(0))}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('profile.recent.title', {}, { defaultValue: 'Recent contributions' })}
          </h2>
          <ul className={cm.stack(3)}>
            {profile.recentContributions.map((p) => (
              <li key={p.id}>
                <PageRow entry={p} />
              </li>
            ))}
          </ul>
        </section>
        <section className={cm.cn(cm.stack(4), cm.flexFactor(1), cm.minW(0))}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('profile.owned.title', {}, { defaultValue: 'Owned pages' })}
          </h2>
          <ul className={cm.stack(3)}>
            {profile.ownedPages.map((p) => (
              <li key={p.id}>
                <PageRow entry={p} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
