import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, CITY_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Municipal footer (Stitch design): branding + department address, hotline and
 * operator-hours chips, a links row, and the emergency-services legal line.
 * Shared by every signed-out page.
 */
export function Footer() {
  const cm = getClassMap()
  const { t } = useTranslation()

  const links = [
    {
      to: '/about',
      label: t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' }),
    },
    { to: '/explore', label: t('footer.map', {}, { defaultValue: 'Live City Map' }) },
    { to: '/pricing', label: t('footer.pricing', {}, { defaultValue: 'Departments & Plans' }) },
    {
      to: '/privacy',
      label: t('footer.privacy', {}, { defaultValue: 'Privacy & Public Records' }),
    },
    { to: '/terms', label: t('footer.terms', {}, { defaultValue: 'Terms of Service' }) },
  ]

  return (
    <footer
      data-mol-id="public-footer"
      className={cm.cn(
        cm.bgColor('surface-container'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('outline-variant'),
        cm.w('full'),
        cm.sp('mt', 12),
      )}
    >
      <div
        className={cm.cn(
          cm.w('full'),
          cm.maxW('7xl'),
          cm.sp('mx', 'auto'),
          cm.sp('px', 8),
          cm.sp('py', 12),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(8),
        )}
      >
        {/* Top tier — branding + hotlines */}
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.alignItems('start'),
            cm.when({ from: 'md' }).alignItems('center'),
            cm.gap(6),
            cm.sp('pb', 6),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 50),
          )}
        >
          <div>
            <BrandWordmark as="span" variant="line" footer />
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('secondary'), cm.sp('mt', 1))}>
              {t(
                'footer.address',
                { city: CITY_NAME },
                {
                  defaultValue:
                    'Department of Citizen Services & Urban Operations • City Hall, 100 Civic Plaza, {{city}}',
                },
              )}
            </p>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.flexWrap('wrap'), cm.gap(6))}>
            <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textColor('primary'),
                  cm.textSize({ px: 20 }),
                )}
                aria-hidden
              >
                phone_in_talk
              </span>
              <div>
                <div
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textColor('secondary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                  style={{ fontSize: '11px' }}
                >
                  {t('footer.hotlineLabel', {}, { defaultValue: 'Direct Municipal Hotline' })}
                </div>
                <div
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  311{' '}
                  <span className={cm.cn(cm.fontWeight('normal'), cm.textColor('secondary'))}>
                    {t('footer.hotlineNumber', {}, { defaultValue: 'or 555-RIV-3110' })}
                  </span>
                </div>
              </div>
            </div>
            <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textColor('primary'),
                  cm.textSize({ px: 20 }),
                )}
                aria-hidden
              >
                schedule
              </span>
              <div>
                <div
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textColor('secondary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                  style={{ fontSize: '11px' }}
                >
                  {t('footer.hoursLabel', {}, { defaultValue: 'Operator Hours' })}
                </div>
                <div
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('footer.hours', {}, { defaultValue: 'Mon–Fri: 7 AM – 9 PM' })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mid tier — links */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.flexWrap('wrap'),
            cm.columnGap(6),
            cm.rowGap(3),
          )}
        >
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('secondary'),
                cm.textDecoration('underline'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Bottom tier — legal */}
        <div className={cm.cn(cm.textSize('sm'), cm.textColor('secondary'), cm.sp('pt', 2))}>
          <p>
            {t(
              'footer.legal',
              { appName: APP_NAME, city: CITY_NAME, year: new Date().getFullYear() },
              {
                defaultValue:
                  '© {{year}} City of {{city}} Municipal Government. All rights reserved. {{appName}} 311 is an official public accountability system. For immediate life safety threats or emergencies, call 911 immediately.',
              },
            )}
          </p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
