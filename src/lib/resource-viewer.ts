/** Emit the resource client's adapter for the app's existing auth bond. */
import type { ResourceModuleFactory } from './app-resource-modules.js'

export const RESOURCE_AUTH_PACKAGE = '@molecule/app-auth'

type Framework = NonNullable<ResourceModuleFactory['recordPage']>['framework']

/** How a framework observes the same bonded snapshot that event handlers read. */
interface ObserverSpec {
  from: string
  imports: string[]
  publicImports: string[]
  runtimeTypeImports?: string[]
  type: string
  publicValue: string
  body: string
}

const observers: Record<Framework, ObserverSpec> = {
  react: {
    from: 'react',
    imports: ['useSyncExternalStore'],
    publicImports: [],
    type: 'string | null',
    publicValue: 'getResourceViewer()',
    body: 'return useSyncExternalStore(watchResourceViewer, getResourceViewer, getResourceViewer)',
  },
  vue: {
    from: 'vue',
    imports: ['onScopeDispose', 'shallowRef'],
    publicImports: [],
    type: '() => string | null',
    publicValue: 'getResourceViewer',
    body: `const viewer = shallowRef(getResourceViewer())
  onScopeDispose(watchResourceViewer((next) => { viewer.value = next }))
  return () => viewer.value`,
  },
  solid: {
    from: 'solid-js',
    imports: ['createSignal', 'onCleanup'],
    publicImports: [],
    type: '() => string | null',
    publicValue: 'getResourceViewer',
    body: `const [viewer, setViewer] = createSignal(getResourceViewer())
  onCleanup(watchResourceViewer(setViewer))
  return viewer`,
  },
  svelte: {
    from: 'svelte/store',
    imports: ['readable'],
    publicImports: ['readable'],
    runtimeTypeImports: ['type Readable'],
    type: 'Readable<string | null>',
    publicValue: 'readable(getResourceViewer())',
    body: 'return readable(getResourceViewer(), watchResourceViewer)',
  },
  angular: {
    from: '@angular/core',
    imports: ['DestroyRef', 'inject', 'signal', 'type Signal'],
    publicImports: ['computed', 'type Signal'],
    type: 'Signal<string | null>',
    publicValue: 'computed(getResourceViewer)',
    body: `const viewer = signal(getResourceViewer())
  inject(DestroyRef).onDestroy(watchResourceViewer((next) => viewer.set(next)))
  return viewer`,
  },
}

/**
 * Use an opaque session key even for custom profiles with no ID. Default auth clients provide
 * a revision that changes on session replacement, while a legacy provider may use a profile ID
 * or the profile object it publishes. The HTTP client remains the only credential transport.
 *
 * @param factory - The declared framework's resource factory.
 * @param auth - Whether the app declares the auth client capability.
 * @param reads - Whether the module exposes a reactive reader.
 * @param view - Whether a separate Svelte view needs access to the key.
 * @param writes - Whether named writes need a settled session.
 * @returns Source and imports for the generated client.
 */
export function resourceViewer(
  factory: ResourceModuleFactory,
  auth: boolean,
  reads: boolean,
  view: boolean,
  writes: boolean,
  parameterizeHttp = false,
): { source: string; imports: [string, string[]][]; http: string } {
  const framework = factory.recordPage?.framework
  const observer = reads && framework ? observers[framework] : null
  const imports: [string, string[]][] = []
  if (auth || parameterizeHttp) {
    if (auth) {
      imports.push([
        RESOURCE_AUTH_PACKAGE,
        ['getClient as getAuthClient', 'hasClient as hasAuthClient'],
      ])
    }
    imports.push(['@molecule/app-query', ['type ResourceHttp']])
  }
  if (observer) {
    const observerImports = [
      ...(auth ? observer.imports : observer.publicImports),
      ...(parameterizeHttp ? (observer.runtimeTypeImports ?? []) : []),
    ]
    if (observerImports.length > 0) imports.push([observer.from, observerImports])
  }
  const source = auth
    ? `const ids = new WeakMap<object, number>()
let seq = 0
const oid = (o: object): number => ids.get(o) ?? (ids.set(o, ++seq), seq)

function getResourceViewer(): string | null {
  if (!hasAuthClient()) return 'public'
  const c = getAuthClient<{ id?: string | number }>()
  const { status, user } = c.getState()
  if (status === 'unauthenticated') return 'public'
  if (status !== 'authenticated' || !user) return null
  const rev =
    'getSessionRevision' in c && typeof c.getSessionRevision === 'function'
      ? c.getSessionRevision()
      : undefined
  return \`\${oid(c)}:\${typeof rev === 'number' ? \`session:\${rev}\` : user.id != null ? \`account:\${typeof user.id}:\${String(user.id)}\` : \`profile:\${oid(user)}\`}\`
}

function watchResourceViewer(fn: (v: string | null) => void): () => void {
  if (!hasAuthClient()) return () => {}
  const stop = getAuthClient().subscribe(() => fn(getResourceViewer()))
  fn(getResourceViewer())
  return stop
}

async function req<T>(v: string, send: (s: AbortSignal) => Promise<T>, sig?: AbortSignal): Promise<T> {
  if (getResourceViewer() !== v) throw new Error('The session changed.')
  const ac = new AbortController()
  const stop = watchResourceViewer((cur) => {
    if (cur !== v) ac.abort()
  })
  try {
    const s = sig ? AbortSignal.any([sig, ac.signal]) : ac.signal
    s.throwIfAborted()
    const res = await send(s)
    s.throwIfAborted()
    if (getResourceViewer() !== v) throw new Error('The session changed.')
    return res
  } finally {
    stop()
  }
}

${
  parameterizeHttp
    ? `type WriteOpts = { signal: AbortSignal; timeoutWithSignal: boolean }
type RawHttp = ResourceHttp & {
  post(p: string, b?: unknown, o?: WriteOpts): Promise<{ data: unknown }>
  put(p: string, b?: unknown, o?: WriteOpts): Promise<{ data: unknown }>
  patch(p: string, b?: unknown, o?: WriteOpts): Promise<{ data: unknown }>
  delete(p: string, o?: WriteOpts): Promise<{ data: unknown }>
}
function resourceHttp(v: string, getHttp: () => ResourceHttp): ResourceHttp {
  const c = getHttp() as RawHttp
  const w = (signal: AbortSignal): WriteOpts => ({ signal, timeoutWithSignal: true })
  return {
    get: (p, o) => req(v, (signal) => c.get(p, { ...o, signal }), o?.signal),
    post: (p, b) => req(v, (s) => c.post(p, b, w(s))),
    put: (p, b) => req(v, (s) => c.put(p, b, w(s))),
    patch: (p, b) => req(v, (s) => c.patch(p, b, w(s))),
    delete: (p) => req(v, (s) => c.delete(p, w(s))),
  }
}`
    : `function resourceHttp(v: string): ResourceHttp {
  const c: ResourceHttp & ReturnType<typeof ${factory.http.client}> = ${factory.http.client}()
  const w = (signal: AbortSignal) => ({ signal, timeoutWithSignal: true })
  return {
    get: (p, o) => req(v, (signal) => c.get(p, { ...o, signal }), o?.signal),
    post: (p, b) => req(v, (s) => c.post(p, b, w(s))),
    put: (p, b) => req(v, (s) => c.put(p, b, w(s))),
    patch: (p, b) => req(v, (s) => c.patch(p, b, w(s))),
    delete: (p) => req(v, (s) => c.delete(p, w(s))),
  }
}`
}`
    : parameterizeHttp
      ? `const getResourceViewer = (): string | null => 'public'

function resourceHttp(_v: string, getHttp: () => ResourceHttp): ResourceHttp {
  return getHttp()
}`
      : `const getResourceViewer = (): string | null => 'public'`
  const observe = observer
    ? `

function useResourceViewer(): ${observer.type} {
  ${auth ? observer.body : `return ${observer.publicValue}`}
}${view && framework === 'svelte' ? '\n\nexport { useResourceViewer }' : ''}`
    : ''
  const write = writes
    ? `

function getWriteViewer(): string {
  const v = getResourceViewer()
  if (v === null) throw new Error('The session is not ready.')
  return v
}`
    : ''
  return {
    source: source + observe + write,
    imports,
    http: auth ? '() => resourceHttp(viewer)' : factory.http.client,
  }
}

/** Keep the resource instance shared across reads and writes of the active viewer. */
export const scopedResources = `function scopeResource<T, A extends string[]>(
  create: (v: string, ...a: A) => T,
): (v: string, ...a: A) => T {
  let cur: string | null = null
  const map = new Map<string, T>()
  return (v, ...a) => {
    if (v !== cur) {
      cur = v
      map.clear()
    }
    const k = JSON.stringify(a)
    let hit = map.get(k)
    if (hit === undefined) map.set(k, (hit = create(v, ...a)))
    return hit
  }
}`
