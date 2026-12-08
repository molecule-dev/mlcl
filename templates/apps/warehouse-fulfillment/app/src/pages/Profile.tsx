import { useEffect, useState } from 'react'

import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { FulfillmentKpiCard } from '../components/FulfillmentKpiCard.js'

interface UserBlob {
  id: string
  email?: string
  name?: string | null
  role?: string
  avatar?: string
  oauthData?: { profile?: { displayName?: string; role?: string; shift?: string } } | null
}

interface OrderStats {
  pending?: number
  picking?: number
  packed?: number
  shipped?: number
  cancelled?: number
  returned?: number
  rush?: number
  total?: number
}

interface InventoryStats {
  total: number
  units: number
  lowStock: number
  outOfStock: number
}

interface AchievementBadge {
  icon: string
  labelKey: string
  label: string
  tileClass: string
  locked?: boolean
}

// Operator badges rendered as gradient wrapper tiles (glyph sizing lives in
// the tile, never on the text). Muted tokens keep the locked badge readable
// in both themes without text opacity.
const ACHIEVEMENT_BADGES: AchievementBadge[] = [
  {
    icon: 'star',
    labelKey: 'profile.badge.tenKPicks',
    label: '10K picks',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().gradientDirection('br'),
        getClassMap().gradientFrom('warning'),
        getClassMap().gradientTo('error'),
        getClassMap().borderWidth(2),
        getClassMap().borderColor('surface'),
        getClassMap().shadow('sm'),
      )
    },
  },
  {
    icon: 'local_fire_department',
    labelKey: 'profile.badge.pickStreak',
    label: '100-day streak',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().gradientDirection('br'),
        getClassMap().gradientFrom('error'),
        getClassMap().gradientTo('error-active'),
        getClassMap().borderWidth(2),
        getClassMap().borderColor('surface'),
        getClassMap().shadow('sm'),
      )
    },
  },
  {
    icon: 'verified',
    labelKey: 'profile.badge.zeroErrorWeek',
    label: 'Zero-error week',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().gradientDirection('br'),
        getClassMap().gradientFrom('success'),
        getClassMap().gradientTo('success-active'),
        getClassMap().borderWidth(2),
        getClassMap().borderColor('surface'),
        getClassMap().shadow('sm'),
      )
    },
  },
  {
    icon: 'bolt',
    labelKey: 'profile.badge.speedDemon',
    label: 'Speed demon',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-hover'),
        getClassMap().borderWidth(2),
        getClassMap().borderColor('outline'),
      )
    },
    locked: true,
  },
  {
    icon: 'bedtime',
    labelKey: 'profile.badge.nightOwl',
    label: 'Night owl',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().bgColor('surface'),
        getClassMap().borderWidth(2),
        getClassMap().borderStyle('dashed'),
        getClassMap().borderColor('info'),
      )
    },
  },
  {
    icon: 'science',
    labelKey: 'profile.badge.hazmatCertified',
    label: 'Hazmat certified',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().gradientDirection('br'),
        getClassMap().gradientFrom('primary'),
        getClassMap().gradientTo('primary-dark'),
        getClassMap().borderWidth(2),
        getClassMap().borderColor('surface'),
        getClassMap().shadow('sm'),
      )
    },
  },
]

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const auth = useAuth<UserBlob>()
  const userId = auth.user?.id ?? null
  const fallbackName = auth.user?.name ?? auth.user?.email?.split('@')[0] ?? 'Floor lead'

  const [displayName, setDisplayName, fillDisplayName] = useForm<{ value: string }>({
    defaultValues: { value: fallbackName },
  }).asState('value')
  const [role, setRole, fillRole] = useForm<{ value: string }>({
    defaultValues: { value: 'Dock supervisor · Zone A' },
  }).asState('value')
  const [shift, setShift, fillShift] = useForm<{ value: string }>({
    defaultValues: { value: '06:00 — 14:00' },
  }).asState('value')
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [orderStats, setOrderStats] = useState<OrderStats | null>(null)
  const [invStats, setInvStats] = useState<InventoryStats | null>(null)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    async function load() {
      try {
        const [userRes, prefsRes, orderRes, invRes] = await Promise.all([
          http.get<{ props?: UserBlob }>(`/users/${userId}`),
          http
            .get<{ profile?: { displayName?: string; role?: string; shift?: string } }>(
              '/preferences',
            )
            .catch(() => null),
          http.get<OrderStats>(`/orders/stats/counts`).catch(() => null),
          http.get<InventoryStats>(`/inventory/stats`).catch(() => null),
        ])
        if (cancelled) return
        const blob = userRes.data?.props
        // Profile details live in the server-side preferences channel — the
        // platform user resource never returns `oauthData` on reads.
        const profile = prefsRes?.data?.profile ?? {}
        if (profile.displayName) fillDisplayName(profile.displayName)
        else if (blob?.name) fillDisplayName(blob.name)
        if (profile.role) fillRole(profile.role)
        if (profile.shift) fillShift(profile.shift)
        if (orderRes) setOrderStats(orderRes.data ?? null)
        if (invRes) setInvStats(invRes.data ?? null)
      } catch (_error) {
        if (!cancelled)
          setError(t('nav.couldNotLoadProfile', {}, { defaultValue: 'Could not load profile.' }))
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http, userId, t, fillDisplayName, fillRole, fillShift])

  async function save() {
    if (!userId) return
    setSaving(true)
    setError(null)
    try {
      await Promise.all([
        // Operator details persist server-side (oauthData reads never come
        // back); the display name also syncs to the user row so the shell
        // sidebar shows it.
        http.patch('/preferences', { profile: { displayName, role, shift } }),
        http.patch(`/users/${userId}`, { name: displayName }),
      ])
      setSavedAt(new Date())
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('common.couldNotSaveProfile', {}, { defaultValue: 'Could not save profile.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  const initial = displayName.slice(0, 1).toUpperCase()
  const fulfilled = Number(orderStats?.shipped ?? 0)
  const inFlight = Number(orderStats?.picking ?? 0) + Number(orderStats?.packed ?? 0)
  const totalOrders = Number(orderStats?.total ?? 0)
  const accuracyPct =
    totalOrders > 0
      ? Math.max(0, 100 - Math.round((Number(orderStats?.cancelled ?? 0) / totalOrders) * 100))
      : 100

  return (
    <div className={cm.stack(8)} data-testid="profile-page">
      <header
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md' }),
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.textColor('white'),
        )}
        style={{
          backgroundImage:
            'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-dark) 70%, var(--color-sidebar) 100%)',
        }}
      >
        <div
          className={cm.cn(
            cm.h(20),
            cm.w(20),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface', 15),
            cm.backdropBlur('md'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.fontWeight('extrabold'),
            cm.textSize('3xl'),
          )}
        >
          {initial}
        </div>
        <div className={cm.stack(1)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('white', 70),
            )}
          >
            {t('profile.eyebrow', {}, { defaultValue: 'Operator profile' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            data-testid="profile-name-display"
          >
            {displayName}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('white', 80))}
            data-testid="profile-role-display"
          >
            {role}
          </p>
          {auth.user?.email && (
            <p
              className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.textColor('white', 60))}
              data-testid="profile-email-display"
            >
              {auth.user.email}
            </p>
          )}
        </div>
      </header>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'sm' }).gridColumns(4),
          cm.gap(4),
        )}
        data-testid="profile-kpis"
      >
        <FulfillmentKpiCard
          label={t('profile.kpis.fulfilled', {}, { defaultValue: 'Orders fulfilled' })}
          value={String(fulfilled)}
          tone="picking"
          icon="inventory_2"
        />
        <FulfillmentKpiCard
          label={t('profile.kpis.inFlight', {}, { defaultValue: 'In-flight orders' })}
          value={String(inFlight)}
          tone="primary"
          icon="speed"
        />
        <FulfillmentKpiCard
          label={t('profile.kpis.accuracy', {}, { defaultValue: 'Order accuracy' })}
          value={`${accuracyPct}%`}
          tone="success"
          icon="verified"
        />
        <FulfillmentKpiCard
          label={t('profile.kpis.skus', {}, { defaultValue: 'SKUs managed' })}
          value={String(invStats?.total ?? 0)}
          tone="info"
          icon="qr_code_2"
        />
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.stack(4),
        )}
        data-testid="profile-achievements"
      >
        <h2
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 20 }),
              cm.textColor('on-surface-variant'),
            )}
            data-icon="military_tech"
          >
            military_tech
          </span>
          {t('profile.achievements.title', {}, { defaultValue: 'Achievements' })}
        </h2>
        <div
          className={cm.cn(cm.display('grid'), cm.gridColumns(3), cm.columnGap(4), cm.rowGap(6))}
        >
          {ACHIEVEMENT_BADGES.map((badge) => (
            <div
              key={badge.labelKey}
              className={cm.cn(cm.stack(2), cm.alignItems('center'), cm.textAlign('center'))}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.position('relative'),
                  cm.h(14),
                  cm.w(14),
                  cm.flexShrink(0),
                  cm.cornerRadius('full'),
                  badge.tileClass,
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 26 }),
                    badge.locked ? cm.textColor('on-surface-variant') : cm.textColor('white'),
                  )}
                  data-icon={badge.icon}
                >
                  {badge.icon}
                </span>
                {badge.locked && (
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.position('absolute'),
                      cm.offset('bottom', -1),
                      cm.offset('right', -1),
                      cm.h(5),
                      cm.w(5),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface'),
                      cm.bgColor('on-surface-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 10 }),
                        cm.textColor('surface'),
                      )}
                      data-icon="lock"
                    >
                      lock
                    </span>
                  </span>
                )}
              </div>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.lineHeight('tight'),
                  badge.locked ? cm.textColor('on-surface-variant') : cm.textColor('on-surface'),
                )}
              >
                {t(badge.labelKey, {}, { defaultValue: badge.label })}
              </span>
            </div>
          ))}
        </div>
      </section>

      <article
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.stack(4),
        )}
        data-testid="profile-form"
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('profile.editTitle', {}, { defaultValue: 'Operator details' })}
        </h2>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(3),
            cm.gap(4),
          )}
        >
          <label className={cm.stack(2)}>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.displayName', {}, { defaultValue: 'Display name' })}
            </span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              data-testid="profile-name"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            />
          </label>
          <label className={cm.stack(2)}>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.role', {}, { defaultValue: 'Role' })}
            </span>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              data-testid="profile-role"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            />
          </label>
          <label className={cm.stack(2)}>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('profile.field.shift', {}, { defaultValue: 'Shift window' })}
            </span>
            <input
              type="text"
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              data-testid="profile-shift"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
              )}
            />
          </label>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
          <button
            type="button"
            onClick={save}
            disabled={saving || !userId}
            data-testid="profile-save"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).opacity(95),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {saving
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('common.saveProfile', {}, { defaultValue: 'Save profile' })}
          </button>
          {savedAt && (
            <span
              className={cm.cn(cm.textSize('xs'), cm.textColor('stock-in'))}
              data-testid="profile-saved"
            >
              {t(
                'common.savedAt',
                { time: savedAt.toLocaleTimeString() },
                { defaultValue: 'Saved at {{time}}' },
              )}
            </span>
          )}
          {error && (
            <span
              className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}
              data-testid="profile-error"
            >
              {error}
            </span>
          )}
        </div>
      </article>
    </div>
  )
}

export default Profile
