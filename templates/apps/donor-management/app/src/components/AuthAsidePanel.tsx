import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Marketing aside for the auth views — the stacked equivalent of the
 * Stitch design's left panel: compliance eyebrow, mission headline
 * (rendered as an `<h2>`; the AuthBrandHeader wordmark stays the page's
 * single `<h1>`), and the trust-badge row. Copy comes from the design via
 * per-view props so each auth screen carries its own headline.
 */
export function AuthAsidePanel({
  eyebrowKey,
  eyebrowDefault,
  headlineKey,
  headlineDefault,
}: {
  eyebrowKey: string
  eyebrowDefault: string
  headlineKey: string
  headlineDefault: string
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const BADGES = [
    {
      icon: 'lock',
      key: 'auth.aside.badgeEncryption',
      def: 'AES-256 encrypted donor vault',
    },
    {
      icon: 'verified_user',
      key: 'auth.aside.badgeSoc2',
      def: 'SOC-2 Type II certified',
    },
    {
      icon: 'volunteer_activism',
      key: 'auth.aside.badgeTrusted',
      def: 'Trusted by 1,800+ 501(c)(3) nonprofits',
    },
  ] as const
  return (
    <section
      data-mol-id="auth-aside"
      className={cm.cn(
        cm.sp('mb', 8),
        cm.sp('px', 2),
        cm.textCenter,
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.alignItems('center'),
        cm.gap(3),
      )}
    >
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('primary'),
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('sm'),
            cm.verticalAlign('middle'),
            cm.sp('mr', 1),
          )}
          aria-hidden="true"
        >
          verified_user
        </span>
        {t(eyebrowKey, {}, { defaultValue: eyebrowDefault })}
      </p>
      <h2
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.fontFamily('display'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
          cm.maxW('xl'),
        )}
      >
        {t(headlineKey, {}, { defaultValue: headlineDefault })}
      </h2>
      <ul className={cm.cn(cm.flex({ gap: 'md', wrap: 'wrap' }), cm.justifyContent('center'))}>
        {BADGES.map((b) => (
          <li
            key={b.key}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('sm'))}
              aria-hidden="true"
            >
              {b.icon}
            </span>
            {t(b.key, {}, { defaultValue: b.def })}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default AuthAsidePanel
