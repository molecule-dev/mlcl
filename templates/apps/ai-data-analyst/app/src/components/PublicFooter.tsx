import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public footer for standalone content pages (About, Privacy, Terms).
 * Mirrors the Landing hero footer brand mark + copyright so the public
 * surfaces stay visually consistent, and links to the real About page.
 */
export function PublicFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <footer
      data-mol-id="public-footer"
      className={cm.cn(
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('outline-variant', undefined, 40),
        cm.position('relative'),
        cm.zIndex(10),
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('7xl'),
          cm.sp('px', 6),
          cm.sp('py', 8),
          cm.mxAuto,
          cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 4 }),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
          <BrandWordmark as="span" size="sm" footer />
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>·</span>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {APP_TAGLINE}
          </span>
        </div>
        <nav className={cm.cn(cm.flex({ align: 'center', gap: 5 }), cm.textSize('xs'))}>
          <Link
            to="/about"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('nav.about', {}, { defaultValue: 'About' })}
          </Link>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          <LegalModalLinks
            appName={APP_NAME}
            loadContent={loadContent}
            linkClassName={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          />
        </nav>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t(
            'common.copyrightBuiltWithMolecule',
            { year: new Date().getFullYear(), app: APP_NAME },
            { defaultValue: '© {{year}} {{app}}' },
          )}
          {' — Built with '}
          <a
            href="https://molecule.dev"
            target="_blank"
            rel="noopener noreferrer"
            className={cm.cn(
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.fontWeight('medium'),
            )}
          >
            Molecule.dev
          </a>
        </p>
      </div>
    </footer>
  )
}

export default PublicFooter
