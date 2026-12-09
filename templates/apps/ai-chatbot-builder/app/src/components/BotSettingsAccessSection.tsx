import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'

interface BotSettingsAccessSectionProps {
  allowedDomains: string
  setAllowedDomains: (v: string) => void
  rateLimit: number
  setRateLimit: (v: number) => void
  requireAuth: boolean
  setRequireAuth: (v: boolean) => void
  apiKey?: string
  onRegenerateKey?: () => void
}
function BotSettingsAccessSection({
  allowedDomains,
  setAllowedDomains,
  rateLimit,
  setRateLimit,
  requireAuth,
  setRequireAuth,
  apiKey,
  onRegenerateKey,
}: BotSettingsAccessSectionProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section className={cm.stack(6)}>
      <h3
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.fontFamily('headline'),
          cm.letterSpacing('tight'),
        )}
      >
        {t('botSettingsAccess.sectionTitle', {}, { defaultValue: 'Access & Security' })}
      </h3>
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          'ambient-shadow',
          cm.spaceBetween(10, 'vertical'),
        )}
      >
        <div className={cm.grid({ cols: 2, gap: 'xl' })}>
          <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('botSettingsAccess.allowedDomainsLabel', {}, { defaultValue: 'Allowed Domains' })}
            </label>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 5),
                cm.bgColor('surface-container-high'),
                cm.borderStyle('none'),
                cm.cornerRadius('2xl'),
                cm.sp('py', 3.5),
                cm.textColor('on-surface'),
                cm.fontWeight('medium'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                cm.transition('shadow'),
              )}
              placeholder={t(
                'botSettingsAccess.allowedDomainsPlaceholder',
                {},
                { defaultValue: 'example.com, app.example.com' },
              )}
              type="text"
              value={allowedDomains}
              onChange={(e) => setAllowedDomains(e.target.value)}
            />
          </div>
          <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'botSettingsAccess.rateLimitLabel',
                {},
                { defaultValue: 'Rate Limiting (msgs/min)' },
              )}
            </label>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 5),
                cm.bgColor('surface-container-high'),
                cm.borderStyle('none'),
                cm.cornerRadius('2xl'),
                cm.sp('py', 3.5),
                cm.textColor('on-surface'),
                cm.fontWeight('medium'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                cm.transition('shadow'),
              )}
              type="number"
              value={rateLimit}
              onChange={(e) => setRateLimit(Number(e.target.value))}
            />
          </div>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('py', 2),
            cm.sp('pt', 8),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('surface-container-high'),
          )}
        >
          <div>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
              {t(
                'botSettingsAccess.requireAuthTitle',
                {},
                { defaultValue: 'Require Authentication' },
              )}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'botSettingsAccess.requireAuthDescription',
                {},
                { defaultValue: 'Users must be logged in to chat' },
              )}
            </p>
          </div>
          <Switch
            checked={requireAuth}
            onChange={(e) => setRequireAuth((e.target as HTMLInputElement).checked)}
            size="md"
            aria-label={t(
              'botSettingsAccess.requireAuthTitle',
              {},
              { defaultValue: 'Require Authentication' },
            )}
          />
        </div>
        <div className={cm.stack(3)}>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('botSettingsAccess.apiKeyLabel', {}, { defaultValue: 'API Key' })}
          </label>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('p', 2),
              cm.sp('pl', 5),
              cm.gap(4),
              cm.bgColor('surface-container-high'),
              cm.cornerRadius('2xl'),
            )}
          >
            <span
              className={cm.cn(
                cm.flex1,
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
                cm.letterSpacing('widest'),
              )}
              data-mol-id="bot-api-key"
            >
              {apiKey ? `${apiKey.slice(0, 8)}${'•'.repeat(20)}` : '••••••••••••••••••••••••••••'}
            </span>
            <button
              type="button"
              data-mol-id="bot-regenerate-key"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textPrimary,
                cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                cm.cornerRadius('xl'),
                cm.transition('colors'),
              )}
              onClick={() => onRegenerateKey?.()}
            >
              {t('botSettingsAccess.regenerateApiKey', {}, { defaultValue: 'Regenerate' })}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default BotSettingsAccessSection
export { BotSettingsAccessSection }
