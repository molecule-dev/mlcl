import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type GenerationStatus, GenerationStatusPill } from './GenerationStatusPill.js'

export interface Generation {
  id: string
  prompt: string
  status: GenerationStatus
  thumbnailUrl?: string
  model: string
  seed: number
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' | '3:4' | '21:9'
  createdAt: string
}

export interface GenerationCardProps {
  generation: Generation
  /** Aspect-ratio dial for the visual frame; defaults to the generation's own. */
  aspectClass?: string
}

const ASPECT_CLASS: Record<Generation['aspectRatio'], string> = {
  get '1:1'() {
    return getClassMap().aspectRatio('square')
  },
  get '16:9'() {
    return getClassMap().aspectRatio('video')
  },
  get '9:16'() {
    return getClassMap().aspectRatio([9, 16])
  },
  get '4:3'() {
    return getClassMap().aspectRatio([4, 3])
  },
  get '3:4'() {
    return getClassMap().aspectRatio([3, 4])
  },
  get '21:9'() {
    return getClassMap().aspectRatio([21, 9])
  },
}

/**
 * Image-card primitive used by Gallery, Dashboard "recent creations" and
 * Collection detail. Hover reveals the prompt and quick actions; status pill
 * sits in the top-right; click navigates to `/images/:id`.
 */
export function GenerationCard({ generation, aspectClass }: GenerationCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const aspect = aspectClass ?? ASPECT_CLASS[generation.aspectRatio]

  return (
    <Link
      to={`/images/${generation.id}`}
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.display('block'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-low'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 15),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.when({ on: 'hover' }).shadowColor('primary', 15),
        cm.transition('shadow'),
        cm.duration(300),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.w('full'),
          aspect,
          cm.gradientDirection('br'),
          cm.gradientFrom('primary', 30),
          cm.gradientTo('secondary', 30),
        )}
      >
        {generation.thumbnailUrl ? (
          <img
            src={generation.thumbnailUrl}
            alt={generation.prompt}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.h('full'),
              cm.w('full'),
              cm.objectFit('cover'),
            )}
            loading="lazy"
          />
        ) : (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.fontWeight('bold'),
              cm.position('absolute'),
              cm.inset(0),
              cm.textColor('white', 80),
              cm.textSize('3xl'),
            )}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 48 }}>
              auto_awesome
            </span>
          </div>
        )}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('right', 3),
            cm.zIndex(10),
          )}
        >
          <GenerationStatusPill status={generation.status} size="sm" />
        </div>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'xs' }),
            cm.sp('p', 4),
            // Touch devices never hover — keep the prompt/actions visible at
            // <md and restore the hover-reveal only where a pointer exists.
            cm.position('absolute'),
            cm.inset(0, 'x'),
            cm.offset('bottom', 0),
            cm.gradientDirection('t'),
            cm.gradientFrom('black', 80),
            cm.gradientVia('black', 40),
            cm.gradientTo('transparent'),
            cm.textColor('white'),
            cm.opacity(100),
            cm.when({ from: 'md' }).opacity(0),
            cm.when({ from: 'md', group: 'hover' }).opacity(100),
            cm.transition('opacity'),
          )}
        >
          <p
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.lineHeight('snug'),
              cm.lineClamp(2),
              cm.textColor('white', 95),
            )}
          >
            {generation.prompt}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textColor('white', 80),
            )}
          >
            <span>{generation.model}</span>
            <span>seed {generation.seed}</span>
          </div>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 4),
          cm.sp('py', 3),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {generation.aspectRatio}
        </span>
        <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t('generation.created', { when: generation.createdAt }, { defaultValue: '{{when}}' })}
        </span>
      </div>
    </Link>
  )
}
