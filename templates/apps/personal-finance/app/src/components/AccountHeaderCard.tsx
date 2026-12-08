import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatMoney } from '../lib/money.js'

function AccountHeaderCard({
  account,
}: {
  account: {
    id: string
    name: string
    type: string
    institution: string
    account_number: string
    balance: number
    currency: string
  }
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.columnSpan(12),
        cm.when({ from: 'lg' }).columnSpan(7),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius({ rem: 2 }),
        cm.minH({ px: 340 }),
        cm.position('relative'),
        cm.overflow('hidden'),
        'group',
        cm.when({ on: 'hover' }).shadow('2xl'),
        cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
        cm.transition('all'),
      )}
    >
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.w(64),
          cm.h(64),
          cm.position('absolute'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.bgColor('primary', 5),
          cm.sp('mr', -20),
          cm.sp('mt', -20),
          cm.blur('3xl'),
          cm.transition('all'),
          cm.when({ group: 'hover' }).bgColor('primary', 10),
        )}
      ></div>
      <div className={cm.cn(cm.zIndex(10))}>
        <div className={cm.flex({ align: 'start', justify: 'between' })}>
          <div>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 2))}>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {account.name}
              </h1>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.bgColor('surface-container-high'),
                  cm.textColor('on-surface-variant'),
                  cm.textSize({ px: 10 }),
                  cm.letterSpacing('wider'),
                  cm.textTransform('uppercase'),
                )}
              >
                {account.type}
              </span>
            </div>
            <p className={cm.cn(cm.fontWeight('medium'), cm.textColor('foreground-secondary'))}>
              {account.institution}
            </p>
          </div>
          <div className={cm.textRight}>
            <p
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 1),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.2 }),
                cm.textColor('foreground-tertiary'),
              )}
            >
              {t('nav.status', {}, { defaultValue: 'Status' })}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textColor('success'),
              )}
            >
              <span
                className={cm.cn(
                  cm.roundedFull,
                  cm.w(2),
                  cm.h(2),
                  cm.bgColor('emerald-500'),
                  cm.animation('pulse'),
                )}
              ></span>
              {t('accountHeaderCard.statusLinked', {}, { defaultValue: 'Linked' })}
            </div>
          </div>
        </div>
      </div>
      <div className={cm.cn(cm.sp('mt', 12), cm.zIndex(10))}>
        <div className={cm.flex({ direction: 'col' })}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.textSize({ px: 11 }),
              cm.letterSpacing({ em: 0.25 }),
              cm.textTransform('uppercase'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            {t('accountHeaderCard.currentBalance', {}, { defaultValue: 'Current Balance' })}
          </span>
          <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }))}>
            <span
              className={cm.cn(
                cm.textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.textColor('success'),
              )}
            >
              {formatMoney(account.balance, account.currency)}
            </span>
          </div>
          <div className={cm.cn(cm.sp('mt', 4), cm.flex({ align: 'center', gap: 'lg' }))}>
            <div>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('foreground-tertiary'),
                )}
              >
                {t('accountHeaderCard.available', {}, { defaultValue: 'Available' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {formatMoney(account.balance, account.currency)}
              </p>
            </div>
            <div className={cm.cn(cm.h(8), cm.w({ px: 1 }), cm.bgColor('border'))}></div>
            <div>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('foreground-tertiary'),
                )}
              >
                {t('settings.account', {}, { defaultValue: 'Account' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('foreground-secondary'),
                )}
              >
                {account.account_number
                  ? `••••${account.account_number.slice(-4)}`
                  : account.currency}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AccountHeaderCard
export { AccountHeaderCard }
