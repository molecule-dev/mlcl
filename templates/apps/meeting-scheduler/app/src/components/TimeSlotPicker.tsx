import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface TimeSlot {
  /** ISO string (e.g. 2026-04-30T14:00:00Z). */
  start: string
  /** ISO string. */
  end: string
  /** True if the slot is unavailable (rendered greyed-out). */
  unavailable?: boolean
}

interface TimeSlotPickerProps {
  /** Slots for the currently-selected day. */
  slots: ReadonlyArray<TimeSlot>
  /** ISO string of the currently-selected slot, if any. */
  selectedStart?: string | null
  /** Click handler — receives the slot ISO start. */
  onSelect: (start: string) => void
}

function formatTime(iso: string) {
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  } catch (_error) {
    // time formatting is best-effort; fall back to the raw ISO string if the locale API throws
    return iso
  }
}

/**
 * Public-facing time-slot picker — vertical stack of pill buttons in the
 * Time font, primary border on hover, primary fill when selected, muted
 * surface-secondary for unavailable. Drives the /book/:slug screen.
 *
 * Built to DESIGN.md "Time Slot Picker (public booking page)" spec:
 * 8px gap, 44px height, primary border on hover, primary bg on select.
 */
export function TimeSlotPicker({ slots, selectedStart, onSelect }: TimeSlotPickerProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (slots.length === 0) {
    return (
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.sp('p', 8),
          cm.textCenter,
          cm.gap(3),
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderStyle('dashed'),
          cm.borderColor('outline-variant'),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('primary', 60))}
          aria-hidden="true"
        >
          event_busy
        </span>
        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('on-surface'))}>
          {t('timeSlotPicker.empty.title', {}, { defaultValue: 'No times available' })}
        </p>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.maxW({ px: 280 }),
          )}
        >
          {t(
            'timeSlotPicker.empty.subtitle',
            { app: APP_NAME },
            { defaultValue: 'Try a different day — {{app}} opens new slots every morning.' },
          )}
        </p>
      </div>
    )
  }

  return (
    <div
      role="listbox"
      aria-label={t('timeSlotPicker.label', {}, { defaultValue: 'Available times' })}
      className={cm.cn(cm.stack(2))}
    >
      {slots.map((slot) => {
        const isSelected = slot.start === selectedStart
        const isUnavailable = !!slot.unavailable
        return (
          <button
            key={slot.start}
            type="button"
            role="option"
            aria-selected={isSelected}
            disabled={isUnavailable}
            onClick={() => !isUnavailable && onSelect(slot.start)}
            className={cm.cn(
              cm.w('full'),
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 4),
              cm.fontWeight('semibold'),
              cm.h(11),
              cm.fontFamily('mono'),
              cm.tabularNumbers,
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.transition('colors'),
              isUnavailable
                ? cm.cn(
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface-variant', 50),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.cursor('not-allowed'),
                  )
                : isSelected
                  ? cm.cn(
                      cm.bgColor('primary'),
                      cm.textColor('white'),
                      cm.borderColor('primary'),
                      cm.shadow('md'),
                      cm.shadowColor('primary', 20),
                    )
                  : cm.cn(
                      cm.bgColor('surface'),
                      cm.textColor('on-surface'),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'hover' }).bgColor('primary', 5),
                      cm.when({ on: 'hover' }).borderColor('primary'),
                    ),
            )}
          >
            <span>{formatTime(slot.start)}</span>
            {isSelected ? (
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                check_circle
              </span>
            ) : isUnavailable ? (
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('bold'),
                )}
              >
                {t('timeSlotPicker.unavailable', {}, { defaultValue: 'Booked' })}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export default TimeSlotPicker
