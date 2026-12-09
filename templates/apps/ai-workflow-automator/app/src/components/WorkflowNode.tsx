/**
 * Workflow canvas node — three semantic variants per DESIGN.md:
 * trigger (violet), condition (cyan), action (green). Left accent stripe,
 * 36px icon disc, header + subtitle, optional output ports for conditions.
 *
 * Translated from ai-chatbot-builder's StartFlowNode/ActionFlowNode pair,
 * retuned to Dendrite's three-color trigger/condition/action triad.
 */
import type { ReactNode } from 'react'

import { getClassMap } from '@molecule/app-ui'

export type NodeKind = 'trigger' | 'condition' | 'action'

interface WorkflowNodeProps {
  kind: NodeKind
  icon: string
  title: string
  subtitle?: string
  /** Visual selection ring (canvas inspector). */
  selected?: boolean
  /** Optional inline footer (e.g. condition expression / action multi-step badge). */
  footer?: ReactNode
}

interface KindVisuals {
  border: string
  bg: string
  iconBg: string
  iconColor: string
  ring: string
}

const VISUALS: Record<NodeKind, KindVisuals> = {
  trigger: {
    border: 'var(--color-node-trigger)',
    bg: 'var(--color-node-trigger-bg)',
    iconBg: 'var(--color-node-trigger)',
    iconColor: 'var(--color-on-primary)',
    ring: 'color-mix(in srgb, var(--color-node-trigger) 25%, transparent)',
  },
  condition: {
    border: 'var(--color-node-condition)',
    bg: 'var(--color-node-condition-bg)',
    iconBg: 'var(--color-node-condition)',
    iconColor: 'var(--color-on-primary)',
    ring: 'color-mix(in srgb, var(--color-node-condition) 25%, transparent)',
  },
  action: {
    border: 'var(--color-node-action)',
    bg: 'var(--color-node-action-bg)',
    iconBg: 'var(--color-node-action)',
    iconColor: 'var(--color-on-primary)',
    ring: 'color-mix(in srgb, var(--color-node-action) 25%, transparent)',
  },
}

export function WorkflowNode({
  kind,
  icon,
  title,
  subtitle,
  selected = false,
  footer,
}: WorkflowNodeProps) {
  const cm = getClassMap()
  const v = VISUALS[kind]

  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.position('relative'),
      )}
      style={{
        width: 280,
        minHeight: 80,
        background: v.bg,
        border: `2px solid ${v.border}`,
        boxShadow: selected
          ? `0 0 0 3px ${v.ring}, 0 4px 12px color-mix(in srgb, black 6%, transparent)`
          : 'var(--shadow-sm)',
      }}
    >
      {/* Left accent stripe */}
      <span
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 0),
          cm.offset('left', 0),
          cm.offset('bottom', 0),
          cm.cornerRadius('xl', 'left'),
        )}
        style={{ width: 4, background: v.border }}
        aria-hidden
      />

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('pl', 1))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cornerRadius('full'),
            cm.flexShrink(0),
          )}
          style={{ width: 36, height: 36, background: v.iconBg }}
        >
          <span
            className={cm.cn('material-symbols-outlined', cm.textSize('xl'))}
            style={{ color: v.iconColor, fontVariationSettings: "'FILL' 1" }}
          >
            {icon}
          </span>
        </div>
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <div
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ color: v.border }}
          >
            {kind}
          </div>
          <div
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.textTruncate)}
            style={{ color: 'var(--color-foreground)' }}
          >
            {title}
          </div>
          {subtitle && (
            <div className={cm.cn(cm.textSize('xs'), cm.textMuted, cm.textTruncate)}>
              {subtitle}
            </div>
          )}
        </div>
      </div>

      {footer && <div className={cm.cn(cm.sp('mt', 3), cm.sp('pl', 1))}>{footer}</div>}

      {/* Condition output ports (true / false) */}
      {kind === 'condition' && (
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 3), cm.sp('pl', 1))}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ color: 'var(--color-node-action)' }}
          >
            <span
              className={cm.cornerRadius('full')}
              style={{
                width: 10,
                height: 10,
                background: 'var(--color-node-action)',
                display: 'inline-block',
              }}
            />
            true
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ color: 'var(--color-run-failed-dot)' }}
          >
            <span
              className={cm.cornerRadius('full')}
              style={{
                width: 10,
                height: 10,
                background: 'var(--color-run-failed-dot)',
                display: 'inline-block',
              }}
            />
            false
          </span>
        </div>
      )}
    </div>
  )
}
