import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
import { SafeLink } from './SafeLink.js'
function LandingFooter() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <>
      {/* Footer */}
      <footer
        className={cm.cn(
          cm.sp('py', 12),
          cm.sp('px', 8),
          cm.w('full'),
          cm.bgColor('surface-container-low'),
          cm.sp('mt', 20),
        )}
      >
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'xl' }),
            cm.mxAuto,
            cm.maxW('7xl'),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).display('flex'),
            cm.when({ from: 'lg' }).justifyContent('between'),
            cm.alignItems('start'),
          )}
        >
          <div className={cm.maxW('xs')}>
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontFamily('serif'),
                cm.italic,
                cm.textColor('foreground'),
              )}
            >
              {t('landingFooter.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </span>
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('sm'),
                cm.fontFamily('label'),
                cm.textColor('foreground-secondary'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landingFooter.description',
                {},
                {
                  defaultValue:
                    'A newsletter platform for writers who own their audience — issues, subscribers, and open-rate analytics in one calm place.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'xl' }), cm.when({ from: 'lg' }).gap(24))}
          >
            <div className={cm.flex({ direction: 'col', gap: 'md' })}>
              <h5
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('foreground'),
                )}
              >
                {t('settings.platform', {}, { defaultValue: 'Platform' })}
              </h5>
              <nav className={cm.flex({ direction: 'col', gap: 'sm' })}>
                <SafeLink
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('py', 1),
                    cm.fontFamily('label'),
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.decorationColor({ var: '--color-status-published' }),
                    cm.underlineOffset(4),
                    cm.transition('all'),
                  )}
                  to="/about"
                >
                  {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
                </SafeLink>
                <SafeLink
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('py', 1),
                    cm.fontFamily('label'),
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.decorationColor({ var: '--color-status-published' }),
                    cm.underlineOffset(4),
                    cm.transition('all'),
                  )}
                  to="/signup?intent=write"
                >
                  {t('common.write', {}, { defaultValue: 'Start writing' })}
                </SafeLink>
                <SafeLink
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('py', 1),
                    cm.fontFamily('label'),
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.decorationColor({ var: '--color-status-published' }),
                    cm.underlineOffset(4),
                    cm.transition('all'),
                  )}
                  to="/pricing"
                >
                  {t('landingFooter.membership', {}, { defaultValue: 'Membership' })}
                </SafeLink>
              </nav>
            </div>
            <div className={cm.flex({ direction: 'col', gap: 'md' })}>
              <h5
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('foreground'),
                )}
              >
                {t('landingFooter.legal', {}, { defaultValue: 'Legal' })}
              </h5>
              <nav className={cm.flex({ direction: 'col', gap: 'sm' })}>
                <LegalModalLinks
                  linkClassName={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('py', 1),
                    cm.fontFamily('label'),
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.decorationColor({ var: '--color-status-published' }),
                    cm.underlineOffset(4),
                    cm.transition('all'),
                  )}
                  appName={APP_NAME}
                  loadContent={loadContent}
                  privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
                  termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
                />
                <SafeLink
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('py', 1),
                    cm.fontFamily('label'),
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.decorationColor({ var: '--color-status-published' }),
                    cm.underlineOffset(4),
                    cm.transition('all'),
                  )}
                  to="/help"
                >
                  {t('common.help', {}, { defaultValue: 'Help' })}
                </SafeLink>
              </nav>
            </div>
            <div className={cm.flex({ direction: 'col', gap: 'md' })}>
              <h5
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('foreground'),
                )}
              >
                {t('common.follow', {}, { defaultValue: 'Follow' })}
              </h5>
              <div className={cm.flex({ gap: 'md' })}>
                <SafeLink
                  aria-label={t('landingFooter.website', {}, { defaultValue: 'Website' })}
                  className={cm.cn(
                    cm.sp('p', 2),
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                  to="/about"
                >
                  <span className={cm.fv5b245ffa}>public</span>
                </SafeLink>
                <SafeLink
                  aria-label={t('nav.contact', {}, { defaultValue: 'Contact' })}
                  className={cm.cn(
                    cm.sp('p', 2),
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                  to="/help"
                >
                  <span className={cm.fv5b245ffa}>alternate_email</span>
                </SafeLink>
                <SafeLink
                  aria-label={t('landingFooter.rssFeed', {}, { defaultValue: 'RSS feed' })}
                  className={cm.cn(
                    cm.sp('p', 2),
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                  to="/help#rss"
                >
                  <span className={cm.fv5b245ffa}>rss_feed</span>
                </SafeLink>
              </div>
            </div>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between', align: 'center', gap: 'md' }),
            cm.mxAuto,
            cm.sp('mt', 16),
            cm.sp('pt', 8),
            cm.maxW('7xl'),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 20),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('label'),
              cm.letterSpacing('wide'),
              cm.textColor('foreground-secondary'),
            )}
          >
            {t(
              'landingFooter.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              {
                defaultValue: '© {{year}} {{appName}}. The Weekly Dispatch. All rights reserved.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ gap: 'lg' }),
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('tighter'),
              cm.textColor('foreground-secondary'),
            )}
          >
            <span>
              {t('landingFooter.designSlogan', {}, { defaultValue: 'Designed with Intent' })}
            </span>
            <span>{t('common.separator', {}, { defaultValue: '•' })}</span>
            <span>
              {t('landingFooter.editorialSlogan', {}, { defaultValue: 'Delivered with Care' })}
            </span>
          </div>
        </div>
      </footer>
    </>
  )
}

export default LandingFooter
export { LandingFooter }
