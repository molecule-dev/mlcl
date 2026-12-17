/**
 * Calendars, bookable slots and event creation for the signed-in user.
 *
 * Mount at `/api/calendar` (after `/api/calendar/connect`):
 *
 *   GET  /status      → { connected }
 *   GET  /calendars   → { calendars }  the user's Google calendars
 *   GET  /slots       → { slots }      free slots of `duration` minutes across the
 *                                      chosen calendars, inside [timeMin, timeMax)
 *   POST /events      → 201 { event }  books a slot (re-checks it is still free)
 *
 * All calls go through the bonded `@molecule/api-calendar` provider (Google here)
 * with the CALLER's own stored tokens, via `withCalendarCredentials()`, which also
 * saves the rotated tokens the provider hands back.
 */
import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { getLogger } from '@molecule/api-bond'
import { createEvent, findFreeSlots, listCalendars } from '@molecule/api-calendar'
import { t } from '@molecule/api-i18n'

import { isInsideFreeGap, splitIntoSlots } from '../lib/booking-slots.js'
import { isConnected, withCalendarCredentials } from '../lib/calendar-connections.js'

const logger = getLogger()

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

const MAX_WINDOW_MS = 14 * 24 * 60 * 60 * 1000
const MAX_EVENT_MS = 8 * 60 * 60 * 1000

const isTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch (_error) {
    return false
  }
}

const calendarIdsParam = z
  .string()
  .transform((raw) =>
    raw
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.string().min(1).max(320)).min(1).max(10))

const slotsQuery = z
  .object({
    calendarIds: calendarIdsParam,
    timeMin: z.iso.datetime({ offset: true }),
    timeMax: z.iso.datetime({ offset: true }),
    duration: z.coerce.number().int().min(15).max(240),
  })
  .refine((q) => Date.parse(q.timeMax) > Date.parse(q.timeMin), { path: ['timeMax'] })
  .refine((q) => Date.parse(q.timeMax) - Date.parse(q.timeMin) <= MAX_WINDOW_MS, {
    path: ['timeMax'],
  })

const eventBody = z
  .object({
    calendarId: z.string().min(1).max(320),
    // Calendars whose busy time must not overlap the booking (defaults to `calendarId`).
    busyCalendarIds: z.array(z.string().min(1).max(320)).max(10).optional(),
    summary: z.string().trim().min(1).max(200),
    description: z.string().trim().max(4000).optional(),
    start: z.iso.datetime({ offset: true }),
    end: z.iso.datetime({ offset: true }),
    timeZone: z.string().min(1).max(64).refine(isTimeZone),
    attendees: z.array(z.email().max(320)).max(20).optional(),
  })
  .refine((b) => Date.parse(b.end) > Date.parse(b.start), { path: ['end'] })
  .refine((b) => Date.parse(b.end) - Date.parse(b.start) <= MAX_EVENT_MS, { path: ['end'] })
  .refine((b) => Date.parse(b.start) > Date.now(), { path: ['start'] })

const notConnected = (res: Response): void => {
  res.status(409).json({
    error: t('calendar.notConnected', undefined, {
      defaultValue: 'Connect your Google Calendar first.',
    }),
    code: 'calendar_not_connected',
  })
}

const providerFailed = (res: Response, error: unknown): void => {
  logger.error('calendar: provider call failed', error)
  res.status(502).json({
    error: t('calendar.providerFailed', undefined, {
      defaultValue: 'Google Calendar did not respond. Try again, or reconnect your calendar.',
    }),
  })
}

const router = Router()

router.get('/status', requireAuth, async (_req, res) => {
  res.json({ connected: await isConnected(res.locals.session.userId as string) })
})

router.get('/calendars', requireAuth, async (_req, res) => {
  const userId = res.locals.session.userId as string
  try {
    const result = await withCalendarCredentials(userId, (creds) => listCalendars(creds))
    if (!result) return notConnected(res)
    res.json({
      calendars: result.data.map((c) => ({
        id: c.id,
        summary: c.summary,
        primary: Boolean(c.primary),
        timeZone: c.timeZone ?? null,
      })),
    })
  } catch (error) {
    providerFailed(res, error)
  }
})

router.get('/slots', requireAuth, async (req, res) => {
  const userId = res.locals.session.userId as string
  const parsed = slotsQuery.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({
      error: t('calendar.invalidWindow', undefined, {
        defaultValue:
          'Pick at least one calendar, a duration of 15–240 minutes and a window of up to 14 days.',
      }),
    })
    return
  }
  const { calendarIds, timeMin, timeMax, duration } = parsed.data
  try {
    const result = await withCalendarCredentials(userId, (creds) =>
      findFreeSlots(creds, calendarIds, { timeMin, timeMax, durationMinutes: duration }),
    )
    if (!result) return notConnected(res)
    // Only the slots go to the client — not the busy blocks of the user's calendars.
    res.json({ slots: splitIntoSlots(result.data.freeSlots, duration) })
  } catch (error) {
    providerFailed(res, error)
  }
})

router.post('/events', requireAuth, async (req, res) => {
  const userId = res.locals.session.userId as string
  const parsed = eventBody.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('calendar.invalidEvent', undefined, {
        defaultValue: 'Give the event a title and a future start and end time.',
      }),
    })
    return
  }
  const body = parsed.data
  const durationMinutes = Math.round((Date.parse(body.end) - Date.parse(body.start)) / 60_000)

  try {
    // Re-check availability at booking time: the slot list on screen may be
    // minutes old, and someone else may have booked the same time since.
    const free = await withCalendarCredentials(userId, (creds) =>
      findFreeSlots(creds, body.busyCalendarIds ?? [body.calendarId], {
        timeMin: body.start,
        timeMax: body.end,
        durationMinutes,
      }),
    )
    if (!free) return notConnected(res)
    if (!isInsideFreeGap(free.data.freeSlots, body.start, body.end)) {
      res.status(409).json({
        error: t('calendar.slotTaken', undefined, {
          defaultValue: 'That time is no longer free. Pick another slot.',
        }),
        code: 'slot_taken',
      })
      return
    }

    const created = await withCalendarCredentials(userId, (creds) =>
      createEvent(creds, body.calendarId, {
        summary: body.summary,
        description: body.description,
        start: body.start,
        end: body.end,
        timeZone: body.timeZone,
        attendees: body.attendees?.map((email) => ({ email })),
      }),
    )
    if (!created) return notConnected(res)
    const event = created.data
    res.status(201).json({
      event: {
        id: event.id ?? null,
        summary: event.summary,
        start: event.start,
        end: event.end,
        timeZone: event.timeZone ?? body.timeZone,
        hangoutLink: event.hangoutLink ?? null,
      },
    })
  } catch (error) {
    providerFailed(res, error)
  }
})

export default router
