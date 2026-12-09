import { useEffect, useRef, useState } from 'react'

import { getClassMap } from '@molecule/app-ui'

/** Per-letter feedback — mirrors the API's guesses.feedback JSONB array. */
export type LetterFeedback = 'correct' | 'present' | 'absent'

export const WORD_LENGTH = 5
export const MAX_GUESSES = 6

export interface BoardGuess {
  word: string
  feedback: LetterFeedback[]
}

interface PuzzleBoardProps {
  guesses: BoardGuess[]
  /** Letters typed into the active row (not yet submitted). */
  currentInput?: string
  /** True briefly after an invalid-word rejection — shakes the active row. */
  shake?: boolean
  wordLength?: number
  maxGuesses?: number
  /** Disable flip-in animation (static boards: HowToPlay, Landing). */
  animate?: boolean
}

const tileBase = () => {
  const cm = getClassMap()
  return cm.cn(
    cm.w({ rem: 3 }),
    cm.h({ rem: 3 }),
    cm.cornerRadius('lg'),
    cm.textSize('2xl'),
    cm.fontWeight('bold'),
    cm.textTransform('uppercase'),
    cm.display('flex'),
    cm.alignItems('center'),
    cm.justifyContent('center'),
    cm.userSelect('none'),
  )
}

const tileEmpty = () => {
  const cm = getClassMap()
  return cm.cn(
    cm.borderWidth(2),
    cm.borderColor('outline', undefined, 40),
    cm.textColor('on-surface'),
  )
}
const tileFilled = () => {
  const cm = getClassMap()
  return cm.cn(cm.borderWidth(2), cm.borderColor('outline'), cm.textColor('on-surface'))
}

function tileClass(state: LetterFeedback): string {
  const cm = getClassMap()
  if (state === 'correct')
    return cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.borderColor('primary'))
  if (state === 'present')
    return cm.cn(cm.bgColor('secondary'), cm.textColor('on-secondary'), cm.borderColor('secondary'))
  return cm.cn(
    cm.bgColor({ var: '--puzzle-tile-absent' }),
    cm.textColor('white'),
    cm.borderColor('transparent'),
  )
}

/**
 * The 6x5 guess grid. Submitted rows flip in letter-by-letter (staggered
 * rotateX transition); the flip is skipped when animate={false} so static
 * boards on marketing pages render fully colored immediately.
 */
export function PuzzleBoard({
  guesses,
  currentInput = '',
  shake = false,
  wordLength = WORD_LENGTH,
  maxGuesses = MAX_GUESSES,
  animate = true,
}: PuzzleBoardProps) {
  const cm = getClassMap()
  // Rows whose flip has completed. The newest submitted row starts un-flipped
  // (neutral border, letter visible) and crosses to its feedback colors once
  // the row is counted — the transition between the two class sets IS the flip.
  const [flippedRows, setFlippedRows] = useState(guesses.length)
  const prevCount = useRef(guesses.length)

  useEffect(() => {
    if (!animate) {
      setFlippedRows(guesses.length)
      return
    }
    if (guesses.length > prevCount.current) {
      // Long enough for the stagger (5 letters x 120ms) + the flip itself.
      const timer = setTimeout(() => setFlippedRows(guesses.length), 5 * 120 + 420)
      prevCount.current = guesses.length
      return () => clearTimeout(timer)
    }
    prevCount.current = guesses.length
    setFlippedRows(guesses.length)
  }, [guesses.length, animate])

  // Invalid-word shake — Web Animations API: a per-frame transform no static
  // class can express, and it cleans itself up (no class juggling).
  const shakeRowRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!shake || !shakeRowRef.current) return
    shakeRowRef.current.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-10px)' },
        { transform: 'translateX(10px)' },
        { transform: 'translateX(-6px)' },
        { transform: 'translateX(6px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 420, easing: 'ease-in-out' },
    )
  }, [shake])

  const rows = Array.from({ length: maxGuesses }, (_, row) => {
    const guess = guesses[row]
    const isActive = !guess && row === guesses.length
    return (
      <div
        key={row}
        ref={isActive ? shakeRowRef : undefined}
        className={cm.cn(cm.flex({ align: 'center', justify: 'center', gap: 1.5 }))}
        data-mol-id={isActive ? 'board-active-row' : undefined}
      >
        {Array.from({ length: wordLength }, (_, col) => {
          if (guess) {
            const letter = guess.word[col] ?? ''
            const revealed = !animate || row < flippedRows
            return (
              <div
                key={col}
                className={cm.cn(
                  tileBase(),
                  cm.transition('transform'),
                  cm.duration(500),
                  cm.preserve3d,
                  revealed ? tileClass(guess.feedback[col]) : tileFilled(),
                  revealed ? '' : cm.rotateX(90),
                )}
                style={revealed ? undefined : { transitionDelay: `${col * 120}ms` }}
              >
                {revealed ? letter : ''}
              </div>
            )
          }
          const typed = isActive ? currentInput[col] : undefined
          return (
            <div
              key={col}
              className={cm.cn(tileBase(), typed ? tileFilled() : tileEmpty())}
              data-mol-id={isActive ? `board-tile-${col}` : undefined}
            >
              {typed ?? ''}
            </div>
          )
        })}
      </div>
    )
  })

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 1.5 }))}>{rows}</div>
  )
}

export default PuzzleBoard
