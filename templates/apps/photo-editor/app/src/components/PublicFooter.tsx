/**
 * Public footer shared by the Landing, About, Privacy, and Terms pages.
 * Extracted from the Landing page so every unauthenticated surface carries
 * the same Lustra wordmark, link set, and copyright. The "About" link
 * points at the in-app `/about` page (never an external marketing site).
 * Privacy/Terms open IN-PLACE modals (`LegalModalLinks`) with the bonded
 * legal HTML pre-loaded via `loadContent` — the standalone `/privacy` and
 * `/terms` routes still exist for direct/deep links.
 */
import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'

export function PublicFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <footer
      data-mol-id="public-footer"
      className={cm.cn(
        cm.sp('py', 10),
        cm.sp('px', 6),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor({ var: '--photo-border' }),
        cm.bgColor({ var: '--photo-sidebar-bg' }),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          // Stack on mobile — the 3-cluster row overflows a 390px viewport.
          cm.maxW({ px: 1100 }),
          cm.sp('mx', 'auto'),
          cm.flexDirection('col'),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.gap(6),
          cm.when({ from: 'md' }).gap(4),
          cm.textAlign('center'),
          cm.when({ from: 'md' }).textAlign('left'),
        )}
      >
        <BrandWordmark size="sm" footer />
        <div
          className={cm.cn(
            cm.flex({ gap: 'md' }),
            cm.flexWrap('wrap'),
            cm.justifyContent('center'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor({ var: '--photo-text-muted' }),
          )}
        >
          <Link
            to="/about"
            data-mol-id="footer-about"
            className={cm.cn(
              cm.sp('px', 1),
              cm.sp('py', 2),
              cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
              cm.transition('colors'),
            )}
          >
            {t('landing.footer.about', {}, { defaultValue: 'About' })}
          </Link>
          <Link
            to="/login"
            className={cm.cn(
              cm.sp('px', 1),
              cm.sp('py', 2),
              cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
              cm.transition('colors'),
            )}
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
          <Link
            to="/signup"
            className={cm.cn(
              cm.sp('px', 1),
              cm.sp('py', 2),
              cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
              cm.transition('colors'),
            )}
          >
            {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
          </Link>
          <Link
            to="/presets"
            className={cm.cn(
              cm.sp('px', 1),
              cm.sp('py', 2),
              cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
              cm.transition('colors'),
            )}
          >
            {t('landing.footer.presets', {}, { defaultValue: 'Presets' })}
          </Link>
          <LegalModalLinks
            linkClassName={cm.cn(
              cm.display('inline-block'),
              cm.sp('px', 1),
              cm.sp('py', 2),
              cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
              cm.transition('colors'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('footer.privacy', {}, { defaultValue: 'Privacy' })}
            termsLabel={t('footer.terms', {}, { defaultValue: 'Terms' })}
          />
        </div>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.textColor({ var: '--photo-text-muted' }),
            cm.sp('px', 1),
            cm.sp('py', 2),
          )}
        >
          {t(
            'landing.footer.copyright',
            { appName: APP_NAME },
            { defaultValue: '© {{appName}} — Light bends to your will.' },
          )}
        </p>
      </div>
    </footer>
  )
}

export default PublicFooter
