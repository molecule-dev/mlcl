import { useCallback, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { t } from '@molecule/app-i18n'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { ACCENT_COLOR } from '../branding.js'
import { PageHeader } from '../components/PageHeader.js'
import { useFetchList } from '../lib/use-fetch.js'

interface ApiDeviceRow {
  id: string
  userId: string
  name: string | null
  pushPlatform: string | null
  hasPushSubscription: boolean | null
  isCurrent?: boolean
  createdAt: string
  updatedAt: string
}

interface DeviceItem {
  id: string
  name: string
  os: string
  icon: string
  lastActive: string
  status: 'online' | 'offline' | 'syncing'
  current: boolean
}

const STATUS_TINT: Record<DeviceItem['status'], { bg: string; fg: string; label: string }> = {
  online: {
    bg: 'var(--color-device-online-bg)',
    fg: 'var(--color-device-online-fg)',
    label: 'Online',
  },
  syncing: {
    bg: 'var(--color-device-syncing-bg)',
    fg: 'var(--color-device-syncing-fg)',
    label: 'Syncing',
  },
  offline: {
    bg: 'var(--color-device-offline-bg)',
    fg: 'var(--color-device-offline-fg)',
    label: 'Offline',
  },
}

function adapt(row: ApiDeviceRow): DeviceItem {
  const updated = new Date(row.updatedAt).getTime()
  const ageMin = Math.max(0, (Date.now() - updated) / 60000)
  const status: DeviceItem['status'] = ageMin < 5 ? 'online' : ageMin < 60 ? 'syncing' : 'offline'
  const lastActive = row.isCurrent
    ? t('time.activeNow', {}, { defaultValue: 'Active now' })
    : ageMin < 1
      ? t('time.justNow', {}, { defaultValue: 'Just now' })
      : ageMin < 60
        ? t(
            'devices.syncedMinutesAgo',
            { count: Math.round(ageMin) },
            { defaultValue: 'Synced {{count}}m ago' },
          )
        : ageMin < 1440
          ? t(
              'devices.syncedHoursAgo',
              { count: Math.round(ageMin / 60) },
              { defaultValue: 'Synced {{count}}h ago' },
            )
          : t(
              'devices.lastSeen',
              { date: new Date(row.updatedAt).toLocaleDateString() },
              { defaultValue: 'Last seen {{date}}' },
            )

  const platform = (row.pushPlatform || '').toLowerCase()
  const icon =
    platform.includes('ios') || platform.includes('iphone')
      ? 'smartphone'
      : platform.includes('android')
        ? 'phone_android'
        : platform.includes('windows')
          ? 'desktop_windows'
          : platform.includes('mac')
            ? 'laptop_mac'
            : 'web'

  return {
    id: row.id,
    name: row.name || t('devices.unknownDevice', {}, { defaultValue: 'Unknown device' }),
    os: row.pushPlatform || 'Web',
    icon,
    lastActive,
    status,
    current: !!row.isCurrent,
  }
}

export function Devices() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const adaptCb = useCallback(adapt, [])
  const devices = useFetchList<ApiDeviceRow, DeviceItem>('/api/devices', adaptCb)
  const [actionError, setActionError] = useState<string | null>(null)

  const handleRevoke = useCallback(
    async (id: string) => {
      setActionError(null)
      try {
        await http.delete(`/api/devices/${id}`)
        void track({ name: 'device.revoked', properties: { device_id: id } })
        await devices.refetch()
      } catch (err) {
        setActionError(
          (err instanceof Error && err.message) ||
            t('devices.revokeError', {}, { defaultValue: 'Could not sign out the device.' }),
        )
      }
    },
    [http, devices, t],
  )

  const total = devices.data.length

  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.when({ from: 'md' }).sp('p', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <PageHeader
        eyebrow={t('devices.eyebrow', {}, { defaultValue: 'Sync' })}
        heading={t('devices.heading', {}, { defaultValue: 'Connected devices' })}
        description={t(
          'devices.description',
          {},
          {
            defaultValue:
              'Every device signed into your account, with sync status and last activity. Sign out a device to revoke its session.',
          },
        )}
      />

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md' }),
          cm.sp('p', 4),
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <span
          aria-hidden="true"
          className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
          style={{ color: ACCENT_COLOR }}
        >
          cloud_done
        </span>
        <div className={cm.cn(cm.flexFactor(1))}>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('devices.statusHeading', {}, { defaultValue: 'Sync status' })}
          </p>
          <p
            className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
            data-mol-id="devices-summary"
          >
            {t(
              'devices.statusBody',
              { count: total },
              {
                defaultValue: '{{count}} active device(s)',
              },
            )}
          </p>
        </div>
      </div>

      {devices.loading && devices.data.length === 0 && (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('devices.loading', {}, { defaultValue: 'Loading devices…' })}
        </p>
      )}

      {devices.error && devices.data.length === 0 && (
        <LoadErrorBanner
          message={t('devices.loadError', {}, { defaultValue: 'Devices could not be loaded.' })}
          detail={devices.error}
          onRetry={devices.refetch}
          retryLabel={t('common.retry', {}, { defaultValue: 'Retry' })}
          retryMolId="devices-retry"
        />
      )}

      {actionError && (
        <p
          role="alert"
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.cornerRadius('md'),
            cm.bgColor('error-container', 30),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
            cm.wordBreak('words'),
          )}
        >
          {actionError}
        </p>
      )}

      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))} data-mol-id="devices-list">
        {devices.data.map((device) => {
          const tint = STATUS_TINT[device.status]
          return (
            <div
              key={device.id}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                cm.transition('colors'),
                cm.flexWrap('wrap'),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('3xl'),
                  cm.textColor('on-surface-variant'),
                  cm.flexShrink(0),
                )}
              >
                {device.icon}
              </span>
              <div className={cm.cn(cm.flexFactor(1), cm.minW({ px: 160 }))}>
                <div
                  className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                      cm.maxW('full'),
                    )}
                  >
                    {device.name}
                  </p>
                  {device.current && (
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.sp('px', 2),
                        cm.cornerRadius('full'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.fontFamily('mono'),
                        cm.maxW('full'),
                        cm.textTruncate,
                      )}
                      style={{
                        backgroundColor: 'var(--color-primary-fixed)',
                        color: 'var(--color-primary)',
                      }}
                    >
                      {t('devices.thisDevice', {}, { defaultValue: 'This device' })}
                    </span>
                  )}
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.fontFamily('mono'),
                    cm.sp('mt', 0.5),
                  )}
                >
                  {device.os}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 1),
                  )}
                >
                  {device.lastActive}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.flexShrink(0),
                  cm.flexDirection('col'),
                  cm.alignItems('end'),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.when({ from: 'sm' }).alignItems('center'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontFamily('mono'),
                  )}
                  style={{ backgroundColor: tint.bg, color: tint.fg }}
                >
                  {t(`devices.status.${device.status}`, {}, { defaultValue: tint.label })}
                </span>
                {!device.current && (
                  <button
                    onClick={() => void handleRevoke(device.id)}
                    type="button"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.sp('px', 3),
                      cm.minH({ px: 36 }),
                      cm.cornerRadius('md'),
                      cm.textColor('error'),
                      cm.when({ on: 'hover' }).bgColor('error-container', 30),
                      cm.transition('colors'),
                    )}
                  >
                    {t('devices.revoke', {}, { defaultValue: 'Sign out' })}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default Devices
export { Devices as DevicesPage }
