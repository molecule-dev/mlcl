import { AppFooter } from '@molecule/app-footer-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'

/**
 * Shared app footer (About / Privacy / Terms / language picker) plus the
 * marketing © line with the required linked "Built with" credit.
 */
export function Footer() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <>
      <AppFooter appName={APP_NAME} aboutHref="/about" loadContent={loadContent} />
      <div
        className={cm.cn(
          cm.bgColor('surface'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW({ px: 1120 }),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.sp('py', 6),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <p>
            {t(
              'common.copyrightAllRightsReserved',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '© {{year}} {{app}}. All rights reserved.' },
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
      </div>
    </>
  )
}

export default Footer
