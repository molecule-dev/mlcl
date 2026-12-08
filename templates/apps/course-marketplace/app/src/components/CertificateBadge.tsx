/**
 * Certificate badge — gold-bordered card with the Lectura wordmark,
 * decorative seal, recipient name + course title, and completion date.
 * Mirrors the printable-certificate look from DESIGN.md.
 *
 * Translated from the abstract certificate visual baked into Landing's
 * Stitch design HTML, refactored as a standalone reusable component.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

export type CertificateBadgeProps = {
  recipient: string
  courseTitle: string
  completedAt: string
  certificateId: string
  instructor: string
}

export function CertificateBadge(props: CertificateBadgeProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 12),
        cm.position('relative'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius({ rem: 2 }),
        cm.overflow('hidden'),
        cm.borderWidth(2),
        cm.borderColor({ var: '--color-lectura-gold' }),
        cm.shadow({ x: 0, y: 12, blur: 32, color: { rgb: [75, 8, 201], alpha: 0.12 } }),
        cm.aspectRatio(1.4),
      )}
      style={{
        background:
          'linear-gradient(135deg, var(--color-lectura-gold-bg) 0%, var(--color-surface-container-lowest) 60%)',
      }}
      data-mol-id="certificate-badge"
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -20),
          cm.offset('right', -20),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        style={{
          backgroundColor: 'color-mix(in srgb, var(--color-lectura-gold) 10%, transparent)',
        }}
      ></div>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -20),
          cm.offset('left', -20),
          cm.w(80),
          cm.h(80),
          cm.bgColor('primary', 10),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.h('full'),
        )}
      >
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }))}>
          <BrandWordmark as="span" size="md" />
          <div
            className={cm.cn(
              cm.w(16),
              cm.h(16),
              cm.cornerRadius('full'),
              cm.borderWidth(4),
              cm.borderColor({ var: '--color-lectura-gold' }),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.bgColor('surface'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textColor({ var: '--color-lectura-gold' }),
                cm.textSize({ px: 28 }),
              )}
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              workspace_premium
            </span>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.flexFactor(1),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.justifyContent('center'),
            cm.textAlign('center'),
            cm.sp('my', 8),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 3),
            )}
          >
            {t('certificateBadge.eyebrow', {}, { defaultValue: 'Certificate of completion' })}
          </p>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 2))}
          >
            {t('certificateBadge.presentedTo', {}, { defaultValue: 'Presented to' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
              cm.sp('mb', 4),
              cm.lineHeight('tight'),
            )}
          >
            {props.recipient}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 2))}
          >
            {t(
              'certificateBadge.forCompleting',
              {},
              { defaultValue: 'for successfully completing' },
            )}
          </p>
          <p
            className={cm.cn(
              cm.textSize('xl'),
              cm.when({ from: 'md' }).textSize('2xl'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.letterSpacing('tight'),
            )}
          >
            {props.courseTitle}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'end' }),
            cm.sp('pt', 6),
            cm.borderWidth(undefined, 'top'),
          )}
          style={{ borderColor: 'color-mix(in srgb, var(--color-lectura-gold) 30%, transparent)' }}
        >
          <div className={cm.cn(cm.textAlign('left'))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('common.completed', {}, { defaultValue: 'Completed' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mt', 1),
              )}
            >
              {props.completedAt}
            </p>
          </div>
          <div className={cm.cn(cm.textAlign('center'))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('certificateBadge.instructor', {}, { defaultValue: 'Instructor' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mt', 1),
              )}
            >
              {props.instructor}
            </p>
          </div>
          <div className={cm.cn(cm.textAlign('right'))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('certificateBadge.id', {}, { defaultValue: 'Certificate ID' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mt', 1),
              )}
              style={{
                fontFamily: 'JetBrains Mono, monospace',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {props.certificateId}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CertificateBadge
