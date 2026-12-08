import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AccountDetailFooter({
  account,
}: {
  account: { id: string; name: string; type: string; account_number: string }
}) {
  const cm = getClassMap()
  const navigate = useNavigate()
  const http = useHttpClient()
  const { t } = useTranslation()
  const [loading, setLoading] = useState(false)

  const handleRemove = async () => {
    setLoading(true)
    try {
      await http.delete(`/api/accounts/${account.id}`)
      navigate('/accounts')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('py', 12),
        cm.sp('mt', 20),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('border'),
        cm.columnSpan(12),
      )}
    >
      <div className={cm.cn(cm.flex(), cm.gap(4))}>
        <button
          className={cm.cn(
            cm.sp('px', 8),
            cm.textPrimary,
            cm.fontWeight('bold'),
            cm.flex({ align: 'center' }),
            cm.sp('py', 3.5),
            cm.bgColor('surface-container-high'),
            cm.cornerRadius('xl'),
            cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
            cm.transition('all'),
            cm.gap(2),
          )}
          onClick={() => navigate(`/accounts/${account.account_number}/edit`)}
        >
          <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>edit</span>

          {t('accountDetailFooter.edit', {}, { defaultValue: 'Edit Account' })}
        </button>
        <button
          className={cm.cn(
            cm.sp('px', 8),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center' }),
            cm.sp('py', 3.5),
            cm.textColor('tertiary'),
            cm.when({ on: 'hover' }).bgColor('tertiary', 5),
            cm.cornerRadius('xl'),
            cm.transition('all'),
            cm.gap(2),
          )}
          onClick={handleRemove}
          disabled={loading}
        >
          <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>delete</span>

          {t('accountDetailFooter.remove', {}, { defaultValue: 'Remove Account' })}
        </button>
      </div>
      <p className={cm.cn(cm.textSize('xs'), cm.textColor('foreground-tertiary'))}>
        {t(
          'accountDetailFooter.accountInfo',
          {
            name: account.name,
            detail: account.account_number
              ? t(
                  'accountDetailFooter.accountEnding',
                  { suffix: account.account_number.slice(-4) },
                  { defaultValue: 'Account ending in ••••{{suffix}}' },
                )
              : account.type,
          },
          { defaultValue: '{{name}} • {{detail}}' },
        )}
      </p>
    </section>
  )
}

export default AccountDetailFooter
export { AccountDetailFooter }
