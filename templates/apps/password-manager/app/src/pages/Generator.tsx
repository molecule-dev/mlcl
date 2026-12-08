import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { GeneratedPasswordCard } from '../components/GeneratedPasswordCard.js'
import {
  entropyBitsFor,
  generatePassphrase,
  generatePassword,
  generatePin,
  type GeneratorMode,
  type PasswordOpts,
  strengthFor,
} from '../lib/generateSecret.js'

interface HistoryRow {
  value: string
  strength: 1 | 2 | 3 | 4
  generatedAt: number
}

function relativeAge(ms: number): string {
  const diff = Date.now() - ms
  if (diff < 5_000) return 'Just now'
  if (diff < 60_000) return `${Math.floor(diff / 1000)}s ago`
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)}m ago`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`
  return `${Math.floor(diff / 86_400_000)}d ago`
}

const INITIAL_OPTS: PasswordOpts = {
  length: 20,
  uppercase: true,
  lowercase: true,
  digits: true,
  symbols: true,
  avoidAmbiguous: true,
  requireEach: true,
}

export function Generator() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [mode, setMode] = useState<GeneratorMode>('password')
  const [length, setLength] = useState(20)
  const [pinLength, setPinLength] = useState(6)
  const [words, setWords] = useState(5)
  const [uppercase, setUppercase] = useState(true)
  const [lowercase, setLowercase] = useState(true)
  const [digits, setDigits] = useState(true)
  const [symbols, setSymbols] = useState(true)
  const [avoidAmbig, setAvoidAmbig] = useState(true)
  const [requireEach, setRequireEach] = useState(true)

  const [generated, setGenerated] = useState<{ value: string; bits: number }>(() => {
    const value = generatePassword(INITIAL_OPTS)
    return { value, bits: entropyBitsFor('password', value, INITIAL_OPTS) }
  })
  const value = generated.value
  const entropyBits = generated.bits
  const [history, setHistory] = useState<HistoryRow[]>([])

  const regenerate = useCallback(() => {
    const opts: PasswordOpts = {
      length,
      uppercase,
      lowercase,
      digits,
      symbols,
      avoidAmbiguous: avoidAmbig,
      requireEach,
    }
    let next = ''
    if (mode === 'password') next = generatePassword(opts)
    else if (mode === 'passphrase') next = generatePassphrase(words)
    else next = generatePin(pinLength)
    if (next) {
      setGenerated({ value: next, bits: entropyBitsFor(mode, next, opts) })
      // Domain analytics — shape metadata only, NEVER the generated value.
      void track({
        name: 'password.generated',
        properties: {
          mode,
          length: mode === 'passphrase' ? words : mode === 'pin' ? pinLength : length,
        },
      })
      setHistory((prev) =>
        [{ value: next, strength: strengthFor(next), generatedAt: Date.now() }, ...prev].slice(
          0,
          10,
        ),
      )
    }
  }, [
    mode,
    length,
    words,
    pinLength,
    uppercase,
    lowercase,
    digits,
    symbols,
    avoidAmbig,
    requireEach,
  ])

  const strength = strengthFor(value)
  const entropyQuality =
    entropyBits >= 80
      ? t('generator.quality.veryStrong', {}, { defaultValue: 'very strong' })
      : entropyBits >= 60
        ? t('generator.quality.strong', {}, { defaultValue: 'strong' })
        : entropyBits >= 40
          ? t('generator.quality.fair', {}, { defaultValue: 'fair' })
          : t('generator.quality.weak', {}, { defaultValue: 'weak' })
  const entropy = t(
    'generator.entropyLabel',
    { bits: entropyBits, quality: entropyQuality },
    { defaultValue: '{{bits}} bits of entropy · {{quality}}' },
  )

  const modeBtn = (id: GeneratorMode, labelKey: string, defaultLabel: string) => {
    const active = mode === id
    return (
      <button
        key={id}
        type="button"
        onClick={() => setMode(id)}
        className={cm.cn(
          cm.sp('px', 4),
          cm.fontWeight('medium'),
          cm.textSize('sm'),
          cm.cornerRadius('md'),
          cm.sp('py', 1.5),
          cm.transition('colors'),
          active
            ? cm.cn(cm.bgColor('surface'), cm.textColor('primary'), cm.shadow('sm'))
            : cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              ),
        )}
      >
        {t(labelKey, {}, { defaultValue: defaultLabel })}
      </button>
    )
  }

  const charToggle = (
    on: boolean,
    setOn: (v: boolean) => void,
    labelKey: string,
    defaultLabel: string,
  ) => (
    <label
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'sm' }),
        cm.sp('p', 3),
        cm.cursorPointer,
        cm.cornerRadius('lg'),
        cm.borderWidth(),
        cm.borderColor('primary-light', undefined, 40),
        cm.bgColor('surface-container-low', 60),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
      )}
    >
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => setOn(e.target.checked)}
        className={cm.cn(
          cm.w(5),
          cm.h(5),
          cm.cornerRadius('md'),
          cm.textColor('primary'),
          cm.when({ on: 'focus' }).ringColor('primary'),
        )}
      />
      <span
        className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.textColor('on-surface'))}
      >
        {t(labelKey, {}, { defaultValue: defaultLabel })}
      </span>
    </label>
  )

  const switchToggle = (
    on: boolean,
    setOn: (v: boolean) => void,
    labelKey: string,
    defaultLabel: string,
  ) => (
    <label
      className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.cursorPointer, 'group')}
    >
      <span
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('on-surface'),
          cm.when({ group: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        {t(labelKey, {}, { defaultValue: defaultLabel })}
      </span>
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => setOn(e.target.checked)}
        className={cm.srOnly}
      />
      <span
        className={cm.cn(
          cm.w(10),
          cm.h(6),
          cm.cornerRadius('full'),
          cm.position('relative'),
          cm.transition('colors'),
          cm.shadow('inner'),
          on ? cm.bgColor('primary') : cm.bgColor('surface-container'),
        )}
        aria-hidden="true"
      >
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 1),
            cm.w(4),
            cm.h(4),
            cm.bgColor('surface'),
            cm.cornerRadius('full'),
            cm.shadow('sm'),
            cm.transition('all'),
            on ? cm.offset('right', 1) : cm.offset('left', 1),
          )}
        />
      </span>
    </label>
  )

  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.when({ from: 'md' }).sp('p', 8),
        cm.flex({ direction: 'col', gap: 'xl' }),
        cm.maxW('5xl'),
        cm.sp('mx', 'auto'),
      )}
    >
      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary-dark'),
          )}
        >
          {t('generator.eyebrow', {}, { defaultValue: 'Vault · Generator' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('generator.heading', {}, { defaultValue: 'Password generator' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}>
          {t(
            'generator.subhead',
            {},
            {
              defaultValue:
                'Create unguessable passwords, one-time codes, and passphrases — all locally on your device.',
            },
          )}
        </p>
      </header>

      <GeneratedPasswordCard
        password={value || '—'}
        strength={strength}
        entropyLabel={entropy}
        onRegenerate={regenerate}
        onUseInLogin={() => navigate('/vault/new', { state: { generatedPassword: value } })}
      />

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.alignItems('start'),
        )}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.when({ from: 'lg' }).columnSpan(7),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 30),
            cm.shadow('sm'),
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('generator.customize', {}, { defaultValue: 'Customize' })}
          </h3>

          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('p', 1),
              cm.alignSelf('start'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
            )}
          >
            {modeBtn('password', 'generator.mode.password', 'Password')}
            {modeBtn('passphrase', 'generator.mode.passphrase', 'Passphrase')}
            {modeBtn('pin', 'generator.mode.pin', 'PIN')}
          </div>

          {mode === 'password' && (
            <>
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                  <label
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('generator.length', {}, { defaultValue: 'Length' })}
                  </label>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.bgColor('primary-light'),
                      cm.textColor('primary-dark'),
                      cm.cornerRadius('md'),
                    )}
                  >
                    {length}
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={64}
                  value={length}
                  onChange={(e) => setLength(Number(e.target.value))}
                  className={cm.cn(cm.w('full'), cm.accentColor('primary'))}
                />
              </div>

              <div
                className={cm.cn(
                  cm.grid({ gap: 'sm' }),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                )}
              >
                {charToggle(uppercase, setUppercase, 'generator.upper', 'Uppercase (A-Z)')}
                {charToggle(lowercase, setLowercase, 'generator.lower', 'Lowercase (a-z)')}
                {charToggle(digits, setDigits, 'generator.digits', 'Numbers (0-9)')}
                {charToggle(symbols, setSymbols, 'generator.symbols', 'Symbols (!@#$)')}
              </div>

              <div
                className={cm.cn(
                  cm.sp('pt', 4),
                  cm.flex({ direction: 'col', gap: 'md' }),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('surface-container'),
                )}
              >
                {switchToggle(
                  avoidAmbig,
                  setAvoidAmbig,
                  'generator.avoidAmbig',
                  'Avoid ambiguous chars (l, 1, O, 0)',
                )}
                {switchToggle(
                  requireEach,
                  setRequireEach,
                  'generator.requireEach',
                  'Require at least one of each',
                )}
              </div>
            </>
          )}

          {mode === 'passphrase' && (
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <label
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('generator.words', {}, { defaultValue: 'Word count' })}
                </label>
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.bgColor('primary-light'),
                    cm.textColor('primary-dark'),
                    cm.cornerRadius('md'),
                  )}
                >
                  {words}
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={8}
                value={words}
                onChange={(e) => setWords(Number(e.target.value))}
                className={cm.cn(cm.w('full'), cm.accentColor('primary'))}
              />
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'generator.passphraseHint',
                  {},
                  { defaultValue: 'Hyphen-separated words from a curated word list.' },
                )}
              </p>
            </div>
          )}

          {mode === 'pin' && (
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <label
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('generator.pinLength', {}, { defaultValue: 'PIN length' })}
                </label>
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.bgColor('primary-light'),
                    cm.textColor('primary-dark'),
                    cm.cornerRadius('md'),
                  )}
                >
                  {pinLength}
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={12}
                value={pinLength}
                onChange={(e) => setPinLength(Number(e.target.value))}
                className={cm.cn(cm.w('full'), cm.accentColor('primary'))}
              />
            </div>
          )}
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col', gap: 'md' }),
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 30),
            cm.shadow('sm'),
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('generator.recent', {}, { defaultValue: 'Recent generated' })}
          </h3>
          {history.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('p', 4),
                cm.textCenter,
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
              data-testid="generator-history-empty"
            >
              {t(
                'generator.historyEmpty',
                {},
                { defaultValue: 'Generate something to populate history.' },
              )}
            </p>
          ) : (
            <ul
              className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}
              data-testid="generator-history"
            >
              {history.map((row, i) => (
                <li
                  key={`${row.generatedAt}-${i}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('p', 3),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                    'group',
                    cm.borderWidth(),
                    cm.borderColor('transparent'),
                    cm.when({ on: 'hover' }).borderColor('surface-container'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.overflow('hidden'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(2),
                        cm.h(2),
                        cm.cornerRadius('full'),
                        cm.flexShrink(0),
                        row.strength === 4
                          ? cm.bgColor('emerald-500')
                          : row.strength === 3
                            ? cm.bgColor('emerald-400')
                            : row.strength === 2
                              ? cm.bgColor('amber-500')
                              : cm.bgColor('red-500'),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.fontWeight('medium'),
                        cm.textSize('sm'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface'),
                        cm.textTruncate,
                      )}
                    >
                      {row.value}
                    </span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.flexShrink(0),
                    )}
                  >
                    {relativeAge(row.generatedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.sp('pt', 3),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('surface-container'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              lock
            </span>
            {t('generator.historyLocal', {}, { defaultValue: 'History never leaves this device.' })}
          </p>
        </section>
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('indigo-950'),
          cm.textColor('white'),
          cm.cornerRadius('2xl'),
          cm.shadow('inner'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('mb', 4),
            cm.textColor('emerald-300'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            analytics
          </span>
          <h3
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('generator.audit', {}, { defaultValue: 'Password audit' })}
          </h3>
        </div>
        <div
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.divider('x'),
            cm.dividerColor('indigo-900'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xs' }),
              cm.sp('px', 4),
              cm.when({ first: true }).sp('pl', 0),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('indigo-300'),
              )}
            >
              {t('generator.metric.session', {}, { defaultValue: 'Generated this session' })}
            </span>
            <span
              className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.textColor('white'))}
              data-testid="generator-session-count"
            >
              {history.length}
            </span>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('px', 4))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('indigo-300'),
              )}
            >
              {t('generator.metric.last', {}, { defaultValue: 'Most recent' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('mono'),
                cm.textColor('emerald-300'),
                cm.textTruncate,
              )}
            >
              {history[0]?.value ?? '—'}
            </span>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('px', 4))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('indigo-300'),
              )}
            >
              {t('generator.metric.avgLen', {}, { defaultValue: 'Avg length' })}
            </span>
            <span
              className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.textColor('white'))}
            >
              {history.length === 0
                ? '—'
                : Math.round(history.reduce((s, h) => s + h.value.length, 0) / history.length)}
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('indigo-400'),
                  cm.fontWeight('medium'),
                  cm.sp('ml', 1),
                )}
              >
                {t('generator.metric.chars', {}, { defaultValue: 'chars' })}
              </span>
            </span>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('px', 4))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('indigo-300'),
              )}
            >
              {t('generator.metric.currentEntropy', {}, { defaultValue: 'Current entropy' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.textColor('emerald-300'),
              )}
            >
              {entropyBits}
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('emerald-400'),
                  cm.fontWeight('medium'),
                  cm.sp('ml', 1),
                )}
              >
                {t('generator.metric.bits', {}, { defaultValue: 'bits' })}
              </span>
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}

export default Generator
