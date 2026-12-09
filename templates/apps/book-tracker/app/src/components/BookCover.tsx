import { getClassMap } from '@molecule/app-ui'

/**
 * Generated book cover — a colored "spine + front" card rendered from the
 * book's cover_style token. The gradient stops live in theme.css
 * (--color-cover-*); the spine rule + faded title lines give every cover a
 * physical-book feel without shipping image assets.
 */

export type CoverStyle = 'teal' | 'amber' | 'wine' | 'indigo' | 'forest' | 'slate' | 'plum' | 'clay'

export const COVER_STYLES: CoverStyle[] = [
  'teal',
  'amber',
  'wine',
  'indigo',
  'forest',
  'slate',
  'plum',
  'clay',
]

interface BookCoverProps {
  title: string
  author: string
  coverStyle?: string | null
  /** Tailwind height class for the cover (width follows the 2:3 ratio). */
  size?: 'sm' | 'md' | 'lg'
}

const SIZES: Record<NonNullable<BookCoverProps['size']>, string> = {
  get sm() {
    return getClassMap().h(20)
  },
  get md() {
    return getClassMap().h(28)
  },
  get lg() {
    return getClassMap().h(44)
  },
}

export function BookCover({ title, author, coverStyle, size = 'md' }: BookCoverProps) {
  const cm = getClassMap()
  const style = (COVER_STYLES as string[]).includes(coverStyle ?? '')
    ? (coverStyle as CoverStyle)
    : 'teal'
  const colorVar = `var(--color-cover-${style})`
  return (
    <div
      className={cm.cn(
        SIZES[size],
        cm.aspectRatio([2, 3]),
        cm.cornerRadius('md', 'right'),
        cm.cornerRadius('sm', 'left'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.flexShrink(0),
        cm.shadow('md'),
      )}
      style={{
        background: `linear-gradient(150deg, color-mix(in srgb, ${colorVar} 82%, white) 0%, ${colorVar} 100%)`,
      }}
      aria-hidden="true"
    >
      {/* Spine */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0, 'y'),
          cm.offset('left', 0),
          cm.w(1.5),
        )}
        style={{ background: 'rgba(0, 0, 0, 0.25)' }}
      />
      {/* Title block */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.justifyContent('center'),
          cm.alignItems('start'),
          cm.sp('px', 3),
          cm.textColor('white', 95),
        )}
      >
        <p
          className={cm.cn(
            size === 'lg' ? cm.textSize('base') : cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.lineHeight('tight'),
            cm.lineClamp(3),
          )}
          style={{ fontFamily: 'var(--font-headline)' }}
        >
          {title}
        </p>
        <p
          className={cm.cn(
            size === 'lg' ? cm.textSize('xs') : cm.textSize({ px: 8 }),
            cm.sp('mt', 1),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 70),
            cm.textTruncate,
            cm.maxW('full'),
          )}
        >
          {author}
        </p>
        {size === 'lg' ? (
          <div
            className={cm.cn(
              cm.sp('mt', 3),
              cm.w(8),
              cm.borderWidth(2, 'top'),
              cm.borderColor('white', undefined, 40),
            )}
          />
        ) : null}
      </div>
    </div>
  )
}
