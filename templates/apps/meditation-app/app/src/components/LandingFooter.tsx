import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public marketing footer for Stillpoint's Landing / About / Privacy / Terms
 * pages — brand wordmark + tagline on the left, About / Sign in / Sign up
 * links on the right. Shared so every public surface carries identical chrome.
 */
export function LandingFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <footer
      data-mol-id="landing-footer"
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 12),
        cm.bgColor('surface-secondary'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('primary-container'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between', align: 'center', gap: 'lg' }),
          cm.maxW('7xl'),
          cm.sp('mx', 'auto'),
          cm.when({ from: 'md' }).flexDirection('row'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
            cm.when({ from: 'md' }).alignItems('start'),
          )}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.fontWeight('bold'),
              cm.textSize('xl'),
              cm.textColor('primary'),
              cm.fontFamily('headline'),
            )}
          >
            <BrandWordmark footer as="span" size="md" />
          </Link>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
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
        <div
          className={cm.cn(
            cm.flex({ gap: 'lg' }),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <Link
            to="/about"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About' })}
          </Link>
          <Link
            to="/privacy"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          </Link>
          <Link
            to="/terms"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.terms', {}, { defaultValue: 'Terms' })}
          </Link>
          <Link
            to="/login"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
          <Link
            to="/signup"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
          </Link>
        </div>
      </div>
    </footer>
  )
}

export default LandingFooter
