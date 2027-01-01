// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, cleanup, fireEvent, render } from '@testing-library/react'
import * as react from 'react'
import ts from 'typescript'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { getQueryClient, resetQueryClient, setProvider } from '@molecule/app-query'
import { provider } from '@molecule/app-query-memory'
import { useQuery } from '@molecule/app-query-react'
import { useOptimisticValue } from '@molecule/app-react'

import { parseContract, planContractResourceModules } from '../contract-resource-modules.js'
import { getRawRegistry } from '../registry.js'

interface RecordValue {
  id: string
  enabled: boolean
  count: number
}

interface Props {
  record: RecordValue
  save: (id: string, enabled: boolean) => Promise<RecordValue>
  labels: { active: string; inactive: string }
  onError: (error: unknown) => void
}

const labels = { active: 'Undo', inactive: 'Done' }
const initial: RecordValue = { id: 'habit-a', enabled: false, count: 0 }

function deferred<T>(): {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (error: Error) => void
} {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

function RecordToggle({ record, save, labels: textLabels, onError }: Props): react.ReactElement {
  const optimistic = useOptimisticValue({
    value: record,
    equals: (a, b) => a.id === b.id && a.enabled === b.enabled && a.count === b.count,
    commit: (next) => save(record.id, next.enabled),
    onError: (err) => onError(err),
  })
  const next = (current: RecordValue): RecordValue => ({
    ...current,
    enabled: !current.enabled,
    count: current.count + (current.enabled ? -1 : 1),
  })
  return react.createElement(
    'button',
    {
      type: 'button',
      'aria-pressed': optimistic.value.enabled,
      'aria-busy': optimistic.pending,
      onClick: () => optimistic.update(next),
    },
    `${optimistic.value.enabled ? textLabels.active : textLabels.inactive} ${optimistic.value.count}`,
  )
}

function CachedRecordToggle({
  queryKey,
  load,
  save,
  labels: textLabels,
  onError,
}: {
  queryKey: readonly unknown[]
  load: () => Promise<RecordValue>
  save: (id: string, enabled: boolean) => Promise<RecordValue>
  labels: { active: string; inactive: string }
  onError: (error: unknown) => void
}): react.ReactElement | null {
  const query = useQuery<RecordValue>({ key: [...queryKey], fetch: load })
  if (!query.data) return null
  const commit = async (id: string, enabled: boolean): Promise<RecordValue> => {
    const saved = await save(id, enabled)
    getQueryClient().set([...queryKey], saved)
    return saved
  }
  return react.createElement(RecordToggle, {
    key: query.data.id,
    record: query.data,
    save: commit,
    labels: textLabels,
    onError,
  })
}

beforeEach(() => {
  setProvider(provider)
  resetQueryClient()
})
afterEach(() => {
  cleanup()
  resetQueryClient()
})

it('generated resource toggle module compiles strictly against installed shared contracts', () => {
  const noteContract = parseContract(
    readFileSync(join(import.meta.dirname, 'fixtures/note-pin-openapi.json.txt'), 'utf8'),
  ) as { paths: Record<string, { get?: unknown; post?: unknown; delete?: unknown }> }
  const queryPkg = '@molecule/app-query-react'
  const factory = getRawRegistry().packages[queryPkg].decisionGuide!.resourceModules!
  const [generated] = planContractResourceModules(
    noteContract,
    factory,
    queryPkg,
    'app',
    'openapi.json',
    undefined,
    { view: true, toggle: true, auth: false },
  ).modules

  const file = join(import.meta.dirname, '__server-toggle-generated__.ts')
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
  }
  const host = ts.createCompilerHost(options)
  const getSourceFile = host.getSourceFile.bind(host)
  host.getSourceFile = (path, languageVersion, onError, shouldCreateNewSourceFile) =>
    path === file
      ? ts.createSourceFile(path, generated.source, languageVersion, true, ts.ScriptKind.TS)
      : getSourceFile(path, languageVersion, onError, shouldCreateNewSourceFile)
  const diagnostics = ts.getPreEmitDiagnostics(ts.createProgram([file], options, host))
  expect(
    diagnostics.map((item) => ts.flattenDiagnosticMessageText(item.messageText, '\n')),
  ).toEqual([])
})

it('keeps the inverse click while its first save is pending and saves both in order', async () => {
  const first = deferred<RecordValue>(),
    second = deferred<RecordValue>()
  const save = vi
    .fn<Props['save']>()
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise)
  const view = render(
    react.createElement(RecordToggle, { record: initial, save, labels, onError: vi.fn() }),
  )
  const button = view.getByRole('button')
  fireEvent.click(button)
  expect(button.textContent).toBe('Undo 1')
  fireEvent.click(button)
  expect(button.textContent).toBe('Done 0')
  expect(save.mock.calls).toEqual([['habit-a', true]])
  await act(async () => first.resolve({ ...initial, enabled: true, count: 1 }))
  expect(save.mock.calls).toEqual([
    ['habit-a', true],
    ['habit-a', false],
  ])
  expect(button.textContent).toBe('Done 0')
  await act(async () => second.resolve(initial))
  expect(button.getAttribute('aria-busy')).toBe('false')
})

it('a changed parent count cannot overwrite an optimistic inverse while its save is pending', async () => {
  const response = deferred<RecordValue>()
  const props = { save: vi.fn(() => response.promise), labels, onError: vi.fn() }
  const view = render(
    react.createElement(RecordToggle, {
      ...props,
      record: { ...initial, enabled: true, count: 1 },
    }),
  )
  const button = view.getByRole('button')
  fireEvent.click(button)
  view.rerender(
    react.createElement(RecordToggle, {
      ...props,
      record: { ...initial, enabled: true, count: 2 },
    }),
  )
  expect(button.textContent).toBe('Done 0')
  await act(async () => response.resolve(initial))
  expect(button.textContent).toBe('Done 0')
})

it('a pre-mutation read arriving after the save cannot overwrite the saved query response', async () => {
  const client = getQueryClient()
  const key = ['habits', 'viewer-a', initial.id]
  client.set(key, initial)
  const stale = deferred<RecordValue>()
  const view = render(
    react.createElement(CachedRecordToggle, {
      queryKey: key,
      load: () => stale.promise,
      labels,
      onError: vi.fn(),
      save: vi.fn(async () => ({ ...initial, enabled: true, count: 1 })),
    }),
  )
  expect(
    view.queryByRole('button'),
    'the linked hook must see the cache primed by this client',
  ).not.toBeNull()
  const button = view.getByRole('button')
  let pending!: Promise<RecordValue>
  act(() => {
    pending = client.fetch({ key, staleMs: 0, fetch: () => stale.promise })
  })
  await act(async () => fireEvent.click(button))
  expect(button.textContent).toBe('Undo 1')
  await act(async () => {
    stale.resolve(initial)
    await pending
  })
  expect(client.get(key)).toEqual({ ...initial, enabled: true, count: 1 })
  expect(button.textContent).toBe('Undo 1')
  // A genuinely newer server write still reaches the already mounted control.
  act(() => client.set(key, { ...initial, count: 4 }))
  expect(button.textContent).toBe('Done 4')
})

it('counterexample: an idle control accepts a genuinely changed external flag and count', () => {
  const props = { save: vi.fn(), labels, onError: vi.fn() }
  const view = render(react.createElement(RecordToggle, { ...props, record: initial }))
  view.rerender(
    react.createElement(RecordToggle, {
      ...props,
      record: { ...initial, enabled: true, count: 7 },
    }),
  )
  expect(view.getByRole('button').textContent).toBe('Undo 7')
  expect(props.save).not.toHaveBeenCalled()
})

it('keeps the action label and count on the saved state without a parent refresh', async () => {
  const save = vi.fn(async (id: string, enabled: boolean) => ({
    id,
    enabled,
    count: enabled ? 1 : 0,
  }))
  const view = render(
    react.createElement(RecordToggle, { record: initial, save, labels, onError: vi.fn() }),
  )
  const button = view.getByRole('button')
  await act(async () => fireEvent.click(button))
  expect(button.getAttribute('aria-pressed')).toBe('true')
  expect(button.textContent).toBe('Undo 1')
  await act(async () => fireEvent.click(button))
  expect(button.getAttribute('aria-pressed')).toBe('false')
  expect(button.textContent).toBe('Done 0')
  expect(save.mock.calls).toEqual([
    ['habit-a', true],
    ['habit-a', false],
  ])
})

it('reports a rejected save and restores the last server-confirmed flag and count', async () => {
  const response = deferred<RecordValue>()
  const onError = vi.fn(),
    error = new Error('save rejected')
  const view = render(
    react.createElement(RecordToggle, {
      record: initial,
      labels,
      onError,
      save: () => response.promise,
    }),
  )
  fireEvent.click(view.getByRole('button'))
  await act(async () => response.reject(error))
  expect(view.getByRole('button').textContent).toBe('Done 0')
  expect(onError).toHaveBeenCalledExactlyOnceWith(error)
})

it('a record key change cannot inherit the preceding record pending value', async () => {
  const response = deferred<RecordValue>()
  const props = { labels, onError: vi.fn(), save: () => response.promise }
  const view = render(react.createElement(RecordToggle, { ...props, key: 'a', record: initial }))
  fireEvent.click(view.getByRole('button'))
  view.rerender(
    react.createElement(RecordToggle, {
      ...props,
      key: 'b',
      record: { ...initial, id: 'habit-b' },
    }),
  )
  await act(async () => response.resolve({ ...initial, enabled: true, count: 1 }))
  expect(view.getByRole('button').textContent).toBe('Done 0')
})
