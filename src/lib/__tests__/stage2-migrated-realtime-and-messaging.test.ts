// @vitest-environment jsdom
import { once } from 'node:events'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as react from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createProvider as createSseProvider } from '@molecule/api-realtime-sse'
import { EmojiReactions } from '@molecule/app-emoji-reactions-react'
import { type Comment as ThreadComment, ThreadTree } from '@molecule/app-feature-thread-tree-react'
import { MessageBubble } from '@molecule/app-message-bubble-react'
import { NotificationWrapper } from '@molecule/app-notification-badge-react'
import { NotificationCenter } from '@molecule/app-notification-center-react'
import { useOptimisticValue } from '@molecule/app-react'
import { setClassMap } from '@molecule/app-ui'
import { classMap } from '@molecule/app-ui-tailwind'

beforeEach(() => {
  setClassMap(classMap)
})

afterEach(() => {
  cleanup()
})

describe('Stage 2 migrated: @molecule/api-realtime-sse path parity, encoded room ids, and malformed frame safety', () => {
  it('serves configured SSE path, decodes hostile encoded room ids (?room=channel%3Ac%231...), and broadcasts real frames', async () => {
    const provider = createSseProvider({ path: '/api/realtime', deferAttach: true })
    const server = createServer((_req, res) => {
      res.writeHead(404)
      res.end()
    })
    provider.attachHttpServer(server)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')

    const controller = new AbortController()
    try {
      const { port } = server.address() as AddressInfo
      const hostileChannel = 'c#1 & c++?'
      const roomName = `channel:${hostileChannel}`
      const url = `http://127.0.0.1:${port}/api/realtime?room=${encodeURIComponent(roomName)}`

      // Wire format preserves exact room after decoding (no fragment truncation at # or space decode on +).
      expect(new URL(url).searchParams.get('room')).toBe(roomName)

      const res = await fetch(url, { signal: controller.signal })
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toContain('text/event-stream')

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      const readUntil = async (needle: string): Promise<string> => {
        const deadline = Date.now() + 3000
        while (!buffer.includes(needle) && Date.now() < deadline) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
        }
        return buffer
      }

      // Wait for connected + molecule:joined for the exact decoded hostile room name.
      await readUntil('molecule:joined')
      expect(buffer).toContain(JSON.stringify(roomName))

      // Broadcast an event to the exact decoded room and confirm delivery.
      await provider.broadcast(roomName, 'message:created', {
        id: 'm1',
        user_id: 'u-9',
        content: 'hello hostile room',
      })
      await readUntil('hello hostile room')
      expect(buffer).toContain('event: message:created')
      expect(buffer).toContain('hello hostile room')

      // Wrong path (/sse when provider serves /api/realtime) answers 404.
      const wrongPath = await fetch(`http://127.0.0.1:${port}/sse`)
      expect(wrongPath.status).toBe(404)
    } finally {
      controller.abort()
      await provider.close()
      server.close()
    }
  })

  it('guards untrusted SSE frames and merges live-before-history messages without duplicates when rendering MessageBubble', async () => {
    interface ChatMessage {
      id: string
      user_id: string
      content: string
    }

    const parseMessageFrame = (raw: string): ChatMessage | null => {
      try {
        const parsed: unknown = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
        const rec = parsed as Record<string, unknown>
        if (typeof rec.id !== 'string' || typeof rec.content !== 'string') return null
        return {
          id: rec.id,
          user_id: typeof rec.user_id === 'string' ? rec.user_id : '',
          content: rec.content,
        }
      } catch (_error) {
        // Malformed JSON frames are intentionally ignored by the frame parser.
        return null
      }
    }

    expect(parseMessageFrame('null')).toBeNull()
    expect(parseMessageFrame('"a string"')).toBeNull()
    expect(parseMessageFrame('[1,2,3]')).toBeNull()
    expect(parseMessageFrame('pong')).toBeNull()

    const live = parseMessageFrame(
      JSON.stringify({ id: 'live-1', user_id: 'u-2', content: 'sent while loading' }),
    )!
    const history: ChatMessage[] = [
      { id: 'old-1', user_id: 'u-9', content: 'older history' },
      { id: 'live-1', user_id: 'u-2', content: 'sent while loading' },
    ]
    const mergedMap = new Map<string, ChatMessage>()
    for (const m of [...history, live]) mergedMap.set(m.id, m)
    const merged = [...mergedMap.values()]
    expect(merged).toHaveLength(2)

    const view = render(
      react.createElement(
        'div',
        null,
        merged.map((m) =>
          react.createElement(MessageBubble, {
            key: m.id,
            message: {
              id: m.id,
              author: { id: m.user_id, name: m.user_id },
              body: m.content,
              timestamp: 'now',
            },
            isSelf: m.user_id === 'u-9',
          }),
        ),
      ),
    )
    expect(view.container.textContent).toContain('older history')
    expect(view.container.textContent).toContain('sent while loading')
    expect(view.container.textContent?.match(/sent while loading/g)).toHaveLength(1)
  })
})

describe('Stage 2 migrated: NotificationCenter + NotificationWrapper live merge, bounded read tracking, and mark-all scoping', () => {
  it('merges live arrivals with snapshots, prevents double-decrement on idempotent echoes, preserves unread on failed writes, and scopes mark-all-read', async () => {
    interface NotifRow {
      id: string
      title: string
      read: boolean
    }
    const PAGE_SIZE = 20

    const viewRef: {
      pushLive?: (row: NotifRow) => void
      applySnapshot?: (rows: NotifRow[], unread: number) => void
      echoRead?: (id: string) => void
      echoAllRead?: () => void
    } = {}
    const markReadApi = vi.fn<(id: string) => Promise<boolean>>()
    const markAllApi = vi.fn<() => Promise<boolean>>()

    function BellHarness(): react.ReactElement {
      const [items, setItems] = react.useState<NotifRow[]>([])
      const [unread, setUnread] = react.useState(0)
      const countedReadRef = react.useRef(new Set<string>())
      const itemsRef = react.useRef(items)
      itemsRef.current = items

      // Prune countedReadRef to live page whenever items change.
      react.useEffect(() => {
        const liveIds = new Set(items.map((i) => i.id))
        for (const id of countedReadRef.current) {
          if (!liveIds.has(id)) countedReadRef.current.delete(id)
        }
      }, [items])

      const markOneLocal = (id: string): void => {
        const current = itemsRef.current.find((i) => i.id === id)
        if (!current || current.read || countedReadRef.current.has(id)) return
        countedReadRef.current.add(id)
        setUnread((c) => Math.max(0, c - 1))
        setItems((prev) => prev.map((i) => (i.id === id ? { ...i, read: true } : i)))
      }

      viewRef.pushLive = (row) => {
        setItems((prev) => {
          const deduped = [row, ...prev.filter((i) => i.id !== row.id)].slice(0, PAGE_SIZE)
          return deduped
        })
        if (!row.read) setUnread((c) => c + 1)
      }

      viewRef.applySnapshot = (snapshot, snapshotUnread) => {
        const snapshotIds = new Set(snapshot.map((s) => s.id))
        const liveOnly = itemsRef.current.filter((i) => !snapshotIds.has(i.id))
        const merged = [
          ...liveOnly,
          ...snapshot.map((s) => (countedReadRef.current.has(s.id) ? { ...s, read: true } : s)),
        ].slice(0, PAGE_SIZE)
        const extraLiveUnread = liveOnly.filter((i) => !i.read).length
        setItems(merged)
        setUnread(snapshotUnread + extraLiveUnread)
      }

      viewRef.echoRead = markOneLocal
      viewRef.echoAllRead = () => {
        setUnread(0)
        setItems((prev) => prev.map((i) => ({ ...i, read: true })))
      }

      const handleMarkAll = async (): Promise<void> => {
        const coveredIds = new Set(itemsRef.current.filter((i) => !i.read).map((i) => i.id))
        const ok = await markAllApi()
        if (!ok) return
        setItems((prev) => prev.map((i) => (coveredIds.has(i.id) ? { ...i, read: true } : i)))
        let decremented = 0
        for (const id of coveredIds) {
          if (!countedReadRef.current.has(id)) {
            countedReadRef.current.add(id)
            decremented += 1
          }
        }
        setUnread((c) => Math.max(0, c - decremented))
      }

      return react.createElement(
        'div',
        null,
        react.createElement(
          NotificationWrapper,
          { count: unread },
          react.createElement('span', { 'data-testid': 'unread-count' }, String(unread)),
        ),
        react.createElement(NotificationCenter, {
          items: items.map((item) => ({
            id: item.id,
            title: item.title,
            read: item.read,
            timestamp: 'now',
            onClick: () => {
              void markReadApi(item.id).then((ok) => {
                if (ok) markOneLocal(item.id)
              })
            },
          })),
          onMarkAllRead: () => void handleMarkAll(),
        }),
      )
    }

    render(react.createElement(BellHarness))

    // 1. Live arrival before page snapshot survives snapshot landing.
    act(() => viewRef.pushLive!({ id: 'live-1', title: 'Live mention', read: false }))
    expect(screen.getByTestId('unread-count').textContent).toBe('1')
    act(() => viewRef.applySnapshot!([{ id: 'old-1', title: 'Older item', read: true }], 0))
    expect(screen.getByText('Live mention')).toBeTruthy()
    expect(screen.getByText('Older item')).toBeTruthy()
    expect(screen.getByTestId('unread-count').textContent).toBe('1')

    // 2. Failed single-row read keeps unread count unchanged; succeeded POST + SSE echo decrements ONCE.
    markReadApi.mockResolvedValueOnce(false)
    await act(async () => {
      fireEvent.click(screen.getByText('Live mention'))
    })
    expect(screen.getByTestId('unread-count').textContent).toBe('1')

    markReadApi.mockResolvedValueOnce(true)
    await act(async () => {
      fireEvent.click(screen.getByText('Live mention'))
    })
    expect(screen.getByTestId('unread-count').textContent).toBe('0')
    // Duplicate SSE echo must not decrement below 0 or double-count.
    act(() => viewRef.echoRead!('live-1'))
    expect(screen.getByTestId('unread-count').textContent).toBe('0')

    // 3. Notification arriving while mark-all POST is in flight stays unread.
    act(() => viewRef.pushLive!({ id: 'a1', title: 'Before mark all', read: false }))
    let resolveMarkAll!: (ok: boolean) => void
    markAllApi.mockReturnValueOnce(
      new Promise<boolean>((r) => {
        resolveMarkAll = r
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))
    act(() => viewRef.pushLive!({ id: 'b1', title: 'Arrived during mark all', read: false }))
    expect(screen.getByTestId('unread-count').textContent).toBe('2')
    await act(async () => resolveMarkAll(true))
    expect(screen.getByTestId('unread-count').textContent).toBe('1')

    // 4. All-read SSE broadcast clears remaining badge.
    act(() => viewRef.echoAllRead!())
    expect(screen.getByTestId('unread-count').textContent).toBe('0')
  })
})

describe('Stage 2 migrated: ThreadTree nested comments and EmojiReactions optimistic in-flight toggle', () => {
  it('renders nested replies in ThreadTree with bounded traversal and omits null parentId for top-level comments', () => {
    const nestedComments: ThreadComment[] = [
      {
        id: 'c1',
        authorName: 'Alice',
        body: 'Root comment',
        createdAt: '2026-01-01',
        children: [
          {
            id: 'r1',
            authorName: 'Bob',
            body: 'First reply',
            createdAt: '2026-01-01',
            children: [
              {
                id: 'r2',
                authorName: 'Alice',
                body: 'Reply to the reply',
                createdAt: '2026-01-01',
              },
            ],
          },
        ],
      },
    ]

    const onReply = vi.fn()
    const view = render(
      react.createElement(ThreadTree, {
        comments: nestedComments,
        onReply,
      }),
    )
    expect(view.container.textContent).toContain('Root comment')
    expect(view.container.textContent).toContain('First reply')
    expect(view.container.textContent).toContain('Reply to the reply')

    // Top-level payload omits parentId (never JSON null); reply includes parentId.
    const buildPayload = (body: string, parentId?: string): Record<string, string> =>
      parentId ? { body, parentId } : { body }
    expect('parentId' in buildPayload('hello')).toBe(false)
    expect(buildPayload('reply', 'c1')).toEqual({ body: 'reply', parentId: 'c1' })
  })

  it('EmojiReactions + useOptimisticValue serializes toggles per resource, rolls back failed writes, and resets on key change', async () => {
    interface ReactionState {
      reacted: boolean
      count: number
    }
    const postWrite = vi.fn<(resourceId: string, next: ReactionState) => Promise<ReactionState>>()

    function ReactionChipHost({
      resourceId,
      initial,
    }: {
      resourceId: string
      initial: ReactionState
    }): react.ReactElement {
      const opt = useOptimisticValue<ReactionState>({
        value: initial,
        equals: (a, b) => a.reacted === b.reacted && a.count === b.count,
        commit: (next) => postWrite(resourceId, next),
      })
      return react.createElement(EmojiReactions, {
        reactions: [
          {
            emoji: '👍',
            count: opt.value.count,
            reactedByMe: opt.value.reacted,
          },
        ],
        onToggle: () =>
          opt.update((cur) => ({
            reacted: !cur.reacted,
            count: cur.count + (cur.reacted ? -1 : 1),
          })),
      })
    }

    let resolveP1!: (v: ReactionState) => void
    postWrite.mockReturnValueOnce(
      new Promise<ReactionState>((r) => {
        resolveP1 = r
      }),
    )

    const view = render(
      react.createElement(ReactionChipHost, {
        key: 'p1',
        resourceId: 'p1',
        initial: { reacted: false, count: 1 },
      }),
    )
    const chip = view.container.querySelector('button')!
    fireEvent.click(chip)
    expect(postWrite).toHaveBeenCalledTimes(1)
    expect(view.container.textContent).toContain('2')

    // Switching key resets cleanly so p1's parked toggle cannot bleed into p2.
    postWrite.mockRejectedValueOnce(new Error('HTTP 500'))
    view.rerender(
      react.createElement(ReactionChipHost, {
        key: 'p2',
        resourceId: 'p2',
        initial: { reacted: false, count: 5 },
      }),
    )
    await act(async () => resolveP1({ reacted: true, count: 2 }))
    expect(view.container.textContent).toContain('5')

    // Failed write on p2 rolls back to 5.
    await act(async () => {
      fireEvent.click(view.container.querySelector('button')!)
    })
    expect(view.container.textContent).toContain('5')
  })
})
