import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface SharingCardProps {
  isPublic: boolean
  setIsPublic: (v: boolean) => void
}

function ModelEditSharingCard({ isPublic, setIsPublic }: SharingCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        'ambient-shadow ghost-border',
        cm.when({ from: 'lg' }).sp('p', 8),
      )}
    >
      <h2
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.sp('mb', 6),
          cm.textSize({ rem: 1.375 }),
          cm.textColor('on-surface'),
        )}
      >
        {t('modelEditSharingCard.title', {}, { defaultValue: 'Sharing & Permissions' })}
      </h2>
      <div className={cm.stack(6)}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('p', 4),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
          )}
        >
          <div>
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'modelEditSharingCard.publicVisibilityLabel',
                {},
                { defaultValue: 'Public Visibility' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'modelEditSharingCard.publicVisibilityDescription',
                {},
                { defaultValue: 'Allow anyone with the link to view this model.' },
              )}
            </p>
          </div>
          <label
            className={cm.cn(
              cm.cursorPointer,
              cm.position('relative'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
            )}
          >
            <input
              aria-label={t(
                'modelEditSharingCard.publicVisibilityLabel',
                {},
                { defaultValue: 'Public Visibility' },
              )}
              checked={isPublic}
              className={cm.cn(cm.srOnly, 'peer')}
              type="checkbox"
              value=""
              onChange={(e) => setIsPublic(e.target.checked)}
            />
            <div
              className={cm.cn(
                cm.w(11),
                cm.h(6),
                cm.bgColor('surface-container-high'),
                cm.when({ peer: 'focus' }).outline('none'),
                cm.cornerRadius('full'),
                'peer',
                cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                cm.when({ peer: 'checked', part: 'after' }).borderColor('surface'),
                cm.when({ part: 'after' }).content(''),
                cm.when({ part: 'after' }).position('absolute'),
                cm.when({ part: 'after' }).offset('top', { px: 2 }),
                cm.when({ part: 'after' }).offset('left', { px: 2 }),
                cm.when({ part: 'after' }).bgColor('surface'),
                cm.when({ part: 'after' }).borderColor('border-secondary'),
                cm.when({ part: 'after' }).borderWidth(),
                cm.when({ part: 'after' }).cornerRadius('full'),
                cm.when({ part: 'after' }).h(5),
                cm.when({ part: 'after' }).w(5),
                cm.when({ part: 'after' }).transition('all'),
                cm.when({ peer: 'checked' }).bgColor('primary'),
              )}
            ></div>
          </label>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('p', 4),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
            cm.opacity(60),
          )}
        >
          <div>
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'modelEditSharingCard.passwordProtectionLabel',
                {},
                { defaultValue: 'Password Protection' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'modelEditSharingCard.passwordProtectionDescription',
                {},
                { defaultValue: 'Require a password to access the viewer link.' },
              )}
            </p>
          </div>
          <label
            className={cm.cn(
              cm.cursorPointer,
              cm.position('relative'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
            )}
          >
            <input
              aria-label={t(
                'modelEditSharingCard.passwordProtectionLabel',
                {},
                { defaultValue: 'Password Protection' },
              )}
              className={cm.cn(cm.srOnly, 'peer')}
              disabled={true}
              type="checkbox"
              value=""
            />
            <div
              className={cm.cn(
                cm.w(11),
                cm.h(6),
                cm.bgColor('surface-container-high'),
                cm.when({ peer: 'focus' }).outline('none'),
                cm.cornerRadius('full'),
                'peer',
                cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                cm.when({ peer: 'checked', part: 'after' }).borderColor('surface'),
                cm.when({ part: 'after' }).content(''),
                cm.when({ part: 'after' }).position('absolute'),
                cm.when({ part: 'after' }).offset('top', { px: 2 }),
                cm.when({ part: 'after' }).offset('left', { px: 2 }),
                cm.when({ part: 'after' }).bgColor('surface'),
                cm.when({ part: 'after' }).borderColor('border-secondary'),
                cm.when({ part: 'after' }).borderWidth(),
                cm.when({ part: 'after' }).cornerRadius('full'),
                cm.when({ part: 'after' }).h(5),
                cm.when({ part: 'after' }).w(5),
                cm.when({ part: 'after' }).transition('all'),
                cm.when({ peer: 'checked' }).bgColor('primary'),
              )}
            ></div>
          </label>
        </div>
      </div>
    </div>
  )
}

export default ModelEditSharingCard
export { ModelEditSharingCard }
