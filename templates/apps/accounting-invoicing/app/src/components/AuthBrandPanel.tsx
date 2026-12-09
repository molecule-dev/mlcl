/**
 * Decorated brand panel for split-pane auth pages — dark navy
 * background with concentric gold ring decorations, brand mark, and
 * a customer testimonial pulled from app voice.
 *
 * Translated from §13.3 (Decorated-Card with Brand Panel) +
 * §13.4 (corner orbs) of POLISHED-PATTERN-CATALOG.md, with a CRM
 * LoginBrandHeader-style brand-mark composition.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

export function AuthBrandPanel() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <aside
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 12),
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
        cm.when({ from: 'md' }).w({ percent: 55 }),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      style={{ backgroundColor: 'var(--mol-color-primary-dark)' }}
      aria-label={t('authBrandPanel.label', {}, { defaultValue: 'Brand showcase' })}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <BrandWordmark as="span" size="lg" invert />
      </div>

      <div className={cm.cn(cm.maxW('2xl'), cm.position('relative'), cm.zIndex(10))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 4),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.3 }),
            cm.textColor('white', 60),
          )}
        >
          {t('authBrandPanel.eyebrow', {}, { defaultValue: 'Trusted by finance teams' })}
        </p>
        <blockquote
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('semibold'),
            cm.sp('mb', 8),
            cm.when({ from: 'lg' }).textSize('5xl'),
            cm.textColor('white'),
            cm.lineHeight('tight'),
            cm.letterSpacing('tight'),
          )}
        >
          {t(
            'authBrandPanel.quote',
            { appName: APP_NAME },
            {
              defaultValue:
                '“{{appName}} has transformed how we track revenue. Precision at its finest.”',
            },
          )}
        </blockquote>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          <div
            className={cm.cn(cm.h(1), cm.w(12), cm.cornerRadius('full'))}
            style={{ backgroundColor: 'var(--mol-color-accent, var(--color-accent))' }}
          />
          <div>
            <div
              className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}
              style={{ color: 'var(--mol-color-accent, var(--color-accent))' }}
            >
              {t('authBrandPanel.attributionName', {}, { defaultValue: 'Sarah Jenkins' })}
            </div>
            <div className={cm.textColor('white', 60)}>
              {t(
                'authBrandPanel.attributionRole',
                {},
                { defaultValue: 'Chief Financial Officer, Horizon Tech' },
              )}
            </div>
          </div>
        </div>
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('mt', 8), cm.textColor('white', 50), cm.italic)}
        >
          {APP_TAGLINE}
        </p>
      </div>

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.w('full'),
          cm.h(64),
          cm.pointerEvents('none'),
        )}
        style={{
          background: 'linear-gradient(to top, var(--color-accent-gold-subtle), transparent)',
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -24),
          cm.offset('left', -24),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
          cm.borderWidth(),
        )}
        style={{ borderColor: 'var(--color-accent-gold-border)' }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -12),
          cm.offset('left', -12),
          cm.w(64),
          cm.h(64),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
          cm.borderWidth(),
        )}
        style={{ borderColor: 'var(--color-accent-gold-border-faint)' }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.w(40),
          cm.h(40),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 32),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        style={{ backgroundColor: 'var(--color-accent-gold-bg)' }}
        aria-hidden="true"
      />
    </aside>
  )
}

export default AuthBrandPanel
