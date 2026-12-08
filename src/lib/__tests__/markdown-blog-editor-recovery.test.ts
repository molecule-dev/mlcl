// @vitest-environment jsdom
/**
 * `markdown-blog`'s editor and annotation slice, from three angles the shipped
 * code got wrong:
 *
 * 1. **An edit whose LOAD failed offered Save → create.** The load resets
 *    `postId` to null and, on failure, only set `status = 'error'` — but the
 *    error status still rendered the whole form, under the "Edit post" heading,
 *    and `save()` branches on `postId !== null`. The author typed a title, hit
 *    Save, and `POST /api/posts` inserted a SECOND post from a half-empty form
 *    while the post they meant to edit was untouched. The failure is now a
 *    terminal state with the retry it needs, and no form to save from.
 * 2. **Draft saved → a "View post" link that always 404s.** The link rendered
 *    for drafts too; the public route answers 404 for a draft row
 *    (`api/handlers/posts.ts`) and the index lists only published posts.
 * 3. **The hover tooltip duplicated the prompt.** `AnnotatedBody` renders each
 *    prompt ONCE in its side block and its own module rules say so ("Do not
 *    also show it in a hover popover: the reader then sees the same sentence
 *    twice"); `AnnotatedParagraph`'s tooltip carried the prompt anyway.
 *
 * Everything is the shipped component; only the ClassMap, the i18n hook and the
 * markdown provider are stubbed.
 *
 * @module
 */
import { act, createElement, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type * as AppReact from '@molecule/app-react'
import type * as AppUi from '@molecule/app-ui'

interface FetchCall {
  url: string
  method: string
  answered: boolean
  respond: (status: number, body: unknown) => void
  /** Reject the request the way a failed network does (no answer arrived). */
  fail: (error: unknown) => void
}

const fetches = vi.hoisted(() => ({ calls: [] as FetchCall[] }))

vi.mock('@molecule/app-ui', async (importOriginal) => {
  const actual = await importOriginal<typeof AppUi>()
  const cm = actual.createEchoClassMap()
  return { ...actual, getClassMap: () => cm }
})

// `t` must keep ONE identity across renders, like the real `useTranslation`
// (memoized on [provider, locale]). A fresh function per render re-ran the
// editor's load effect on every render, which refetched the post forever — a
// mock artifact that hides what the component actually does.
const translate = (
  key: string,
  values?: Record<string, unknown>,
  options?: { defaultValue?: string },
): string =>
  (options?.defaultValue ?? key).replace(/\{\{(\w+)\}\}/g, (_m, name: string) =>
    String(values?.[name] ?? ''),
  )

vi.mock('@molecule/app-react', async (importOriginal) => ({
  ...(await importOriginal<typeof AppReact>()),
  useTranslation: () => ({ t: translate }),
}))

// The bonded markdown renderer: the editor only calls it for the preview.
vi.mock('@molecule/app-markdown', () => ({
  requireProvider: () => ({ render: (markdown: string) => ({ html: markdown }) }),
}))

const { PostEditorPage } =
  (await import('../../../templates/.agents/skills/examples/content/markdown-blog/app/pages/admin/PostEditorPage.js')) as {
    PostEditorPage: (props: { slug?: string }) => ReactNode
  }
const { AnnotatedParagraph } =
  (await import('../../../templates/.agents/skills/examples/content/markdown-blog/app/components/AnnotatedProse.js')) as {
    AnnotatedParagraph: (props: {
      spans: Array<{ text: string; ai: boolean; prompt?: string; model?: string }>
    }) => ReactNode
  }
const { AnnotatedBody } =
  (await import('../../../templates/.agents/skills/examples/content/markdown-blog/app/components/AnnotatedBody.js')) as {
    AnnotatedBody: (props: {
      rows: Array<{ paragraphs: Array<Array<{ text: string; ai: boolean; prompt?: string }>> }>
    }) => ReactNode
  }

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLElement
let root: Root

async function flush(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve))
  })
}

async function mount(element: ReactNode): Promise<void> {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  await flush()
}

const text = (): string => container.textContent ?? ''

async function respond(fragment: string, status: number, body: unknown): Promise<void> {
  const call = fetches.calls.find((c) => !c.answered && c.url.includes(fragment))
  if (!call) throw new Error(`no pending fetch for ${fragment}`)
  call.answered = true
  await act(async () => {
    call.respond(status, body)
  })
  await flush()
}

/** Reject the oldest pending request for `fragment` — the request was SENT, no answer came. */
async function failPending(fragment: string, error: unknown): Promise<void> {
  const call = fetches.calls.find((c) => !c.answered && c.url.includes(fragment))
  if (!call) throw new Error(`no pending fetch for ${fragment}`)
  call.answered = true
  await act(async () => {
    call.fail(error)
  })
  await flush()
}

const fetchCount = (fragment: string): number =>
  fetches.calls.filter((c) => c.url.includes(fragment)).length

async function clickByMolId(id: string): Promise<void> {
  const el = container.querySelector(`[data-mol-id="${id}"]`)
  if (!el) throw new Error(`no control with data-mol-id ${id}`)
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
  await flush()
}

async function submitForm(): Promise<void> {
  const form = container.querySelector('form')
  if (!form) throw new Error('the editor rendered no form')
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  await flush()
}

beforeEach(() => {
  fetches.calls.length = 0
  globalThis.fetch = ((input: unknown, init?: { method?: string }) =>
    new Promise((resolve, reject) => {
      fetches.calls.push({
        url: String(input),
        method: init?.method ?? 'GET',
        answered: false,
        respond: (status, body) =>
          resolve({ ok: status >= 200 && status < 300, status, json: async () => body }),
        fail: reject,
      })
    })) as typeof globalThis.fetch
})

afterEach(async () => {
  if (root && document.body.contains(container)) {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  }
})

describe('post editor — an edit that could not load is not an edit that creates', () => {
  it('offers a retry instead of a form whose Save would POST a duplicate', async () => {
    await mount(createElement(PostEditorPage, { slug: 'my-article' }))

    await respond('/api/posts/my-article', 500, { error: 'boom' })

    expect(text()).toContain('Could not load this post')
    // No form: `postId` is null, so submitting it would take the CREATE branch.
    expect(container.querySelector('[data-mol-id="post-title"]')).toBeNull()
    expect(container.querySelector('form')).toBeNull()

    // …and the retry actually re-fetches.
    await clickByMolId('post-reload')
    expect(fetchCount('/api/posts/my-article')).toBe(2)

    // Answering the retry lands the real editor, prefilled.
    await respond('/api/posts/my-article', 200, {
      id: 'p1',
      title: 'My article',
      slug: 'my-article',
      body_markdown: 'Body',
      draft: true,
    })
    expect((container.querySelector('[data-mol-id="post-title"]') as HTMLInputElement).value).toBe(
      'My article',
    )
  })

  it('treats a 2xx body that is not a post as the failed load it is', async () => {
    await mount(createElement(PostEditorPage, { slug: 'my-article' }))

    // A 200 `{}` (an endpoint with no fixture, a rewritten answer) is not this
    // post. Installing it left `postId` at `undefined` — and `postId !== null`
    // is TRUE for undefined — so the form rendered with blank fields and Save
    // would PUT `/api/posts/undefined`. It must land on the retry state the
    // page already has for a failed load.
    await respond('/api/posts/my-article', 200, {})

    expect(text()).toContain('Could not load this post')
    expect(container.querySelector('form')).toBeNull()
    expect(container.querySelector('[data-mol-id="post-title"]')).toBeNull()
  })

  it('treats a post body with no title as the failed load it is', async () => {
    // The shape gate checked id/slug/body_markdown but not `title`, so a body
    // omitting it installed `undefined` into the form's `title` state: the
    // controlled input silently became uncontrolled, and Save serialised
    // `{"title": undefined}` — JSON.stringify DROPS the key, so the PUT cleared
    // the existing title. `title` is a required part of the post the API
    // returns (PostPage's gate requires it too).
    await mount(createElement(PostEditorPage, { slug: 'my-article' }))

    await respond('/api/posts/my-article', 200, {
      id: 'p1',
      slug: 'my-article',
      body_markdown: 'Body',
    })

    expect(text()).toContain('Could not load this post')
    expect(container.querySelector('form')).toBeNull()
    expect(container.querySelector('[data-mol-id="post-title"]')).toBeNull()
  })

  it('still saves a NEW post from the form (no edit-mode load to fail)', async () => {
    await mount(createElement(PostEditorPage, {}))
    await submitForm()
    await respond('/api/posts', 201, { id: 'p-new' })
    expect(text()).toContain('Draft saved.')
    expect(fetches.calls.some((c) => c.method === 'POST')).toBe(true)
  })

  it('does not report a create it could not confirm — and does not POST a duplicate', async () => {
    // A CREATE is not idempotent: `editing` is only true once `postId` holds the
    // created post's id, so a 2xx whose body carries no id left `postId` null —
    // the editor said "Draft saved." over a create it could not adopt, and the
    // next Save POSTed /api/posts AGAIN, inserting a second copy of the same
    // post. `{}` is the shape the load path above already refuses (an endpoint
    // with no fixture, a rewritten answer); the save path had no such gate.
    await mount(createElement(PostEditorPage, {}))
    await submitForm()
    await respond('/api/posts', 201, {})

    expect(text()).not.toContain('Draft saved.')
    expect(text()).toContain('Could not confirm the save')
    const postsAfterFirst = fetches.calls.filter((c) => c.method === 'POST').length
    expect(postsAfterFirst).toBe(1)

    // The retry the error message warns about must not insert the duplicate: the
    // second submit sends nothing, and the editor is still waiting on the author
    // to check whether the post exists.
    await submitForm()
    expect(fetches.calls.filter((c) => c.method === 'POST').length).toBe(postsAfterFirst)
    expect(text()).not.toContain('Draft saved.')
  })

  it('treats a create the server never ANSWERED as unconfirmed, not as retryable', async () => {
    // The other way a create's outcome becomes unknowable: the POST was sent and
    // the answer never came back (offline, a timeout, the connection dropped, a
    // proxy that answered nothing). `fetch` rejects there, and the editor called
    // that "Could not save the post" with Save enabled — so the retry the
    // message invites POSTed /api/posts again and inserted a SECOND copy of a
    // post the first request may well have created (the endpoint has no
    // idempotency key). Same latch as the 2xx-without-an-id case: the answer is
    // unknown, so the author is sent to check the post list first.
    await mount(createElement(PostEditorPage, {}))
    await submitForm()
    await failPending('/api/posts', new Error('network down'))

    expect(text()).not.toContain('Draft saved.')
    expect(text()).toContain('Could not confirm the save')
    const posts = (): number => fetches.calls.filter((c) => c.method === 'POST').length
    expect(posts()).toBe(1)

    await submitForm()
    expect(posts(), 'the retry must not insert a second copy').toBe(1)
    expect(text()).not.toContain('Draft saved.')

    // Reloading the editor is the "check the post list" step the message names —
    // a fresh mount starts a fresh create, so the refusal is not a wedge.
    await act(async () => {
      root.unmount()
    })
    container.remove()
    await mount(createElement(PostEditorPage, {}))
    await submitForm()
    expect(posts(), 'a fresh editor may create afresh').toBe(2)
    await respond('/api/posts', 201, { id: 'p-second' })
    expect(text()).toContain('Draft saved.')
  })

  it('still lets the author retry a create that an ANSWERED failure refused', async () => {
    // An edit-mode save is a PUT of the same values (idempotent) and a create
    // the SERVER refused inserted nothing, so both stay retryable — latching
    // them would wedge the form over an error the author can act on.
    await mount(createElement(PostEditorPage, { slug: 'a-post' }))
    await respond('/api/posts/a-post', 200, {
      id: 'p-a',
      title: 'Post A',
      slug: 'a-post',
      body_markdown: 'A body',
      draft: true,
    })
    await submitForm()
    await respond('/api/posts/p-a', 409, { error: 'slug already taken' })

    expect(text()).toContain('slug already taken')
    expect(text()).not.toContain('Could not confirm the save')

    await submitForm()
    expect(
      fetches.calls.filter((c) => c.method === 'PUT').length,
      'an answered refusal is safe to retry',
    ).toBe(2)
  })
})

describe('post editor — the saved-state line only links to a page that exists', () => {
  it('shows no View post link for a draft, and one for a published post', async () => {
    await mount(createElement(PostEditorPage, {}))
    // Drafts are the default; the public route 404s one.
    await submitForm()
    await respond('/api/posts', 201, { id: 'p1' })

    expect(text()).toContain('Draft saved.')
    expect(container.querySelector('[data-mol-id="post-view-link"]')).toBeNull()

    // Publish it (uncheck, save again — the second save edits the post it
    // created) and the link is the honest thing to show.
    await clickByMolId('post-draft')
    await submitForm()
    await respond('/api/posts/p1', 200, { id: 'p1' })

    expect(text()).toContain('Post published.')
    expect(container.querySelector('[data-mol-id="post-view-link"]')).not.toBeNull()
  })
})

describe('annotated prose — the prompt appears once, in the block', () => {
  it('keeps the prompt out of the hover tooltip (model only)', async () => {
    await mount(
      createElement(AnnotatedParagraph, {
        spans: [{ text: 'machine words', ai: true, prompt: 'the human prompt', model: 'fable-5' }],
      }),
    )

    const tooltip = container.querySelector('[data-mol-id="prov-detail-0"]')
    expect(tooltip?.textContent).toContain('fable-5')
    // The duplication: the same sentence the gutter block renders.
    expect(tooltip?.textContent).not.toContain('the human prompt')
    expect(text()).not.toContain('the human prompt')
  })

  it('still renders the prompt in the section block (it is not dropped everywhere)', async () => {
    await mount(
      createElement(AnnotatedBody, {
        rows: [
          {
            paragraphs: [
              [{ text: 'machine words', ai: true, prompt: 'the human prompt', model: 'fable-5' }],
            ],
          },
        ],
      }),
    )
    expect(text()).toContain('the human prompt')
  })

  it("renders a summary's OWN prompt when no span carries one", async () => {
    // `SectionSummary.prompt` is documented as "the prompt that asked for it
    // (ai summaries only)", and the side block as rendering "the SUMMARY FIRST,
    // then the prompt" — but the prompt was read only off the ai SPANS, so a
    // summary-only row (the ai-summary case that field exists for) rendered no
    // prompt at all and the field was silently dropped.
    await mount(
      createElement(AnnotatedBody, {
        rows: [
          {
            paragraphs: [[{ text: 'plain prose' }]],
            summary: {
              tldr: 'The gist.',
              ai: true,
              model: 'fable-5',
              prompt: 'summarise this section',
            },
          },
        ],
      }),
    )

    expect(text()).toContain('The gist.')
    expect(text()).toContain('summarise this section')
  })
})
