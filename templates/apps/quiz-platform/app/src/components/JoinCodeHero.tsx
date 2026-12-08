/**
 * Multiplayer lobby hero — displays the join code in a giant tabular-nums
 * monospace pill, a QR placeholder, a stack of joined-player avatars, and
 * the "live" pulse indicator. Used on HostLobby.
 *
 * Translated from personal-finance/NetWorthCard.tsx (gradient hero +
 * extrabold value + frosted-glass pill) and adapted to a game-board
 * silhouette per DESIGN.md.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type LobbyPlayer = {
  id: string
  name: string
  avatarSeed: string
}

export type JoinCodeHeroProps = {
  joinCode: string
  joinUrl: string
  players: LobbyPlayer[]
  maxPlayers: number
  startsInSeconds?: number
  onStart?: () => void
  onCopy?: () => void
}

export function JoinCodeHero({
  joinCode,
  joinUrl,
  players,
  maxPlayers,
  startsInSeconds,
  onStart,
  onCopy,
}: JoinCodeHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visibleAvatars = players.slice(0, 6)
  const overflow = Math.max(players.length - visibleAvatars.length, 0)

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia('primary'),
        cm.gradientTo({ var: '--quiz-gradient-to' }),
        cm.textColor('white'),
        cm.shadow('2xl'),
        cm.shadowColor('primary', 30),
        cm.sp('p', 10),
      )}
    >
      <span
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(80),
          cm.h(80),
          cm.cornerRadius('full'),
          cm.bgColor('amber-400', 25),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <span
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -20),
          cm.offset('top', -20),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ direction: 'col', gap: 8 }),
          cm.when({ from: 'lg' }).flexDirection('row'),
          cm.when({ from: 'lg' }).alignItems('stretch'),
        )}
      >
        <div className={cm.cn(cm.flex1)}>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.bgColor('emerald-400', 20),
              cm.backdropBlur('md'),
              cm.textColor('emerald-100'),
              cm.borderWidth(),
              cm.borderColor('emerald-300', undefined, 30),
              cm.sp('mb', 4),
            )}
          >
            <span
              className={cm.cn(
                cm.w(1.5),
                cm.h(1.5),
                cm.cornerRadius('full'),
                cm.bgColor('emerald-300'),
                cm.animation('pulse'),
              )}
            />
            {t('joinCodeHero.liveLabel', {}, { defaultValue: 'Lobby live' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 0.95 }),
              cm.sp('mb', 2),
            )}
          >
            {t('joinCodeHero.headline', {}, { defaultValue: 'Tell your players to jump in.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textColor('white', 80),
              cm.textSize('sm'),
              cm.when({ from: 'md' }).textSize('base'),
              cm.maxW('md'),
              cm.sp('mb', 6),
            )}
          >
            {t(
              'joinCodeHero.subhead',
              {},
              {
                defaultValue:
                  'Share the join code or scan the QR. The game starts the moment you fire the spark.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.display('inline-flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.when({ from: 'sm' }).sp('px', 6),
              cm.when({ from: 'sm' }).sp('py', 4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 20),
              cm.shadow('inner'),
              cm.sp('mb', 6),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('black'),
                cm.opacity(80),
              )}
            >
              {t('joinCodeHero.joinCodeLabel', {}, { defaultValue: 'Join code' })}
            </span>
            {/* Tracking must stay [0.25em] at every size — the e2e lobby spec
                locates the code via that exact class. Only the font scales. */}
            <span
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'sm' }).textSize('5xl'),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.letterSpacing({ em: 0.25 }),
                cm.textColor('amber-300'),
              )}
            >
              {joinCode}
            </span>
            <button
              type="button"
              onClick={onCopy}
              className={cm.cn(
                cm.sp('ml', 2),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.when({ on: 'hover' }).bgColor('surface', 25),
                cm.transition('colors'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              data-mol-id="btn-copy-join-code"
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 14 }),
                  cm.verticalAlign('middle'),
                  cm.sp('mr', 1),
                )}
                aria-hidden="true"
              >
                content_copy
              </span>
              {t('common.copy', {}, { defaultValue: 'Copy' })}
            </button>
          </div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('white', 70),
              cm.wordBreak('all'),
              cm.sp('mb', 6),
            )}
          >
            {t('joinCodeHero.joinUrlLabel', {}, { defaultValue: 'Or visit' })}{' '}
            <span className={cm.cn(cm.textColor('amber-200'), cm.fontFamily('mono'))}>
              {joinUrl}
            </span>
          </p>
          <button
            type="button"
            onClick={onStart}
            disabled={players.length === 0}
            className={cm.cn(
              cm.sp('px', 7),
              cm.sp('py', 3),
              cm.cornerRadius('2xl'),
              cm.bgColor('amber-400'),
              cm.textColor('amber-950'),
              cm.fontWeight('extrabold'),
              cm.textSize('sm'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.shadow('lg'),
              cm.shadowColor('amber-400', 30),
              cm.when({ on: 'hover' }).bgColor('amber-300'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(40),
              cm.when({ on: 'disabled' }).cursor('not-allowed'),
            )}
            data-mol-id="btn-start-game"
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 16 }),
                cm.verticalAlign('middle'),
                cm.sp('mr', 1),
              )}
              aria-hidden="true"
            >
              bolt
            </span>
            {t('joinCodeHero.startGame', {}, { defaultValue: 'Start the spark' })}
          </button>
        </div>
        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).w(72),
            cm.flexShrink(0),
            cm.flex({ direction: 'col', gap: 4 }),
          )}
        >
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 20),
              cm.sp('p', 5),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('black'),
                cm.opacity(80),
                cm.sp('mb', 3),
              )}
            >
              {t('joinCodeHero.qrLabel', {}, { defaultValue: 'Scan to join' })}
            </p>
            <div
              className={cm.cn(
                cm.w(36),
                cm.h(36),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.display('grid'),
                cm.gridColumns(7),
                cm.gridRows(7),
                cm.gap(0.5),
                cm.sp('p', 2),
              )}
            >
              {Array.from({ length: 49 }).map((_, i) => {
                const filled = (i * 17 + 3) % 5 < 3
                return (
                  <span
                    key={i}
                    className={
                      filled
                        ? cm.cn(
                            cm.bgColor({ var: '--quiz-gradient-from' }),
                            cm.cornerRadius({ px: 2 }),
                          )
                        : cm.bgColor('surface')
                    }
                  />
                )
              })}
            </div>
            {startsInSeconds !== undefined ? (
              <p
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.textColor('amber-200'),
                  cm.fontFamily('mono'),
                  cm.fontWeight('bold'),
                  cm.tabularNumbers,
                  cm.letterSpacing('widest'),
                )}
              >
                {Math.floor(startsInSeconds / 60)
                  .toString()
                  .padStart(1, '0')}
                :{(startsInSeconds % 60).toString().padStart(2, '0')}
              </p>
            ) : null}
          </div>
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 20),
              cm.sp('p', 5),
            )}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.sp('mb', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('black'),
                  cm.opacity(80),
                )}
              >
                {t('joinCodeHero.playersLabel', {}, { defaultValue: 'Players' })}
              </p>
              <p
                className={cm.cn(cm.textSize('sm'), cm.fontWeight('extrabold'), cm.tabularNumbers)}
              >
                {players.length}/{maxPlayers}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.spaceBetween(-2, 'horizontal'),
                cm.sp('mb', 3),
              )}
            >
              {visibleAvatars.map((p) => (
                <img
                  key={p.id}
                  src={`https://picsum.photos/seed/${p.avatarSeed}/64/64`}
                  alt={p.name}
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('full'),
                    cm.objectFit('cover'),
                    cm.ring(2),
                    cm.ringColor('primary'),
                  )}
                />
              ))}
              {overflow > 0 ? (
                <span
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('full'),
                    cm.bgColor('amber-400'),
                    cm.textColor('amber-950'),
                    cm.ring(2),
                    cm.ringColor('primary'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                  )}
                >
                  +{overflow}
                </span>
              ) : null}
            </div>
            <ul
              className={cm.cn(cm.textSize('xs'), cm.spaceBetween(1, 'vertical'), cm.opacity(90))}
            >
              {players.slice(-3).map((p) => (
                <li
                  key={`name-${p.id}`}
                  className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}
                >
                  <span
                    className={cm.cn(
                      cm.w(1.5),
                      cm.h(1.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('emerald-300'),
                      cm.animation('pulse'),
                    )}
                  />
                  {t(
                    'joinCodeHero.playerJoined',
                    { name: p.name },
                    { defaultValue: '{{name}} joined' },
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

export default JoinCodeHero
