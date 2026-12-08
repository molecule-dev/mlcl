import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const STEPS = ['welcome', 'household', 'diet'] as const
type Step = (typeof STEPS)[number]

/** localStorage key for the plan defaults picked during onboarding. */
export const PLAN_PREFS_KEY = 'simmer:plan-prefs'

export interface PlanPrefs {
  /** Default servings when a recipe joins the plan. */
  householdServings: number
  /** Diet tag used to sort recipe suggestions. */
  diet: 'everything' | 'vegetarian' | 'vegan' | 'gluten-free'
}

export function readPlanPrefs(): PlanPrefs {
  try {
    const raw = window.localStorage.getItem(PLAN_PREFS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlanPrefs>
      return {
        householdServings:
          typeof parsed.householdServings === 'number' && parsed.householdServings > 0
            ? parsed.householdServings
            : 2,
        diet: parsed.diet ?? 'everything',
      }
    }
  } catch (_error) {
    // Corrupt or unavailable storage: fall through to defaults.
  }
  return { householdServings: 2, diet: 'everything' }
}

const DIETS: ReadonlyArray<{ key: PlanPrefs['diet']; label: string; emoji: string }> = [
  { key: 'everything', label: 'Eat everything', emoji: '🍽️' },
  { key: 'vegetarian', label: 'Vegetarian', emoji: '🥗' },
  { key: 'vegan', label: 'Vegan', emoji: '🌱' },
  { key: 'gluten-free', label: 'Gluten-free', emoji: '🌾' },
]

const HOUSEHOLD_OPTIONS = [1, 2, 3, 4, 5, 6]

export function Onboarding() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [stepIndex, setStepIndex] = useState(0)
  const step: Step = STEPS[stepIndex] ?? 'welcome'
  const [household, setHousehold] = useState(2)
  const [diet, setDiet] = useState<PlanPrefs['diet']>('everything')

  const finish = (): void => {
    try {
      window.localStorage.setItem(
        PLAN_PREFS_KEY,
        JSON.stringify({ householdServings: household, diet } satisfies PlanPrefs),
      )
    } catch (_error) {
      // Preferences are a nicety — plan defaults fall back to 2 / everything.
    }
    navigate('/plan', { replace: true })
  }

  const next = (): void => {
    if (stepIndex < STEPS.length - 1) setStepIndex(stepIndex + 1)
    else finish()
  }
  const back = (): void => {
    if (stepIndex > 0) setStepIndex(stepIndex - 1)
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col' }),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 5),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('primary-container'),
        )}
      >
        <BrandWordmark as="span" />
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          {STEPS.map((s, i) => (
            <span
              key={s}
              aria-hidden="true"
              className={cm.cn(
                cm.h(2),
                cm.cornerRadius('full'),
                cm.transition('all'),
                i <= stepIndex
                  ? cm.cn(cm.w(8), cm.bgColor('primary'))
                  : cm.cn(cm.w(2), cm.bgColor('outline', 40)),
              )}
            />
          ))}
        </div>
      </header>

      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center' }),
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.flexFactor(1),
          cm.maxW('2xl'),
          cm.sp('mx', 'auto'),
          cm.w('full'),
        )}
      >
        {step === 'welcome' ? (
          <div className={cm.cn(cm.textAlign('center'))}>
            <div className={cm.cn(cm.textSize('7xl'), cm.sp('mb', 6))} aria-hidden="true">
              🍲
            </div>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'simmer.onboarding.welcome.heading',
                { app: APP_NAME },
                { defaultValue: 'Welcome to {{app}}' },
              )}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('md'),
                cm.sp('mx', 'auto'),
                cm.sp('mt', 3),
              )}
            >
              {t(
                'simmer.onboarding.welcome.body',
                {},
                {
                  defaultValue:
                    'Save the recipes you love, drop them onto the week, and shop from a list that writes itself.',
                },
              )}
            </p>
          </div>
        ) : null}

        {step === 'household' ? (
          <div className={cm.cn(cm.w('full'), cm.textAlign('center'))}>
            <div className={cm.cn(cm.textSize('6xl'), cm.sp('mb', 4))} aria-hidden="true">
              👨‍👩‍👧‍👦
            </div>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'simmer.onboarding.household.heading',
                {},
                { defaultValue: 'How many are you cooking for?' },
              )}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 2),
              )}
            >
              {t(
                'simmer.onboarding.household.body',
                {},
                { defaultValue: "We'll scale recipes and the grocery list to match." },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ wrap: 'wrap', justify: 'center', gap: 'sm' }),
                cm.sp('mt', 8),
              )}
            >
              {HOUSEHOLD_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  data-mol-id={`onboarding-household-${n}`}
                  aria-pressed={household === n}
                  onClick={() => setHousehold(n)}
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
                    cm.w(16),
                    cm.h(16),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(2),
                    cm.transition('all'),
                    household === n
                      ? cm.cn(
                          cm.borderColor('primary'),
                          cm.bgColor('primary-container'),
                          cm.textColor('on-primary-container'),
                          cm.fontWeight('bold'),
                        )
                      : cm.cn(
                          cm.borderColor('outline', undefined, 40),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).borderColor('primary', undefined, 60),
                        ),
                  )}
                >
                  <span className={cm.cn(cm.textSize('lg'))}>{n}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {step === 'diet' ? (
          <div className={cm.cn(cm.w('full'), cm.textAlign('center'))}>
            <div className={cm.cn(cm.textSize('6xl'), cm.sp('mb', 4))} aria-hidden="true">
              🥗
            </div>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('simmer.onboarding.diet.heading', {}, { defaultValue: 'Anything to skip?' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 2),
              )}
            >
              {t(
                'simmer.onboarding.diet.body',
                {},
                { defaultValue: 'Recipes tagged to match float to the top of your box.' },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
                cm.sp('mt', 8),
              )}
            >
              {DIETS.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  data-mol-id={`onboarding-diet-${d.key}`}
                  aria-pressed={diet === d.key}
                  onClick={() => setDiet(d.key)}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.w('full'),
                    cm.maxW('sm'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(2),
                    cm.transition('all'),
                    cm.textAlign('left'),
                    diet === d.key
                      ? cm.cn(
                          cm.borderColor('primary'),
                          cm.bgColor('primary-container'),
                          cm.textColor('on-primary-container'),
                          cm.fontWeight('semibold'),
                        )
                      : cm.cn(
                          cm.borderColor('outline', undefined, 40),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).borderColor('primary', undefined, 60),
                        ),
                  )}
                >
                  <span className={cm.cn(cm.textSize('2xl'))} aria-hidden="true">
                    {d.emoji}
                  </span>
                  {t(`simmer.onboarding.diet.${d.key}`, {}, { defaultValue: d.label })}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </main>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 5),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('primary-container'),
          cm.maxW('2xl'),
          cm.sp('mx', 'auto'),
          cm.w('full'),
        )}
      >
        <button
          type="button"
          data-mol-id="onboarding-back"
          onClick={back}
          disabled={stepIndex === 0 || !(stepIndex > 0)}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('medium'),
            cm.cornerRadius('lg'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(40),
          )}
        >
          {t('simmer.onboarding.back', {}, { defaultValue: 'Back' })}
        </button>
        <button
          type="button"
          data-mol-id="onboarding-next"
          onClick={next}
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('accent'),
            cm.textColor('on-accent'),
            cm.when({ on: 'hover' }).bgColor('accent', 90),
            cm.transition('colors'),
          )}
        >
          {stepIndex === STEPS.length - 1
            ? t('simmer.onboarding.start', {}, { defaultValue: 'Start planning' })
            : t('common.continue', {}, { defaultValue: 'Continue' })}
        </button>
      </footer>
    </div>
  )
}
