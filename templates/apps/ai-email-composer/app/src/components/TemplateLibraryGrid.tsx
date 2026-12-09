import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type TemplateCategory =
  'sales' | 'recruiting' | 'executive' | 'follow_up' | 'apology' | 'announcement'

export interface EmailTemplate {
  id: string
  name: string
  category: TemplateCategory
  preview: string
  /** How many times the user has sent this template. */
  usage_count: number
  /** Optional accent gradient stop — defaults to primary. */
  accent?: 'primary' | 'secondary' | 'tertiary'
}

interface TemplateLibraryGridProps {
  templates: ReadonlyArray<EmailTemplate>
  /** Optional handler when a template card is activated. */
  onSelect?: (template: EmailTemplate) => void
}

const CATEGORY_ICON: Record<TemplateCategory, string> = {
  sales: 'handshake',
  recruiting: 'group_add',
  executive: 'record_voice_over',
  follow_up: 'reply',
  apology: 'sentiment_calm',
  announcement: 'campaign',
}

/** The card's accent bar color, read by `cm.accentCard({ tone: 'custom' })`. */
const ACCENT_VAR = {
  primary: 'var(--color-primary)',
  secondary: 'var(--color-secondary)',
  tertiary: 'var(--color-tertiary)',
}

const ACCENT_TINT = {
  get primary() {
    return getClassMap().textColor('primary')
  },
  get secondary() {
    return getClassMap().textColor('secondary-dark')
  },
  get tertiary() {
    return getClassMap().textColor('tertiary')
  },
}

const ACCENT_ORB = {
  get primary() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 8),
      getClassMap().when({ group: 'hover' }).bgColor('primary', 15),
    )
  },
  get secondary() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 10),
      getClassMap().when({ group: 'hover' }).bgColor('secondary', 20),
    )
  },
  get tertiary() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary', 8),
      getClassMap().when({ group: 'hover' }).bgColor('tertiary', 15),
    )
  },
}

/**
 * Bento-grid template library — each card is a tinted surface with a
 * decorative blurred orb, large category icon, name + 2-line preview,
 * and a usage-count caption. Hover reveals the "Use" arrow CTA.
 *
 * Translated from personal-finance's GoalCard and ai-chatbot-builder's
 * BotCard pattern; tuned for Signet's email template metadata.
 */
export function TemplateLibraryGrid({ templates, onSelect }: TemplateLibraryGridProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (templates.length === 0) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.textCenter,
          cm.cornerRadius('2xl'),
          cm.borderWidth(2),
          cm.borderStyle('dashed'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('3xl'),
            cm.display('block'),
            cm.sp('mb', 2),
          )}
          aria-hidden="true"
        >
          dashboard_customize
        </span>
        <p className={cm.textSize('sm')}>
          {t(
            'templateLibraryGrid.empty',
            {},
            { defaultValue: 'No templates yet — save a draft to start your library.' },
          )}
        </p>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'md' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(3),
      )}
    >
      {templates.map((template) => {
        const accent = template.accent ?? 'primary'
        return (
          <button
            key={template.id}
            type="button"
            onClick={() => onSelect?.(template)}
            className={cm.cn(
              cm.sp('p', 6),
              cm.flex({ direction: 'col', align: 'start' }),
              cm.accentCard({ tone: 'custom' }),
              'group',
              cm.textAlign('left'),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.when({ on: 'hover' }).shadow('md'),
              cm.when({ on: 'hover' }).translateY(-0.5),
              cm.transition('all'),
              cm.overflow('hidden'),
            )}
            style={{ ['--mol-accent' as string]: ACCENT_VAR[accent] }}
          >
            <div
              className={cm.cn(
                cm.w(32),
                cm.h(32),
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('right', -8),
                cm.offset('top', -8),
                cm.blur('2xl'),
                cm.transition('all'),
                ACCENT_ORB[accent],
              )}
              aria-hidden="true"
            />
            <span
              className={cm.cn(
                cm.sp('p', 2),
                cm.roundedFull,
                cm.sp('mb', 4),
                cm.bgColor('surface-container'),
                cm.position('relative'),
                cm.zIndex(10),
                ACCENT_TINT[accent],
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                {CATEGORY_ICON[template.category]}
              </span>
            </span>
            <h3
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {template.name}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.sp('mb', 6),
                cm.textColor('on-surface-variant'),
                cm.lineClamp(2),
                cm.lineHeight('relaxed'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {template.preview}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.w('full'),
                cm.sp('mt', 'auto'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'templateLibraryGrid.usage',
                  { count: template.usage_count },
                  { defaultValue: 'Used {{count}} times' },
                )}
              </span>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.opacity(0),
                  cm.when({ group: 'hover' }).opacity(100),
                  cm.transition('opacity'),
                  ACCENT_TINT[accent],
                )}
              >
                {t('templateLibraryGrid.use', {}, { defaultValue: 'Use' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </span>
            </div>
          </button>
        )
      })}
    </div>
  )
}
