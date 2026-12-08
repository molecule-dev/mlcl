import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function LoginEmailField({
  email,
  setEmail,
  error,
  formContext = 'login',
}: {
  email: string
  setEmail: (v: string) => void
  error: string | null
  formContext?: string
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <>
      {/* Email Field */}
      <div className={cm.fv4f3df6dd}>
        <label
          className={cm.cn(
            cm.sp('ml', 1),
            'font-sans-ui',
            cm.textSize({ rem: 0.7 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
          htmlFor={`${formContext}-email`}
        >
          {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
        </label>
        <div className={cm.fvdef3facc}>
          <input
            className={cm.cn(
              cm.sp('py', 3),
              cm.textSize('base'),
              cm.w('full'),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 30),
              cm.when({ on: 'focus' }).ring(0),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.transition('all'),
              'font-sans-ui',
              cm.when({ part: 'placeholder' }).textColor('outline', 50),
            )}
            data-mol-id={`input-${formContext}-email`}
            id={`${formContext}-email`}
            placeholder={t(
              'auth.passwordPlaceholderNameExample',
              {},
              { defaultValue: 'name@example.com' },
            )}
            name="email"
            autoComplete="email"
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!error}
          />
        </div>
        {error && (
          <p
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('mt', 1),
              cm.textSize('xs'),
              'font-sans-ui',
              cm.textColor('error'),
            )}
            role="alert"
            aria-live="polite"
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>error</span>
            {error}
          </p>
        )}
      </div>
    </>
  )
}

export default LoginEmailField
export { LoginEmailField }
