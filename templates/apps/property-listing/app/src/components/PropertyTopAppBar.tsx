import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export default function PropertyTopAppBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'buy' | 'rent' | 'sold'>('buy')
  const [isFavorite, setIsFavorite] = useState(false)
  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface', 70),
        cm.backdropBlur('md'),
        cm.shadow('sm'),
        cm.when({ dark: true }).shadow('none'),
      )}
      data-mol-id="top-app-bar"
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.maxW('7xl'),
          cm.mxAuto,
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xl' }))}>
          <span
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.textColor('success'),
              cm.letterSpacing('tight'),
              cm.fontFamily('Manrope'),
            )}
          >
            {t('propertyTopAppBar.brand', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </span>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <button
              type="button"
              className={cm.cn(
                cm.fontFamily('Manrope'),
                cm.letterSpacing('tight'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('emerald-300'),
                cm.transition('colors'),
                activeTab === 'buy'
                  ? cm.cn(
                      cm.textColor('success'),
                      cm.borderWidth(2, 'bottom'),
                      cm.borderColor('emerald-900'),
                      cm.sp('pb', 1),
                    )
                  : cm.cn(cm.textColor('foreground-secondary'), cm.fontWeight('medium')),
              )}
              onClick={() => setActiveTab('buy')}
            >
              {t('propertyTopAppBar.buy', {}, { defaultValue: 'Buy' })}
            </button>
            <button
              type="button"
              className={cm.cn(
                cm.fontFamily('Manrope'),
                cm.letterSpacing('tight'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('emerald-300'),
                cm.transition('colors'),
                activeTab === 'rent'
                  ? cm.cn(
                      cm.textColor('success'),
                      cm.borderWidth(2, 'bottom'),
                      cm.borderColor('emerald-900'),
                      cm.sp('pb', 1),
                    )
                  : cm.cn(cm.textColor('foreground-secondary'), cm.fontWeight('medium')),
              )}
              onClick={() => setActiveTab('rent')}
            >
              {t('propertyTopAppBar.rent', {}, { defaultValue: 'Rent' })}
            </button>
          </nav>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <button
            aria-label={
              isFavorite
                ? t(
                    'propertyTopAppBar.removeFavorite',
                    {},
                    { defaultValue: 'Remove from favorites' },
                  )
                : t('propertyTopAppBar.addFavorite', {}, { defaultValue: 'Save to favorites' })
            }
            className={cm.cn(
              cm.sp('p', 2),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
            onClick={() => setIsFavorite((v) => !v)}
          >
            <span className={cm.cn('material-symbols-outlined')}>
              {isFavorite ? 'favorite' : 'favorite_border'}
            </span>
          </button>
          <button
            aria-label={t('propertyTopAppBar.share', {}, { defaultValue: 'Share property' })}
            className={cm.cn(
              cm.sp('p', 2),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
            onClick={() => navigator.share?.({ url: window.location.href }).catch(() => {})}
          >
            <span className={cm.cn('material-symbols-outlined')}>share</span>
          </button>
          <button
            type="button"
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.roundedFull,
              cm.cursorPointer,
              cm.bgColor('border'),
              cm.overflow('hidden'),
            )}
            onClick={() => navigate('/saved')}
          >
            <img
              alt={t('propertyTopAppBar.userProfileAlt', {}, { defaultValue: 'User profile' })}
              data-alt="professional headshot of a smiling young male executive with clean haircut in a soft-lit office environment"
              src="https://picsum.photos/seed/PropertyTopAppBar-1/1200/800"
            />
          </button>
        </div>
      </div>
    </header>
  )
}
export { PropertyTopAppBar }
