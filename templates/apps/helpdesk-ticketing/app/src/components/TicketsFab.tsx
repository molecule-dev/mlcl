import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export default function TicketsFab() {
  const navigate = useNavigate()
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.position('fixed'),
        cm.offset('bottom', 8),
        cm.offset('right', 8),
        cm.hiddenFrom('md'),
      )}
    >
      <button
        className={cm.cn(
          cm.w(14),
          cm.h(14),
          cm.roundedFull,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.bgColor('primary'),
          cm.textColor('on-primary'),
          cm.shadow('2xl'),
          cm.when({ on: 'hover' }).scale(105),
          cm.transition('transform'),
          cm.when({ on: 'active' }).scale(95),
        )}
        onClick={() => navigate('/tickets/new')}
        aria-label={t('ticketsFab.newTicket', {}, { defaultValue: 'New ticket' })}
      >
        <span className={cm.cn(cm.textSize('3xl'), 'material-symbols-outlined')}>add</span>
      </button>
    </div>
  )
}

export { TicketsFab }
