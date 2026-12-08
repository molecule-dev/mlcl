import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function BotEditorCanvas() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <section
      className={cm.cn(
        cm.flex1,
        cm.sp('p', 12),
        cm.position('relative'),
        cm.overflow('hidden'),
        'canvas-on-dark',
      )}
    >
      {/* SVG Background Layer for Connections */}
      <svg
        className={cm.cn(
          cm.w('full'),
          cm.h('full'),
          cm.position('absolute'),
          cm.inset(0),
          cm.pointerEvents('none'),
        )}
      >
        <defs>
          <marker
            id="arrowhead"
            markerHeight="7"
            markerWidth="10"
            orient="auto"
            refX="0"
            refY="3.5"
          >
            <polygon
              fill="var(--color-flow-connector)"
              opacity="0.4"
              points="0 0, 10 3.5, 0 7"
            ></polygon>
          </marker>
        </defs>
        {/* Start to Classification */}
        <path
          className={cm.cn('bezier-connection')}
          d="M 120 180 Q 200 180 250 180"
          fill="none"
          opacity="0.4"
          stroke="var(--color-flow-connector)"
          strokeWidth="2"
        ></path>
        {/* Branch 1: Billing */}
        <path
          className={cm.cn('bezier-connection')}
          d="M 460 160 Q 520 80 580 80"
          fill="none"
          opacity="0.4"
          stroke="var(--color-flow-connector)"
          strokeWidth="2"
        ></path>
        <path
          className={cm.cn('bezier-connection')}
          d="M 760 80 Q 820 80 880 80"
          fill="none"
          opacity="0.4"
          stroke="var(--color-flow-connector)"
          strokeWidth="2"
        ></path>
        {/* Branch 2: Technical */}
        <path
          className={cm.cn('bezier-connection')}
          d="M 460 180 Q 520 180 580 180"
          fill="none"
          opacity="0.4"
          stroke="var(--color-flow-connector)"
          strokeWidth="2"
        ></path>
        {/* Branch 3: General Inquiry (Active Path) */}
        <path
          className={cm.cn('bezier-connection')}
          d="M 460 200 Q 520 300 580 300"
          fill="none"
          stroke="var(--color-flow-connector-active)"
          strokeWidth="2.5"
        ></path>
      </svg>
      {/* Start Node */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', 12),
          cm.offset('top', 40),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.flex({ direction: 'col', align: 'center' }), cm.gap(2))}>
          <div
            className={cm.cn(
              cm.w(12),
              cm.h(12),
              cm.roundedFull,
              cm.flex({ align: 'center', justify: 'center' }),
              cm.bgColor('green-500', 20),
              cm.borderWidth(2),
              cm.borderColor('green-500', undefined, 50),
              cm.textColor('green-400'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="inbox">
              inbox
            </span>
          </div>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
            )}
          >
            {t('botEditorCanvas.userMessage', {}, { defaultValue: 'User Message' })}
          </span>
        </div>
      </div>
      {/* Intent Classification Node */}
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ direction: 'col' }),
          cm.w(48),
          cm.position('absolute'),
          cm.offset('left', 64),
          cm.offset('top', 32),
          cm.bgColor('surface-container'),
          cm.cornerRadius('xl'),
          cm.shadow('2xl'),
          cm.gap(3),
          cm.accentCard({ tone: 'custom' }),
        )}
        style={{ ['--mol-accent' as string]: 'var(--color-indigo-500)' }}
      >
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <span className={cm.accentCardLabel({ tone: 'custom' })}>
            {t('botEditorCanvas.logicNodeLabel', {}, { defaultValue: 'Logic Node' })}
          </span>
          <span
            className={cm.cn(cm.textSize('sm'), cm.iconGlyphFont, cm.textColor('outline'))}
            data-icon="drag_indicator"
          >
            drag_indicator
          </span>
        </div>
        <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
          {t('botEditorCanvas.classifyIntentTitle', {}, { defaultValue: 'Classify Intent' })}
        </h3>
        <div className={cm.cn(cm.spaceBetween(1.5, 'vertical'))}>
          <div
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.flex({ justify: 'between' }),
              cm.textSize({ px: 10 }),
              cm.bgColor('surface-container-highest'),
              cm.cornerRadius('default'),
              cm.textColor('on-surface'),
            )}
          >
            {t('botEditorCanvas.billingInquiry', {}, { defaultValue: 'Billing Inquiry' })}
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
              data-icon="chevron_right"
            >
              chevron_right
            </span>
          </div>
          <div
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.flex({ justify: 'between' }),
              cm.textSize({ px: 10 }),
              cm.bgColor('surface-container-highest'),
              cm.cornerRadius('default'),
              cm.textColor('on-surface'),
            )}
          >
            {t('botEditorCanvas.technicalSupport', {}, { defaultValue: 'Technical Support' })}
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
              data-icon="chevron_right"
            >
              chevron_right
            </span>
          </div>
          <div
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.flex({ justify: 'between' }),
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.bgColor('primary', 20),
              cm.cornerRadius('default'),
              cm.textColor('primary'),
            )}
          >
            {t('botEditorCanvas.generalInquiry', {}, { defaultValue: 'General Inquiry' })}
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
              data-icon="chevron_right"
            >
              chevron_right
            </span>
          </div>
        </div>
      </div>
      {/* Level 2 Nodes */}
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ direction: 'col' }),
          cm.w(44),
          cm.position('absolute'),
          cm.offset('left', { px: 580 }),
          cm.offset('top', 10),
          cm.bgColor('surface-container'),
          cm.cornerRadius('xl'),
          cm.gap(2),
          cm.opacity(60),
          cm.accentCard({ tone: 'custom' }),
        )}
        style={{ ['--mol-accent' as string]: 'var(--color-outline)' }}
      >
        <span className={cm.accentCardLabel({ tone: 'custom' })}>
          {t('botEditorCanvas.actionLabel', {}, { defaultValue: 'Action' })}
        </span>
        <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
          {t('botEditorCanvas.checkAccountTitle', {}, { defaultValue: 'Check Account' })}
        </h3>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ direction: 'col' }),
          cm.w(44),
          cm.position('absolute'),
          cm.offset('left', { px: 580 }),
          cm.offset('top', 40),
          cm.bgColor('surface-container'),
          cm.cornerRadius('xl'),
          cm.gap(2),
          cm.opacity(60),
          cm.accentCard({ tone: 'custom' }),
        )}
        style={{ ['--mol-accent' as string]: 'var(--color-outline)' }}
      >
        <span className={cm.accentCardLabel({ tone: 'custom' })}>
          {t('botEditorCanvas.formLabel', {}, { defaultValue: 'Form' })}
        </span>
        <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
          {t('botEditorCanvas.gatherDetailsTitle', {}, { defaultValue: 'Gather Details' })}
        </h3>
      </div>
      {/* Selected AI Response Node */}
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ direction: 'col' }),
          cm.w(52),
          cm.position('absolute'),
          cm.offset('left', { px: 580 }),
          cm.offset('top', 64),
          cm.bgColor('surface-container-high'),
          cm.cornerRadius('xl'),
          cm.shadow({ x: 0, y: 0, blur: 30, color: { rgb: [192, 193, 255], alpha: 0.15 } }),
          cm.ring(1),
          cm.ringColor('primary', 40),
          cm.gap(3),
          cm.accentCard({ tone: 'primary' }),
        )}
      >
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <span className={cm.accentCardLabel({ tone: 'primary' })}>
            {t('botEditorCanvas.aiAgentLabel', {}, { defaultValue: 'AI Agent' })}
          </span>
          <div className={cm.cn(cm.flex(), cm.gap(1))}>
            <span
              className={cm.cn(cm.textSize('sm'), cm.iconGlyphFont, cm.textColor('primary'))}
              data-icon="auto_awesome"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              auto_awesome
            </span>
            <span
              className={cm.cn(cm.textSize('sm'), cm.iconGlyphFont, cm.textColor('outline'))}
              data-icon="drag_indicator"
            >
              drag_indicator
            </span>
          </div>
        </div>
        <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
          {t('botEditorCanvas.aiResponseTitle', {}, { defaultValue: 'AI Response' })}
        </h3>
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.gap(2),
            cm.textSize({ px: 10 }),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span
            className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}
            data-icon="database"
          >
            database
          </span>

          {t(
            'botEditorCanvas.linkedToKnowledgeBase',
            {},
            { defaultValue: 'Linked to Knowledge Base' },
          )}
        </div>
      </div>
      {/* Final Destination Nodes */}
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ direction: 'col' }),
          cm.w(44),
          cm.position('absolute'),
          cm.offset('left', { px: 880 }),
          cm.offset('top', 10),
          cm.bgColor('surface-container'),
          cm.cornerRadius('xl'),
          cm.gap(2),
          cm.opacity(60),
          cm.accentCard({ tone: 'custom' }),
        )}
        style={{
          ['--mol-accent' as string]: 'color-mix(in srgb, var(--color-green-500) 50%, transparent)',
        }}
      >
        <span className={cm.accentCardLabel({ tone: 'custom' })}>
          {t('botEditorCanvas.outputLabel', {}, { defaultValue: 'Output' })}
        </span>
        <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
          {t('botEditorCanvas.sendBillingInfoTitle', {}, { defaultValue: 'Send Billing Info' })}
        </h3>
      </div>
    </section>
  )
}

export default BotEditorCanvas
export { BotEditorCanvas }
