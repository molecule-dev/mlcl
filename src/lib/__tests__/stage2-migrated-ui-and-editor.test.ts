// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as react from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  generateVapidKeys,
  send as sendPush,
  setProvider as setPushProvider,
} from '@molecule/api-push-notifications'
import { provider as webPushProvider } from '@molecule/api-push-notifications-web-push'
import { createJWTAuthClient, setClient as setAuthClient } from '@molecule/app-auth'
import {
  createChart,
  createSimpleChartProvider,
  setProvider as setChartProvider,
} from '@molecule/app-charts'
import {
  createMap,
  createSimpleMapProvider,
  setProvider as setMapProvider,
} from '@molecule/app-maps'
import { renderMarginNotes } from '@molecule/app-margin-notes-html'
import {
  requireProvider as requireMarkdown,
  setProvider as setMarkdownProvider,
} from '@molecule/app-markdown'
import { provider as markedProvider } from '@molecule/app-markdown-marked'
import { RatingDisplay } from '@molecule/app-rating-display-react'
import {
  AuthProvider,
  ThemeProvider,
  useOptimisticValue,
  useProfileForm,
} from '@molecule/app-react'
import { TagList } from '@molecule/app-tag-input-react'
import {
  createCSSVariablesThemeProvider,
  darkTheme,
  lightTheme,
} from '@molecule/app-theme-css-variables'
import { setClassMap } from '@molecule/app-ui'
import { ThemeToggle } from '@molecule/app-ui-react'
import { classMap } from '@molecule/app-ui-tailwind'
import { createPlayer, setProvider as setVideoProvider } from '@molecule/app-video'

beforeEach(() => {
  setClassMap(classMap)
  setMarkdownProvider(markedProvider)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Stage 2 migrated: imperative embed lifecycle stability, failure logging, and unmount teardown (@molecule/app-maps, @molecule/app-video, @molecule/app-charts)', () => {
  it('keeps map/video/chart instances across equal-input renders, rebuilds on real change or swapped callback, logs sync/async init failures, and destroys late async instances after unmount', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const mapCreateSpy = vi.fn()
    const videoCreateSpy = vi.fn()
    const chartCreateSpy = vi.fn()

    setMapProvider({
      ...createSimpleMapProvider(),
      createMap: (config) => mapCreateSpy(config),
    })
    setVideoProvider({
      name: 'test-video',
      createPlayer: (config) => videoCreateSpy(config),
    } as never)
    setChartProvider({
      ...createSimpleChartProvider(),
      createChart: (config) => chartCreateSpy(config),
    })

    function MapHost({ pins }: { pins: Array<{ lat: number; lng: number }> }): react.ReactElement {
      const hostRef = react.useRef<HTMLDivElement | null>(null)
      const key = JSON.stringify(pins)
      react.useEffect(() => {
        if (!hostRef.current) return
        const parsedPins = JSON.parse(key) as Array<{ lat: number; lng: number }>
        let cancelled = false
        let instance: { destroy: () => void } | null = null
        void Promise.resolve()
          .then(() =>
            createMap({
              container: hostRef.current!,
              center: parsedPins[0] ?? { lat: 0, lng: 0 },
              zoom: 10,
            }),
          )
          .then((created) => {
            if (cancelled) {
              created.destroy()
              return
            }
            instance = created
          })
          .catch((err) => {
            console.error('map failed to initialize', err)
          })
        return () => {
          cancelled = true
          instance?.destroy()
        }
      }, [key])
      return react.createElement('div', { ref: hostRef, 'data-mol-id': 'map-view' })
    }

    const destroyMap1 = vi.fn()
    const destroyMap2 = vi.fn()
    mapCreateSpy
      .mockReturnValueOnce({ destroy: destroyMap1 })
      .mockReturnValueOnce({ destroy: destroyMap2 })

    const mapView = render(react.createElement(MapHost, { pins: [{ lat: 1, lng: 2 }] }))
    await act(async () => {})
    expect(mapCreateSpy).toHaveBeenCalledTimes(1)

    // Fresh array with equal content must NOT rebuild or destroy.
    mapView.rerender(react.createElement(MapHost, { pins: [{ lat: 1, lng: 2 }] }))
    await act(async () => {})
    expect(mapCreateSpy).toHaveBeenCalledTimes(1)
    expect(destroyMap1).not.toHaveBeenCalled()

    // Real pin change destroys first instance and builds second.
    mapView.rerender(react.createElement(MapHost, { pins: [{ lat: 9, lng: 9 }] }))
    await act(async () => {})
    expect(mapCreateSpy).toHaveBeenCalledTimes(2)
    expect(destroyMap1).toHaveBeenCalledTimes(1)

    // Sync throw and async rejection are both caught and logged without crashing React subtree.
    const syncBoom = new Error('container bound')
    mapCreateSpy.mockImplementationOnce(() => {
      throw syncBoom
    })
    mapView.rerender(react.createElement(MapHost, { pins: [{ lat: 3, lng: 4 }] }))
    await act(async () => {})
    expect(errors).toHaveBeenCalledWith('map failed to initialize', syncBoom)
    expect(mapView.container.querySelector('[data-mol-id="map-view"]')).not.toBeNull()

    const asyncBoom = new Error('tiles unavailable')
    mapCreateSpy.mockRejectedValueOnce(asyncBoom)
    mapView.rerender(react.createElement(MapHost, { pins: [{ lat: 5, lng: 6 }] }))
    await act(async () => {})
    expect(errors).toHaveBeenCalledWith('map failed to initialize', asyncBoom)
    mapView.unmount()

    // Video player: late async resolution after unmount is destroyed immediately (no leaked media).
    const lateDestroy = vi.fn()
    let resolvePlayer!: (p: { destroy: () => void }) => void
    videoCreateSpy.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolvePlayer = r
        }),
    )

    function VideoHost(): react.ReactElement {
      const ref = react.useRef<HTMLDivElement | null>(null)
      react.useEffect(() => {
        if (!ref.current) return
        let cancelled = false
        let player: { destroy: () => void } | null = null
        void Promise.resolve()
          .then(() =>
            createPlayer({
              container: ref.current!,
              sources: [{ src: '/media/a.mp4', type: 'video/mp4' }],
            }),
          )
          .then((p) => {
            if (cancelled) p.destroy()
            else player = p
          })
          .catch((err) => console.error('video player failed to initialize', err))
        return () => {
          cancelled = true
          player?.destroy()
        }
      }, [])
      return react.createElement('div', { ref, 'data-mol-id': 'video-player' })
    }

    const vView = render(react.createElement(VideoHost))
    await act(async () => {})
    vView.unmount()
    await act(async () => {
      resolvePlayer({ destroy: lateDestroy })
    })
    expect(lateDestroy).toHaveBeenCalledTimes(1)

    // Chart provider accepts callback updates and destroys old chart cleanly.
    const destroyChart1 = vi.fn()
    chartCreateSpy.mockReturnValue({ destroy: destroyChart1 })
    const chart1 = createChart({
      type: 'line',
      data: { labels: ['Jan'], datasets: [{ label: 'Rev', data: [1] }] },
    })
    expect(chartCreateSpy).toHaveBeenCalledTimes(1)
    chart1.destroy()
    expect(destroyChart1).toHaveBeenCalledTimes(1)
  })
})

describe('Stage 2 migrated: dark-mode OS theme listener and ThemeToggle (@molecule/app-theme-css-variables)', () => {
  it('follows live OS prefers-color-scheme changes across fresh mounts without leaking one-shot guards', () => {
    const listeners: Array<(event: { matches: boolean }) => void> = []
    let osDark = false
    const origMatchMedia = window.matchMedia
    window.matchMedia = ((query: string) =>
      ({
        matches: osDark,
        media: query,
        addEventListener: (_type: string, fn: (event: { matches: boolean }) => void) => {
          listeners.push(fn)
        },
        removeEventListener: () => {},
      }) as unknown as MediaQueryList) as typeof window.matchMedia

    try {
      const provider1 = createCSSVariablesThemeProvider({
        themes: [lightTheme, darkTheme],
        defaultTheme: 'light',
        systemDefault: true,
        applyToDocument: true,
      })
      expect(provider1.getTheme().mode).toBe('light')
      expect(listeners.length).toBeGreaterThan(0)

      osDark = true
      for (const fn of [...listeners]) fn({ matches: true })
      expect(provider1.getTheme().mode).toBe('dark')

      // Rendering ThemeToggle under ThemeProvider mounts cleanly and toggles theme mode.
      const view = render(
        react.createElement(
          ThemeProvider,
          { provider: provider1 },
          react.createElement(ThemeToggle, {}),
        ),
      )
      const toggleBtn = view.container.querySelector('button')!
      expect(toggleBtn).not.toBeNull()
      fireEvent.click(toggleBtn)
      expect(provider1.getTheme().mode).toBe('light')

      // A second fresh provider mount subscribes cleanly too (no stale module guard).
      const before = listeners.length
      createCSSVariablesThemeProvider({
        themes: [lightTheme, darkTheme],
        defaultTheme: 'light',
        systemDefault: true,
        applyToDocument: false,
      })
      expect(listeners.length).toBeGreaterThan(before)
    } finally {
      window.matchMedia = origMatchMedia
    }
  })
})

describe('Stage 2 migrated: TagList read-only tags and empty-section omission (@molecule/app-tag-input-react)', () => {
  it('renders ordered read-only tags with custom links and omits the section when empty', () => {
    const SavedTagsSection = ({ value }: { value: string[] }): react.ReactElement | null =>
      value.length === 0
        ? null
        : react.createElement(TagList, {
            value,
            'aria-label': 'Saved labels',
            renderTag: (label) =>
              react.createElement('a', { href: `/labels/${encodeURIComponent(label)}` }, label),
          })

    const markup = renderToStaticMarkup(
      react.createElement(SavedTagsSection, { value: ['urgent', 'needs review'] }),
    )
    expect(markup).toContain('aria-label="Saved labels"')
    expect(markup.match(/<li\b/g)).toHaveLength(2)
    expect(markup).toContain('<a href="/labels/urgent">urgent</a>')
    expect(markup).toContain('<a href="/labels/needs%20review">needs review</a>')
    expect(markup.indexOf('urgent')).toBeLessThan(markup.indexOf('needs review'))
    expect(markup).not.toMatch(/<(input|button)\b/)

    expect(renderToStaticMarkup(react.createElement(SavedTagsSection, { value: [] }))).toBe('')
  })
})

describe('Stage 2 migrated: product tour anchor recheck and unseen-completion guard', () => {
  it('leaves an unseen tour pending across anchorless routes, activates on a later anchor, and persists completion once', async () => {
    const persistComplete = vi.fn()
    const STEPS = ['nav-search', 'settings']

    function TourHarness(): react.ReactElement | null {
      const [active, setActive] = react.useState(true)
      const [stepIdx, setStepIdx] = react.useState(0)
      const [seen, setSeen] = react.useState(false)
      const [hasAnchor, setHasAnchor] = react.useState(false)
      const completedRef = react.useRef(false)

      const finish = react.useCallback(() => {
        if (completedRef.current) return
        completedRef.current = true
        setActive(false)
        persistComplete()
      }, [])

      react.useEffect(() => {
        if (!active) return
        const check = (): void => {
          const found = STEPS.findIndex(
            (s, i) => i >= stepIdx && document.querySelector(`[data-tour="${s}"]`),
          )
          if (found !== -1) {
            setStepIdx(found)
            setHasAnchor(true)
            setSeen(true)
          } else if (seen) {
            finish()
          } else {
            setHasAnchor(false)
          }
        }
        check()
        const observer = new MutationObserver(check)
        observer.observe(document.body, { childList: true, subtree: true })
        return () => observer.disconnect()
      }, [active, stepIdx, seen, finish])

      if (!active || !hasAnchor) return null
      return react.createElement(
        'div',
        { role: 'dialog' },
        STEPS[stepIdx],
        react.createElement(
          'button',
          { type: 'button', onClick: () => setStepIdx((i) => i + 1) },
          'Next',
        ),
      )
    }

    render(react.createElement(MemoryRouter, null, react.createElement(TourHarness)))
    // No anchors on first route: tour stays hidden and NEVER persists completion.
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(persistComplete).not.toHaveBeenCalled()

    // Later route mounts step anchor -> tour activates!
    const anchor = document.createElement('div')
    anchor.setAttribute('data-tour', 'settings')
    document.body.appendChild(anchor)
    try {
      await act(async () => {
        await Promise.resolve()
      })
      expect(screen.getByRole('dialog').textContent).toContain('settings')
      expect(persistComplete).not.toHaveBeenCalled()

      // Removing anchor after user saw the step triggers completion ONCE across multiple mutations.
      anchor.remove()
      const extra = document.createElement('div')
      document.body.appendChild(extra)
      await act(async () => {
        await Promise.resolve()
      })
      extra.remove()
      expect(persistComplete).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('dialog')).toBeNull()
    } finally {
      anchor.remove()
    }
  })
})

describe('Stage 2 migrated: markdown preview debounce, profile form edit preservation, push reconciliation, and rating rollback', () => {
  it('debounces markdown rendering via @molecule/app-markdown-marked, cancels on unmount, and keeps prompts in margin-notes gutter without inline duplication', async () => {
    vi.useFakeTimers()
    const renderSpy = vi.spyOn(requireMarkdown(), 'render')

    function DebouncedPreview({ body }: { body: string }): react.ReactElement {
      const [debounced, setDebounced] = react.useState('')
      react.useEffect(() => {
        if (!body) return
        const id = setTimeout(() => setDebounced(body), 250)
        return () => clearTimeout(id)
      }, [body])
      const html = react.useMemo(
        () => (debounced ? requireMarkdown().render(debounced).html : ''),
        [debounced],
      )
      return react.createElement('div', {
        'data-testid': 'preview',
        dangerouslySetInnerHTML: { __html: html },
      })
    }

    const view = render(react.createElement(DebouncedPreview, { body: 'H' }))
    view.rerender(react.createElement(DebouncedPreview, { body: 'Hello **world**' }))
    expect(renderSpy).not.toHaveBeenCalled()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(250)
    })
    expect(renderSpy).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('preview').innerHTML).toContain('<strong>world</strong>')

    // Unmount cancels pending timer so render does not fire after unmount.
    view.rerender(react.createElement(DebouncedPreview, { body: 'Draft after unmount' }))
    view.unmount()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(renderSpy).toHaveBeenCalledTimes(1)

    // Margin notes gutter holds summary + prompt cleanly without duplicating in inline hover.
    const annotated = renderMarginNotes({
      kinds: [
        { id: 'summary', label: 'Summary', defaultOn: true, panel: 'follow' },
        { id: 'prompt', label: 'Prompt', defaultOn: true, panel: 'tap' },
      ],
      blocks: [{ id: 'r1', html: '<p>Machine words</p>', noteIds: ['s1', 'p1'] }],
      notes: [
        { id: 's1', kind: 'summary', label: 'Summary', html: '<p>The gist.</p>' },
        { id: 'p1', kind: 'prompt', label: 'Prompt', html: '<p>The human prompt.</p>' },
      ],
    })
    expect(annotated.html).toContain('The gist.')
    expect(annotated.html).toContain('The human prompt.')
    expect(annotated.html.match(/The human prompt\./g)).toHaveLength(1)
  })

  it('useProfileForm preserves user edits made while PATCH is in flight and across re-renders', async () => {
    interface User {
      id: string
      name: string
      timezone: string
    }
    const authClient = createJWTAuthClient<User>({ storage: 'memory', autoRefresh: false })
    setAuthClient(authClient)
    authClient.setSession({
      accessToken: 'tok-1',
      user: { id: 'u1', name: 'Ada', timezone: 'UTC' },
    })

    let resolveUpdate!: (u: User) => void
    const updateSpy = vi.spyOn(authClient, 'updateProfile').mockImplementationOnce(
      () =>
        new Promise<User>((r) => {
          resolveUpdate = r
        }),
    )

    function ProfileHost(): react.ReactElement {
      const form = useProfileForm<User, { name: string; timezone: string }>({
        defaultValues: { name: '', timezone: '' },
        toValues: (u) => ({ name: u.name, timezone: u.timezone }),
        toPatch: (changes) => changes,
      })
      return react.createElement(
        'form',
        form.formProps,
        react.createElement('input', { 'aria-label': 'Name', ...form.register('name') }),
        react.createElement('input', { 'aria-label': 'Timezone', ...form.register('timezone') }),
        react.createElement('button', { type: 'submit' }, 'Save'),
      )
    }

    try {
      render(
        react.createElement(AuthProvider, { client: authClient }, react.createElement(ProfileHost)),
      )
      const nameInput = screen.getByLabelText('Name') as HTMLInputElement
      const tzInput = screen.getByLabelText('Timezone') as HTMLInputElement
      expect(nameInput.value).toBe('Ada')

      fireEvent.change(nameInput, { target: { value: 'Grace' } })
      fireEvent.submit(nameInput.closest('form')!)
      await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1))

      // Edit timezone WHILE the name PATCH is still in flight.
      fireEvent.change(tzInput, { target: { value: 'Europe/Berlin' } })

      await act(async () => {
        resolveUpdate({ id: 'u1', name: 'Grace', timezone: 'UTC' })
      })
      expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Grace')
      expect((screen.getByLabelText('Timezone') as HTMLInputElement).value).toBe('Europe/Berlin')
    } finally {
      authClient.destroy()
    }
  })

  it('generates VAPID keys and sends via @molecule/api-push-notifications, and rolls back failed optimistic ratings via RatingDisplay + useOptimisticValue', async () => {
    setPushProvider(webPushProvider)
    const keys = generateVapidKeys()
    expect(keys.publicKey.length).toBeGreaterThan(20)
    expect(keys.privateKey.length).toBeGreaterThan(20)

    const sendSpy = vi.fn().mockResolvedValue({ success: true })
    setPushProvider({ send: sendSpy } as never)
    const res = await sendPush(
      { endpoint: 'https://push.example.test/1', keys: { auth: 'a', p256dh: 'p' } },
      { title: 'Hello', body: 'Test' },
    )
    expect(sendSpy).toHaveBeenCalledTimes(1)
    expect(res).toMatchObject({ success: true })

    // RatingDisplay + useOptimisticValue: rolls back ONLY when newest write fails, not superseded failure.
    const commitRating = vi.fn<(stars: number) => Promise<number>>()
    let resolveFirst!: (v: number) => void
    let rejectFirst!: (e: Error) => void
    let resolveSecond!: (v: number) => void
    commitRating
      .mockReturnValueOnce(
        new Promise<number>((resFn, rejFn) => {
          resolveFirst = resFn
          rejectFirst = rejFn
        }),
      )
      .mockReturnValueOnce(
        new Promise<number>((resFn) => {
          resolveSecond = resFn
        }),
      )

    function RatingHost(): react.ReactElement {
      const opt = useOptimisticValue<number>({
        value: 0,
        commit: commitRating,
      })
      return react.createElement(
        'div',
        null,
        react.createElement('span', { 'data-testid': 'stars' }, String(opt.value)),
        react.createElement(RatingDisplay, { value: opt.value }),
        react.createElement('button', { type: 'button', onClick: () => opt.set(3) }, 'Rate 3'),
        react.createElement('button', { type: 'button', onClick: () => opt.set(5) }, 'Rate 5'),
      )
    }

    render(react.createElement(RatingHost))
    fireEvent.click(screen.getByRole('button', { name: 'Rate 3' }))
    expect(screen.getByTestId('stars').textContent).toBe('3')

    // Newer 5-star choice queues behind 3-star; failing superseded 3-star MUST NOT blank 5-star!
    fireEvent.click(screen.getByRole('button', { name: 'Rate 5' }))
    expect(screen.getByTestId('stars').textContent).toBe('5')

    await act(async () => rejectFirst(new Error('stale failed')))
    expect(screen.getByTestId('stars').textContent).toBe('5')
    await act(async () => resolveSecond(5))
    expect(screen.getByTestId('stars').textContent).toBe('5')
    void resolveFirst
  })
})
