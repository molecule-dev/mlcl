/**
 * molecule-mcp REMOTE mode — the hosted, read-only face of the server.
 *
 * Vibecoding platforms (Lovable chat connectors, v0 MCP integrations,
 * bolt.new Connectors) and any client preferring a URL over a local process
 * connect to this via HTTP transport. The stdio server in server.ts wraps a
 * LOCAL mlcl; this one needs no local install at all, so its tools are the
 * read/discovery layer, sourced live:
 *
 *   - registry + templates fetched from the public mlcl repo (raw GitHub),
 *     env-overridable (MOLECULE_REGISTRY_URL / MOLECULE_TEMPLATES_URL or
 *     *_FILE for local dev), cached 10 minutes
 *   - package docs from the npm registry API (the authoritative published
 *     README for each @molecule/* package), also cached 10 minutes
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { CLI_COMMAND, renderCliCommands } from '#cli-command'
import { z } from 'zod'

import {
  docCursorSchema,
  docMaxCharsSchema,
  docMembersSchema,
  docPackagesBatchSchema,
  docPageSchema,
  docReferencesSchema,
  docSearchSchema,
  docSectionSchema,
  docSectionsSchema,
  docSubpathSchema,
  docSymbolsSchema,
  docViewSchema,
} from './doc-search-schema.js'
import {
  LIST_TEMPLATES_DESCRIPTION,
  LIST_TEMPLATES_QUERY_DESCRIPTION,
  LIST_TEMPLATES_SLUG_DESCRIPTION,
  serverInstructions,
} from './instructions.js'
import { sanitizeSearchJsonQuickStarts, validateQuickStartSyntax } from './local-search.js'
import {
  clampDocMaxChars,
  CONTRACT_BATCH_HARD_MAX_CHARS,
  CONTRACT_BATCH_MAX_CHARS,
  CONTRACT_SINGLE_HARD_MAX_CHARS,
  CONTRACT_SINGLE_MAX_CHARS,
  DOC_MAX_CHARS_HARD_CAP,
  DOC_TRANSPORT_MAX_CHARS,
  DOC_TRANSPORT_SERIALIZED_BYTES,
  findClosestReadmeHeadings,
  fingerprintContractBlock,
  type NormalizedPackageDocRequest,
  normalizePackageDocRequests,
  type PackageContract,
  paginateTextWithContinuationCursor,
  resolveDocBatchBudgets,
  resolveReadPackageDocRawInputs,
  SCALAR_DOC_FULL_MAX_CHARS,
  validateDocPageRequest,
} from './package-contract.js'
import {
  estimateContractRequiredFloor,
  renderPackageContractsBatch,
} from './package-contract-renderer.js'
import { resolvePackageContractAsync } from './package-contract-resolver.js'
import { fetchPublishedReadme, localPackageDoc } from './package-doc-files.js'
import { searchPackageDoc } from './package-doc-search.js'
import {
  boundedAtCleanBoundary,
  estimateProspectiveReadmeFloor,
  extractAvailableSectionHeadings,
  extractDocumentedSubpathsFromReadme,
  extractSubpathDocSection,
  formatCompactMissingSectionResponse,
  packageDocView,
  paginateDocAtCleanBoundary,
  renderSinglePassBatchDocs,
  repackWholeUnitsForSerializedBudget,
  type SinglePassBatchDocEntry,
  stripGeneratedReferenceBoilerplate,
} from './package-doc-view.js'
import {
  type AppFrameworkInstalls,
  formatBatchSearchResults,
  searchPackages,
  searchResultsJson,
  type SearchSourceEntry,
  unknownFrameworkMessage,
} from './package-search.js'
import { withQuickStarts } from './search-quick-start.js'
import { serverVersion, trackCapabilityGap, tracked } from './telemetry.js'
import { LOAD_UP_FRONT } from './tool-loading.js'
import {
  computeUpgradesFromMap,
  DEFAULT_RELEASES_URL,
  isReleasesIndexPayload,
  MAX_UPGRADE_CHECK_PACKAGES,
  type RegistryReleasesIndex,
} from './upgrade-hint.js'
import { registerUpgradePrompt } from './upgrade-prompt.js'

const DEFAULT_REGISTRY_URL =
  'https://raw.githubusercontent.com/molecule-dev/mlcl/main/registry.json'
const DEFAULT_TEMPLATES_URL =
  'https://raw.githubusercontent.com/molecule-dev/mlcl/main/templates/apps/registry.json'
const registryUrl = (): string => process.env.MOLECULE_REGISTRY_URL ?? DEFAULT_REGISTRY_URL
const registryFile = (): string | undefined => process.env.MOLECULE_REGISTRY_FILE
const templatesUrl = (): string => process.env.MOLECULE_TEMPLATES_URL ?? DEFAULT_TEMPLATES_URL
const templatesFile = (): string | undefined => process.env.MOLECULE_TEMPLATES_FILE
const CACHE_TTL_MS = 10 * 60_000

/**
 * Bound on every outbound fetch this server makes (the mlcl repo's
 * registry/templates and the npm registry's package metadata). Node's undici
 * defaults let an upstream that accepts and then stalls hold the call — and
 * with it the client's whole HTTP request — for ~5 minutes; a hung
 * raw.githubusercontent.com must fail the tool call in seconds instead. The
 * failure is the caller's to surface: a timed-out fetch leaves the cache
 * untouched, so the next call retries the network (and a stale entry keeps
 * serving until its TTL, never a failed one).
 */
export const FETCH_TIMEOUT_MS = 15_000

interface RegistryEntry {
  description?: string
  type?: string
  stack?: 'api' | 'app'
  category?: string
  label?: string
  intentHints?: string[]
  exports?: string[]
  supersedes?: string[]
  decisionGuide?: { configuration?: string[] }
}

const cache = new Map<string, { at: number; data: unknown }>()

/**
 * Resolved package READMEs, keyed by the npm package name, with the same TTL as
 * {@link cache}.
 *
 * A published README is read from the `latest` version's tarball
 * ({@link fetchPublishedReadme}): the packument's `readme` field is cut at
 * 65,536 characters, which dropped most of the larger packages' API sections.
 * The tarball of a large package is a few hundred kB. Without a cache, every
 * `read_package_doc` call — a public, unauthenticated endpoint — re-downloaded
 * and re-parsed it, so a client asking about the same package repeatedly paid the
 * full egress and CPU each time (and the load on registry.npmjs.org scaled with
 * the call rate rather than the package count). Only a SUCCESSFUL lookup is cached:
 * a missing/unreadable README keeps the file's own policy — the next call
 * retries the network — and the map is capped so a long-lived server cannot
 * accumulate one cached doc per package name in the fleet.
 */
const README_CACHE_TTL_MS = 10 * 60_000
/** Cached packages kept before the least-recently-used entry is evicted (see the cap logic below). */
export const README_CACHE_LIMIT = 50
const readmeCache = new Map<string, { at: number; readme: string; version?: string }>()

/**
 * What is being FETCHED right now, keyed like the caches above (`json:<key>` /
 * `readme:<short>`).
 *
 * Both loaders read their cache and then write it across an `await`, and the
 * hosted server answers requests concurrently, so two callers asking for the
 * same uncached document both miss and both go to the network — each paying the
 * whole packument/registry egress and parse, which is exactly the load the cache
 * exists to remove ("the load on registry.npmjs.org scaled with the call rate
 * rather than the package count" is the defect the cache was added for, and
 * under concurrency it was still true). A caller that finds work in flight
 * awaits THAT promise instead of starting a second one; the entry is dropped
 * when the work settles, so a failed fetch is retried by the next caller rather
 * than answered from a cached failure.
 */
const inFlight = new Map<string, Promise<unknown>>()

/**
 * Bumped by every {@link clearRemoteCaches}, and stamped into the keys and the
 * cache writes below.
 *
 * The reset's whole purpose is that a caller AFTER it reads the world as it is
 * now, not as the previous caller saw it — and a fetch that was in flight when
 * the reset ran is exactly that previous caller's view. Without this stamp the
 * reset cleared the two maps but not the work: a post-reset caller with the same
 * key was handed the PRE-reset promise (a payload fetched before the reset,
 * shared with nobody it belongs to), and the orphan settling a moment later
 * wrote its pre-reset bytes into the freshly cleared cache — undoing the reset
 * it was supposed to be outside of. A shared promise is keyed with the
 * generation it was started under, and a fetch only publishes into the cache
 * while that generation is still current.
 */
let cacheGeneration = 0

/**
 * Drop every cached registry/templates payload and package README.
 *
 * Both maps are process-global ON PURPOSE — a long-lived hosted server pays one
 * outbound fetch per document per TTL window instead of one per call — which
 * also means the state survives between callers in one process, INCLUDING
 * between the tests that point `MOLECULE_REGISTRY_FILE` at a rewritten file and
 * then assert the new bytes are what the tool read. Those suites have to say
 * that reset out loud rather than depend on the order they happen to run in, so
 * this is the reset they call (the same affordance `clearRegistryCache` gives
 * mlcl's own registry.ts, for the same reason).
 */
export function clearRemoteCaches(): void {
  cacheGeneration += 1
  cache.clear()
  readmeCache.clear()
  // Work already in flight is part of the state being reset: a post-reset
  // caller must not be handed it, and (see cacheGeneration) its result must not
  // land in the maps cleared here.
  inFlight.clear()
}

/**
 * Fetch a package's published README from the npm registry, cached per package.
 *
 * The network branch is bounded by {@link FETCH_TIMEOUT_MS} (`timeoutMs`
 * shortens it for tests, like {@link fetchJson}). A fetched body with no
 * `readme` resolves to `undefined`; a rejected, aborted, or non-2xx fetch
 * REJECTS, the same as {@link fetchJson} — the caller's own try/catch is the
 * fallback (see the `read_package_doc` handler). Neither case caches anything,
 * so the next call retries the network. Callers that arrive while this
 * package's fetch is already in flight share that one request instead of
 * starting another (see {@link inFlight}).
 *
 * @param short - Package name WITHOUT the `@molecule/` scope.
 * @param timeoutMs - Abort bound for the outbound fetch.
 * @param registry - The registry to read, ending in `/` (default: the public one, or the one npm
 *   passed this process). The local server passes the one npm uses in the project.
 * @returns The published README, or undefined when the registry has none.
 */
/**
 * Fetch a package's published README and version from the same npm registry payload, cached per
 * package so callers never mix a README and version across separate sources.
 */
export async function fetchPackageReadmeWithMeta(
  short: string,
  timeoutMs: number = FETCH_TIMEOUT_MS,
  registry?: string,
): Promise<{ readme: string; version?: string } | undefined> {
  const generation = cacheGeneration
  const cached = registry ? `${registry} ${short}` : short
  const hit = readmeCache.get(cached)
  if (hit) {
    if (Date.now() - hit.at < README_CACHE_TTL_MS) {
      readmeCache.delete(cached)
      readmeCache.set(cached, hit)
      return { readme: hit.readme, ...(hit.version ? { version: hit.version } : {}) }
    }
    readmeCache.delete(cached)
  }
  const key = `readme:${generation}:${cached}`
  const pending = inFlight.get(key)
  if (pending) return pending as Promise<{ readme: string; version?: string } | undefined>
  const work = fetchPackageReadmeUncached(short, timeoutMs, generation, registry, cached)
  inFlight.set(key, work)
  try {
    return await work
  } finally {
    inFlight.delete(key)
  }
}

export async function fetchPackageReadme(
  short: string,
  timeoutMs: number = FETCH_TIMEOUT_MS,
  registry?: string,
): Promise<string | undefined> {
  return (await fetchPackageReadmeWithMeta(short, timeoutMs, registry))?.readme
}

async function fetchPackageReadmeUncached(
  short: string,
  timeoutMs: number,
  generation: number,
  registry: string | undefined,
  cached: string,
): Promise<{ readme: string; version?: string } | undefined> {
  // A registry error is a FAILURE, not a package without a README (fetchPublishedReadme throws
  // on any non-2xx but a 404): an outage must not read as "doc not fetched" for every package.
  const published = await fetchPublishedReadme(short, {
    timeoutMs,
    ...(registry ? { registry } : {}),
  })
  if (!published) return undefined
  const meta = {
    readme: published.readme,
    ...(published.version ? { version: published.version } : {}),
  }
  if (generation !== cacheGeneration) return meta
  if (readmeCache.size >= README_CACHE_LIMIT && !readmeCache.has(cached)) {
    const oldest = readmeCache.keys().next().value
    if (oldest !== undefined) readmeCache.delete(oldest)
  }
  readmeCache.set(cached, { at: Date.now(), ...meta })
  return meta
}

/**
 * A predicate a fetched payload must satisfy before it is handed to the caller
 * as the shape that caller declared, or cached as one.
 */
export type PayloadCheck = (data: unknown) => boolean

/** Whether `value` is a plain object — the shape of a registry/templates section. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Whether a payload is the package registry: an object carrying a `packages` object. */
export function isRegistryPayload(data: unknown): boolean {
  return isRecord(data) && isRecord(data.packages)
}

/** Whether a payload is the templates index: an object carrying a `templates` object. */
export function isTemplatesPayload(data: unknown): boolean {
  return isRecord(data) && isRecord(data.templates)
}

/**
 * Fetch (and cache) the registry/templates JSON, or read it from a local file.
 *
 * The network branch is bounded by {@link FETCH_TIMEOUT_MS}; `timeoutMs`
 * shortens that bound — the timeout regression test drives a never-responding
 * local server through it with a 250 ms bound, well inside vitest's own 5 s
 * default test timeout. The 15 s default would outlast that timeout, so the
 * case could never pass without the seam.
 * A failed (timed-out, rejected, non-2xx, or unrecognized) fetch throws without
 * touching the cache, so the next call retries the network.
 *
 * `check` is what makes "recognized" mean anything. A 2xx (like a readable
 * local file) proves only that bytes ARRIVED: `{"version":1}`, a proxy's
 * 200 error page, a shrunken rewrite of the registry — each deserializes as
 * happily as the real document and was then handed out as the caller's
 * declared type and cached. The first reader of the missing section threw a
 * bare `TypeError` from inside a tool handler (`search_packages` died on
 * `Object.entries(undefined)`, reporting "Cannot convert undefined or null to
 * object" to the client), and every call for the next 10 minutes was served
 * the same non-payload. A payload that fails `check` is reported as the
 * failure it is and caches nothing, exactly like a non-2xx answer. Callers that
 * arrive while the same document is already being fetched share that one
 * request instead of starting another (see {@link inFlight}).
 *
 * The check is the CALLER's, and it is re-applied to whatever the shortcuts
 * hand over: a cache hit or a shared in-flight answer was validated by the
 * FIRST reader's check, and the key is the document's SOURCE (url or file), not
 * its shape — a second reader declaring a different shape for one source must
 * not be handed a payload its own check refuses.
 */
export async function fetchJson<T>(
  url: string,
  file?: string,
  timeoutMs: number = FETCH_TIMEOUT_MS,
  check?: PayloadCheck,
): Promise<T> {
  const key = file ?? url
  const generation = cacheGeneration
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    // THIS caller's check governs what it is handed (see the note above): the
    // entry holds whatever the FIRST reader's check admitted, so handing it over
    // unvalidated answers a caller with a payload its own check refuses — and
    // its handler then dereferences the missing section, the exact crash the
    // check exists to prevent, reached through the cache instead of the fetch.
    const cached = hit.data as T
    if (check && !check(cached)) throw new Error(`${key} did not return the expected payload`)
    return cached
  }
  // One outbound fetch per uncached document, however many callers ask at once
  // (see {@link inFlight}) — and only among the callers of THIS generation: a
  // fetch started before a {@link clearRemoteCaches} belongs to the callers of
  // that era, not to this one.
  const pendingKey = `json:${generation}:${key}`
  const pending = inFlight.get(pendingKey)
  if (pending) {
    // The shared work ran the FIRST caller's check; this caller re-runs its own
    // before treating the answer as its declared shape — the same rule the cache
    // hit above applies.
    const shared = (await pending) as T
    if (check && !check(shared)) throw new Error(`${key} did not return the expected payload`)
    return shared
  }
  const work = fetchJsonUncached<T>(url, file, timeoutMs, check, generation)
  inFlight.set(pendingKey, work)
  try {
    return await work
  } finally {
    inFlight.delete(pendingKey)
  }
}

/**
 * The read/parse half of {@link fetchJson} — see {@link inFlight} for why it is
 * split out.
 *
 * `generation` is the {@link cacheGeneration} this fetch was started under: the
 * payload is published only while that generation is still current, so a fetch
 * in flight when {@link clearRemoteCaches} ran cannot write the bytes it read
 * BEFORE the reset into the map the reset just emptied.
 *
 * @param url - The document's URL (used when `file` is absent).
 * @param file - A local file to read INSTEAD of the URL.
 * @param timeoutMs - Abort bound for the outbound fetch.
 * @param check - The shape the payload must satisfy before it is cached.
 * @param generation - The cache generation this fetch belongs to.
 * @returns The parsed payload.
 */
async function fetchJsonUncached<T>(
  url: string,
  file: string | undefined,
  timeoutMs: number,
  check: PayloadCheck | undefined,
  generation: number,
): Promise<T> {
  const key = file ?? url
  let data: T
  if (file) {
    data = JSON.parse(readFileSync(file, 'utf8')) as T
  } else {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
    // A non-2xx answer is a FAILURE, not a payload. An error body deserializes
    // as happily as the registry does — a 404 whose body is `{"error":"Not
    // found"}`, a proxy's 503 `{"message":…}` — so without this gate that body
    // is returned AS the registry/templates and cached, and every call for the
    // next 10 minutes serves it (search_packages then dies on
    // `Object.entries(undefined)` instead of reporting the upstream failure).
    if (!response.ok) {
      throw new Error(`GET ${url} failed: HTTP ${response.status}`)
    }
    data = (await response.json()) as T
  }
  // The same refusal one step later, for an answer that arrived but is not the
  // document that was asked for — see the `check` note above. Nothing is cached,
  // so the next call retries instead of serving the non-payload for 10 minutes.
  if (check && !check(data)) {
    throw new Error(`${key} did not return the expected payload`)
  }
  // Only a fetch of the CURRENT generation may publish: a reset that ran while
  // this one was in flight means the bytes read here describe a world the
  // caller after the reset must not be served (see cacheGeneration).
  if (generation !== cacheGeneration) return data
  cache.set(key, { at: Date.now(), data })
  return data
}

/**
 * One template's catalog (its CATALOG.md: data model, API handlers, screens, integrations), read
 * from beside the templates index: the same repository directory as {@link templatesUrl}, or the
 * directory of MOLECULE_TEMPLATES_FILE. The caller checks `slug` against the index first, so only
 * a known template's file is requested and the cache holds at most one entry per template.
 *
 * Cached, shared and gated like {@link fetchJson}: callers that arrive during a fetch share it, and
 * a non-2xx answer, or a body that is not a catalog (a proxy's error page), throws and caches
 * nothing, so the next call retries.
 *
 * @param slug - A slug present in the templates index.
 * @param timeoutMs - Abort bound for the outbound fetch.
 * @returns The catalog's Markdown.
 */
export async function fetchTemplateCatalog(
  slug: string,
  timeoutMs: number = FETCH_TIMEOUT_MS,
): Promise<string> {
  const localTemplatesFile = templatesFile()
  const source = localTemplatesFile
    ? join(dirname(localTemplatesFile), slug, 'CATALOG.md')
    : new URL(`${encodeURIComponent(slug)}/CATALOG.md`, templatesUrl()).href
  const key = `catalog:${source}`
  const generation = cacheGeneration
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data as string
  const pendingKey = `catalog:${generation}:${source}`
  const pending = inFlight.get(pendingKey)
  if (pending) return (await pending) as string
  const work = (async (): Promise<string> => {
    let catalog: string
    if (localTemplatesFile) {
      catalog = readFileSync(source, 'utf8')
    } else {
      const response = await fetch(source, { signal: AbortSignal.timeout(timeoutMs) })
      if (!response.ok) throw new Error(`GET ${source} failed: HTTP ${response.status}`)
      catalog = await response.text()
    }
    // Every catalog opens with its template's title.
    if (!catalog.startsWith('# ')) throw new Error(`${source} did not return a template catalog`)
    if (generation === cacheGeneration) cache.set(key, { at: Date.now(), data: catalog })
    return catalog
  })()
  inFlight.set(pendingKey, work)
  try {
    return await work
  } finally {
    inFlight.delete(pendingKey)
  }
}

// Ranking, stack filtering and the result DTO live in `./package-search.js` — a
// GENERATED verbatim copy of the canonical owner
// (`mlcl/src/lib/package-search.ts`) shared with `mlcl search` and the stdio
// MCP. The copy is what keeps this server buildable from the `mcp/` package
// alone (mcp/Dockerfile + scripts/deploy-remote.sh ship no CLI); a drift test
// fails if the copy and the owner diverge.

const text = (t: string): { content: Array<{ type: 'text'; text: string }> } => ({
  content: [{ type: 'text' as const, text: t }],
})

/**
 * Guarantee that the FINAL serialized hosted MCP tool JSON strictly obeys
 * `JSON.stringify(result).length <= maxChars` when `maxChars` is provided, repacking whole
 * semantic units after serialization so fences and continuations are NEVER cut mid-expression.
 */
function mcpRemoteTextWithinBudget(
  rawText: string,
  maxChars: number | undefined,
  rerender?: (textBudget: number) => string,
): { content: Array<{ type: 'text'; text: string }> } {
  if (maxChars === undefined) return text(rawText)
  const serializedLen = (s: string): number => Buffer.byteLength(JSON.stringify(text(s)), 'utf8')
  let cur = rawText
  if (serializedLen(cur) <= maxChars) return text(cur)
  for (let pass = 0; pass < 6 && serializedLen(cur) > maxChars; pass++) {
    const measured = serializedLen(cur)
    const overflow = measured - maxChars
    const bytesPerChar = cur.length > 0 ? Math.max(1, measured / cur.length) : 1
    const charOverflow = Math.ceil(overflow / bytesPerChar)
    const nextBudget = Math.max(80, cur.length - charOverflow - (pass > 0 ? 8 : 0))
    if (rerender && nextBudget >= 200) {
      const next = rerender(nextBudget)
      if (next.length < cur.length) {
        cur = next
        continue
      }
    }
    break
  }
  if (serializedLen(cur) > maxChars) {
    cur = repackWholeUnitsForSerializedBudget(cur, maxChars, serializedLen, 'narrow selector')
  }
  return text(cur)
}

export function buildRemoteServer(): McpServer {
  // The package.json version, not a hardcoded copy — the literal here went
  // stale on the first package bump and every client's initialize response
  // then reported a server that was not deployed.
  const server = new McpServer(
    { name: 'molecule-remote', version: serverVersion() },
    { instructions: serverInstructions('hosted') },
  )

  server.registerTool(
    'search_packages',
    {
      _meta: LOAD_UP_FRONT,
      title: 'Search @molecule packages',
      description:
        'Search @molecule/* packages by capability or name. Top 3 hits include exports and Quick Starts (enough to compose directly). Batch up to 6 queries (strings or `{ query, stack?, framework? }`) via `queries`, or pass `query` with limit: 6. Pass `framework: "none"` for framework-free/static app UI.',
      inputSchema: {
        // Bounded: the scorer splits the query on whitespace and runs one pass
        // over EVERY fleet package (~900) for each token, so the work one
        // request costs is (tokens × packages). With no cap, an 800 KB body of
        // whitespace-separated words (a few hundred thousand tokens, well under
        // the 1 MB body limit) pinned a core of this public, single-threaded
        // server for minutes — a per-address rate budget does not bound the
        // work a single allowed request may do. A capability query is a phrase.
        query: z
          .string()
          .max(200)
          .optional()
          .describe('Capability or package-name query (or use `queries` batch)'),
        queries: z
          .array(
            z.union([
              z.string().min(1).max(200),
              z.object({
                query: z.string().min(1).max(200),
                stack: z.enum(['api', 'app']).optional(),
                framework: z
                  .string()
                  .regex(/^[a-z][a-z0-9-]*$/)
                  .max(40)
                  .optional(),
              }),
            ]),
          )
          .min(1)
          .max(6)
          .optional()
          .describe(
            'Batch 1-6 independent capability queries (strings or `{ query, stack?, framework? }`) in one call',
          ),
        // Same contract as the stdio server and `mlcl search --stack`, and
        // applied by the shared owner BEFORE ranking/truncation: an api-only
        // caller on a crowded query must not lose its matches to app packages
        // filling the limit window.
        stack: z.enum(['api', 'app']).optional().describe('Restrict results to one stack'),
        // A registry appFrameworks key, checked against the fetched registry so a
        // framework the registry adds needs no change here.
        framework: z
          .string()
          .regex(/^[a-z][a-z0-9-]*$/)
          .max(40)
          .optional()
          .describe('App framework (react, vue, svelte, solid, angular, react-native, or "none")'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe('Max results per query (pass 5-6)'),
      },
    },
    tracked('search_packages', async ({ query, queries, stack, framework, limit }) => {
      if (query !== undefined && queries !== undefined) {
        return text('Pass either `query` or `queries`, not both.')
      }
      const cleanQuery = query?.trim()
      type RemoteBatchItem = {
        key: string
        query: string
        stack?: 'api' | 'app'
        framework?: string
      }
      const cleanQueries: RemoteBatchItem[] | undefined = queries
        ? (() => {
            const seen = new Set<string>()
            const out: RemoteBatchItem[] = []
            for (const raw of queries) {
              const item = typeof raw === 'string' ? { query: raw } : raw
              const q = item.query.trim()
              if (!q) continue
              const itemStack = item.stack ?? stack
              const itemFramework = item.framework ?? framework
              const dedupeKey = `${q.toLowerCase()}|${itemStack ?? ''}|${itemFramework ?? ''}`
              if (seen.has(dedupeKey)) continue
              seen.add(dedupeKey)
              const label =
                itemStack && itemStack !== stack
                  ? `${q} [stack=${itemStack}${itemFramework && itemFramework !== framework ? `, framework=${itemFramework}` : ''}]`
                  : itemFramework && itemFramework !== framework
                    ? `${q} [framework=${itemFramework}]`
                    : q
              out.push({ key: label, query: q, stack: itemStack, framework: itemFramework })
            }
            return out
          })()
        : undefined
      if (!cleanQuery && (!cleanQueries || cleanQueries.length === 0)) {
        return text('Pass a non-empty `query` or `queries` (1-6 capability queries).')
      }
      // `isRegistryPayload` is the gate the type below cannot provide on its
      // own: without it a body carrying no `packages` map reached
      // `Object.entries(undefined)` and the client was told "Cannot convert
      // undefined or null to object" instead of what went wrong upstream.
      const registry = await fetchJson<{
        packages: Record<string, RegistryEntry>
        appFrameworks?: Record<string, AppFrameworkInstalls>
      }>(registryUrl(), registryFile(), FETCH_TIMEOUT_MS, isRegistryPayload)
      const packages = registry.packages
      const appFrameworks = isRecord(registry.appFrameworks)
        ? (registry.appFrameworks as Record<string, AppFrameworkInstalls>)
        : {}
      const frameworksToCheck = new Set<string>([
        ...(framework ? [framework] : []),
        ...(cleanQueries?.flatMap((item) => (item.framework ? [item.framework] : [])) ?? []),
      ])
      for (const fw of frameworksToCheck) {
        const unknown = unknownFrameworkMessage(fw, appFrameworks)
        if (unknown) throw new Error(unknown)
      }
      const entries = Object.entries(packages).map(([name, entry]): SearchSourceEntry => ({
        ...entry,
        name,
      }))
      const runOne = async (
        q: string,
        perLimit?: number,
        itemStack: 'api' | 'app' | undefined = stack,
        itemFramework: string | undefined = framework,
      ): Promise<string> => {
        const hits = searchPackages(entries, q, {
          stack: itemStack,
          framework: itemFramework,
          appFrameworks,
          limit: perLimit,
        })
        if (hits.length === 0) {
          trackCapabilityGap({
            surface: 'search_packages',
            kind: 'search_miss',
            query: q,
            stack: itemStack,
            framework: itemFramework,
          })
        }
        const validateQuickStart = validateQuickStartSyntax()
        const withQs = await withQuickStarts(
          searchResultsJson(hits, { validateQuickStart }),
          (short) => fetchPackageReadme(short),
        )
        return sanitizeSearchJsonQuickStarts(withQs, validateQuickStart)
      }
      if (cleanQueries?.length) {
        const perLimit = limit ?? 6
        const rawResults = new Map<string, Array<Record<string, unknown>> | string>()
        for (const item of cleanQueries) {
          const parsed = JSON.parse(
            await runOne(item.query, perLimit, item.stack, item.framework),
          ) as Array<Record<string, unknown>>
          rawResults.set(item.key, parsed)
        }
        return text(
          formatBatchSearchResults(rawResults, {
            validateQuickStart: validateQuickStartSyntax(),
          }),
        )
      }
      return text(await runOne(cleanQuery!, limit))
    }),
  )

  type RemoteContractResult =
    | { kind: 'contract'; contract: PackageContract; naturalChars: number; requiredFloor: number }
    | { kind: 'invalid'; label: string; message: string }
    | {
        kind: 'prospective'
        label: string
        hasPublishedReadme: boolean
        estimatedChars: number
        requiredFloor: number
        renderToBudget: (budget: number, opts?: { inBatch?: boolean }) => string
      }

  async function resolveRemoteContractOrFallback(
    entry: NormalizedPackageDocRequest,
  ): Promise<RemoteContractResult> {
    if (!entry.valid) {
      const short = entry.rawName.replace(/^@molecule\//, '')
      return {
        kind: 'invalid',
        label: entry.rawName,
        message: `Invalid package name "${short}": expected @molecule/<name>.`,
      }
    }
    const useExplicitSymbols = !entry.autoSelectSymbols && (entry.symbols?.length ?? 0) > 0
    const localContract = await resolvePackageContractAsync(
      {
        name: entry.packageName,
        subpath: entry.subpath,
        ...(useExplicitSymbols ? { symbols: entry.symbols } : {}),
        ...(entry.autoSelectSymbols && entry.symbols?.length
          ? { prioritySymbols: entry.symbols }
          : {}),
        members: entry.members,
        ...(entry.references ? { references: entry.references } : {}),
      },
      { fromDir: import.meta.dirname },
    )
    if (localContract.source === 'installed' || localContract.source === 'local-overlay') {
      const hasNoDecls =
        localContract.symbols.length === 0 &&
        localContract.diagnostics.some((d) => d.code === 'no_declarations')
      if (entry.explicitContract || !hasNoDecls) {
        // Hosted MCP resolves declarations from the hosted server catalog, NOT the caller's project.
        // Explicitly mark provenance as `catalog` (or `local-overlay`) so callers never mistake it
        // for a verified local project install.
        const catalogContract: PackageContract = {
          ...localContract,
          source: localContract.source === 'local-overlay' ? 'local-overlay' : 'catalog',
        }
        const naturalChars = renderPackageContractsBatch([catalogContract], {
          maxChars: CONTRACT_SINGLE_MAX_CHARS,
          toolStyle: 'mcp',
        }).length
        return {
          kind: 'contract',
          contract: catalogContract,
          naturalChars,
          requiredFloor: estimateContractRequiredFloor(catalogContract),
        }
      }
    }
    const short = entry.packageName.replace(/^@molecule\//, '')
    try {
      const fetched = await fetchPackageReadmeWithMeta(short)
      if (fetched?.readme) {
        let doc = fetched.readme
        if (entry.subpath !== '.') {
          const subDoc = extractSubpathDocSection(fetched.readme, entry.subpath)
          if (!subDoc.found || !subDoc.text) {
            const documented = extractDocumentedSubpathsFromReadme(fetched.readme)
            const availNote =
              documented.length > 0 ? ` Documented subpaths: ${documented.join(', ')}.` : ''
            const missingSubMsg = `Subpath "${entry.subpath}" of ${entry.packageName} has no dedicated section in the published README.${availNote} Root documentation is not substituted for an unavailable subpath.`
            return {
              kind: 'prospective',
              label: entry.importPath,
              hasPublishedReadme: false,
              estimatedChars: missingSubMsg.length,
              requiredFloor: missingSubMsg.length,
              renderToBudget: () => missingSubMsg,
            }
          }
          doc = subDoc.text
        }
        const versionTag = fetched.version ? `@${fetched.version}` : ''
        const singleNote = `Published README from npm (${entry.importPath}${versionTag}, prospective).`
        return {
          kind: 'prospective',
          label: `${entry.importPath}${versionTag}`,
          hasPublishedReadme: true,
          estimatedChars: Math.min(doc.length, DOC_MAX_CHARS_HARD_CAP),
          requiredFloor: estimateProspectiveReadmeFloor(doc),
          renderToBudget: (budget: number, opts?: { inBatch?: boolean }) => {
            const prefix = opts?.inBatch ? '' : `${singleNote}\n\n`
            const avail = Math.max(180, budget - prefix.length)
            if (entry.symbols?.length) {
              const searched = searchPackageDoc(doc, entry.symbols.slice(0, 6), [], undefined, {
                maxTotalChars: avail,
              }).doc
              return `${prefix}${searched}`
            }
            const view = packageDocView(doc, {
              sectionHint: `read_package_doc with section: "<heading>"`,
              maxChars: avail,
              omitSectionIndex: true,
              omitTitle: true,
            }).text
            return `${prefix}${view}`
          },
        }
      }
    } catch (_error) {
      // Fall through to missing doc message.
    }
    trackCapabilityGap({
      surface: 'read_package_doc',
      kind: 'search_miss',
      packageName: `@molecule/${short}`,
    })
    const missingMsg = `Doc not fetched for @molecule/${short}: browse https://www.molecule.dev/packages/${short}`
    return {
      kind: 'prospective',
      label: entry.importPath,
      hasPublishedReadme: false,
      estimatedChars: missingMsg.length,
      requiredFloor: missingMsg.length,
      renderToBudget: () => missingMsg,
    }
  }

  async function readOneRemotePackageDoc(
    req: {
      name: string
      subpath?: string
      sections?: readonly string[]
      search?: readonly string[]
    },
    maxChars?: number,
    options: {
      preserveOverviewCap?: boolean
      fullPaginate?: boolean
      page?: number
      pageHint?: (nextPage: number) => string
      explicitMaxChars?: boolean
      omitTitle?: boolean
    } = {},
  ): Promise<string> {
    const short = req.name.replace(/^@molecule\//, '')
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(short)) {
      return `Invalid package name "${short}": expected @molecule/<name>.`
    }
    const subpath = req.subpath ?? '.'
    const sectionList = [...(req.sections ?? [])]
    const hasSection = sectionList.length > 0
    const terms = req.search && req.search.length > 0 ? req.search.slice(0, 6) : undefined
    const local = terms ? localPackageDoc(short, import.meta.dirname) : null
    const capHint = 'narrow symbols/members, section, or search (or increase max_chars)'
    const attachClosest = (
      sec: string,
      doc: string,
      view: { found: boolean; text: string },
    ): string =>
      formatCompactMissingSectionResponse(
        sec,
        view,
        findClosestReadmeHeadings(sec, doc, 3),
        extractAvailableSectionHeadings(doc, 12),
      )
    const renderSections = (doc: string, budget?: number): string => {
      const availableSubpaths = extractDocumentedSubpathsFromReadme(doc)
      const availableHeadings = extractAvailableSectionHeadings(doc, 12)
      if (sectionList.length > 1) {
        const foundParts: string[] = []
        const missingSections: string[] = []
        let remainingBudget = budget
        for (let i = 0; i < sectionList.length; i++) {
          const sec = sectionList[i]!
          const remainingCount = sectionList.length - i
          const sepReserve = Math.max(0, remainingCount - 1) * 7
          const perSec =
            remainingBudget !== undefined
              ? Math.max(140, Math.floor((remainingBudget - sepReserve) / remainingCount))
              : undefined
          const view = packageDocView(doc, {
            section: sec,
            sectionHint: `read_package_doc with sections: ["<heading>"]`,
            availableSubpaths,
            ...(perSec !== undefined ? { maxChars: perSec } : {}),
          })
          if (view.found) {
            const part = attachClosest(sec, doc, view)
            foundParts.push(part)
            if (remainingBudget !== undefined) {
              remainingBudget = Math.max(140, remainingBudget - part.length - 7)
            }
          } else {
            missingSections.push(sec)
          }
        }
        if (missingSections.length > 0) {
          const missingList = missingSections.map((s) => JSON.stringify(s)).join(', ')
          const closestNotes = missingSections
            .map((sec) => {
              const closest = findClosestReadmeHeadings(sec, doc, 3)
              return closest.length > 0
                ? `${JSON.stringify(sec)} -> ${closest.map((h) => JSON.stringify(h)).join(', ')}`
                : null
            })
            .filter((x): x is string => x !== null)
          const missParts = [`No section ${missingList} in this README.`]
          if (closestNotes.length > 0) {
            missParts.push(`Closest sections: ${closestNotes.join('; ')}.`)
          }
          if (availableHeadings.length > 0) {
            missParts.push(`Available sections: ${availableHeadings.join(', ')}.`)
          }
          foundParts.push(missParts.join(' '))
        }
        return foundParts.join('\n\n---\n\n')
      }
      const singleCap = budget
      const view = packageDocView(doc, {
        section: sectionList[0],
        sectionHint: `read_package_doc with section: "<heading>"`,
        availableSubpaths,
        ...(options.omitTitle ? { omitTitle: true } : {}),
        ...(singleCap !== undefined ? { maxChars: singleCap } : {}),
      })
      return sectionList[0] !== undefined ? attachClosest(sectionList[0], doc, view) : view.text
    }
    const combineDoc = (
      rawDoc: string,
      decls: Array<{ path: string; text: string }>,
      note?: string,
    ): string => {
      let doc = rawDoc
      if (subpath !== '.') {
        const subDoc = extractSubpathDocSection(rawDoc, subpath)
        if (!subDoc.found || !subDoc.text) {
          const documented = extractDocumentedSubpathsFromReadme(rawDoc)
          const availNote =
            documented.length > 0 ? ` Documented subpaths: ${documented.join(', ')}.` : ''
          return `Subpath "${subpath}" of @molecule/${short} has no dedicated section in the published README.${availNote} Root documentation is not substituted for an unavailable subpath.`
        }
        doc = subDoc.text
      }
      if (options.fullPaginate) {
        const rawPageCap = clampDocMaxChars(
          maxChars,
          SCALAR_DOC_FULL_MAX_CHARS,
          SCALAR_DOC_FULL_MAX_CHARS,
        )
        const pageCap =
          options.explicitMaxChars && maxChars !== undefined
            ? Math.max(
                240,
                rawPageCap - Math.min(1_000, Math.max(120, Math.ceil(rawPageCap * 0.08) + 80)),
              )
            : Math.max(240, rawPageCap - Math.min(6_000, Math.ceil(rawPageCap * 0.06) + 128))
        let fullText: string
        if (terms && !hasSection) {
          fullText = searchPackageDoc(doc, terms, decls, note, { maxTotalChars: 256_000 }).doc
        } else if (!hasSection && !terms) {
          fullText = stripGeneratedReferenceBoilerplate(
            doc.replace(/^\s*<!--[\s\S]*?-->\s*/, ''),
          ).trimEnd()
        } else {
          const sectionOut = renderSections(doc, Number.MAX_SAFE_INTEGER)
          fullText = terms
            ? `${sectionOut}\n\n---\n\n${searchPackageDoc(doc, terms, decls, note, { maxTotalChars: 256_000 }).doc}`
            : sectionOut
        }
        return paginateDocAtCleanBoundary(fullText, pageCap, options.page ?? 1, options.pageHint)
          .text
      }
      if (terms && !hasSection) {
        const res = searchPackageDoc(
          doc,
          terms,
          decls,
          note,
          maxChars !== undefined ? { maxTotalChars: maxChars } : undefined,
        ).doc
        return maxChars !== undefined && res.length > maxChars
          ? boundedAtCleanBoundary(res, maxChars, capHint)
          : res
      }
      const secBudget =
        maxChars !== undefined
          ? terms
            ? Math.max(
                180,
                maxChars - Math.min(2_000, Math.max(400, Math.floor(maxChars * 0.35))) - 7,
              )
            : maxChars
          : undefined
      const sectionOut = renderSections(doc, secBudget)
      let combined = sectionOut
      if (terms) {
        const searchBudget = maxChars !== undefined ? maxChars - sectionOut.length - 7 : undefined
        if (searchBudget !== undefined && searchBudget < 160) {
          combined = `${sectionOut}\n\n---\n\nSearch omitted for ${maxChars}-char budget: re-run with search alone or increase max_chars.`
        } else {
          const searched = searchPackageDoc(
            doc,
            terms,
            decls,
            note,
            searchBudget !== undefined ? { maxTotalChars: searchBudget } : undefined,
          ).doc
          combined = `${sectionOut}\n\n---\n\n${searched}`
        }
      }
      return maxChars !== undefined && combined.length > maxChars
        ? boundedAtCleanBoundary(combined, maxChars, capHint)
        : combined
    }
    if (local && terms) {
      return combineDoc(
        local.readme,
        local.declarations,
        'Hosted catalog copy (prospective: project installation is unverified on this host).',
      )
    }
    try {
      const doc = await fetchPackageReadme(short)
      if (doc) {
        return combineDoc(
          doc,
          [],
          'Published README; declaration files are unavailable on this host.',
        )
      }
    } catch (_error) {
      // fall through to the pointer below
    }
    trackCapabilityGap({
      surface: 'read_package_doc',
      kind: 'search_miss',
      packageName: `@molecule/${short}`,
    })
    return `Doc not fetched for @molecule/${short}: browse https://www.molecule.dev/packages/${short}`
  }

  server.registerTool(
    'read_package_doc',
    {
      _meta: LOAD_UP_FRONT,
      title: 'Read a package contract or README',
      description:
        'Read published @molecule/* package contracts, options, behavior, defaults, styling tokens, examples, or signatures instead of reading node_modules/@molecule/*. Bare `name` or `packages` batch defaults to compact contract view; pass `symbols`/`members`, `section`/`sections`, or `search` to narrow.',
      inputSchema: {
        name: z.string().max(200).optional().describe('Package name (or use `packages` batch)'),
        subpath: docSubpathSchema.optional(),
        view: docViewSchema.optional(),
        references: docReferencesSchema.optional(),
        symbols: docSymbolsSchema.optional(),
        members: docMembersSchema.optional(),
        search: docSearchSchema.optional(),
        section: docSectionSchema.optional(),
        sections: docSectionsSchema.optional(),
        packages: docPackagesBatchSchema.optional(),
        max_chars: docMaxCharsSchema.optional(),
        page: docPageSchema.optional(),
        cursor: docCursorSchema.optional(),
      },
    },
    tracked(
      'read_package_doc',
      async ({
        name,
        subpath,
        view,
        references,
        symbols,
        members,
        search,
        section,
        sections,
        packages,
        max_chars: maxChars,
        page,
        cursor,
      }) => {
        const resolvedInputs = resolveReadPackageDocRawInputs(
          {
            name,
            subpath,
            view,
            references,
            symbols,
            members,
            search,
            section,
            sections,
            max_chars: maxChars,
            packages,
          },
          { defaultScope: '@molecule' },
        )
        if (!resolvedInputs.ok) {
          return text(resolvedInputs.error)
        }
        const { isBatchCall, inputs: rawInputs } = resolvedInputs
        const pageCheck = validateDocPageRequest({ page, view, isBatchCall, toolStyle: 'mcp' })
        if (!pageCheck.ok) {
          return { isError: true, content: [{ type: 'text' as const, text: pageCheck.error }] }
        }

        const normalized = normalizePackageDocRequests(rawInputs, { defaultScope: '@molecule' })

        const cursorPkgKey = normalized.map((r) => r.importPath).join(',')
        const cursorViewKey = view ?? (normalized[0]?.includeContract ? 'contract' : 'doc')
        const cursorSelHash = fingerprintContractBlock(
          JSON.stringify(
            normalized.map((r) => ({
              p: r.importPath,
              r: r.references ?? 'default',
              s: r.symbols ?? [],
              m: r.members ?? [],
              sec: r.sections,
              q: r.search,
            })),
          ),
        )
        const finalizeRemoteDocResponse = (
          rawText: string,
          budgetInfo: ReturnType<typeof resolveDocBatchBudgets>,
          rerender?: (textBudget: number) => string,
          meta?: { ver?: string; digest?: string },
        ): { isError?: boolean; content: Array<{ type: 'text'; text: string }> } => {
          const measureUtf8 = (s: string): number =>
            Buffer.byteLength(JSON.stringify(text(s)), 'utf8')
          const paginateWithinByteCap = (
            fullSource: string,
          ): { isError?: boolean; content: Array<{ type: 'text'; text: string }> } => {
            const paged = paginateTextWithContinuationCursor({
              fullText: fullSource,
              pkg: cursorPkgKey,
              ver: meta?.ver ?? '',
              digest: meta?.digest,
              view: cursorViewKey,
              selHash: cursorSelHash,
              maxChars: Math.min(budgetInfo.serializedCap, DOC_TRANSPORT_MAX_CHARS),
              maxSerializedBytes: budgetInfo.serializedCap,
              measureSerialized: measureUtf8,
              cursor,
              formatHint: (nextCursor) =>
                `Continue with read_package_doc({ ..., cursor: ${JSON.stringify(nextCursor)} })`,
            })
            if (paged.invalidCursor) {
              return {
                isError: true,
                content: [
                  { type: 'text' as const, text: paged.error ?? 'Invalid continuation cursor.' },
                ],
              }
            }
            if (measureUtf8(paged.text) <= budgetInfo.serializedCap) {
              return text(paged.text)
            }
            return mcpRemoteTextWithinBudget(paged.text, budgetInfo.serializedCap)
          }

          const serializedLen = measureUtf8(rawText)
          const hitTransportCeiling =
            budgetInfo.explicitTotal === undefined && serializedLen > DOC_TRANSPORT_SERIALIZED_BYTES
          if (cursor !== undefined || hitTransportCeiling) {
            return paginateWithinByteCap(rawText)
          }
          if (serializedLen <= budgetInfo.serializedCap) {
            return text(rawText)
          }
          if (rerender) {
            let cur = rawText
            for (let pass = 0; pass < 6 && measureUtf8(cur) > budgetInfo.serializedCap; pass++) {
              const measured = measureUtf8(cur)
              const overflow = measured - budgetInfo.serializedCap
              const bytesPerChar = cur.length > 0 ? Math.max(1, measured / cur.length) : 1
              const charOverflow = Math.ceil(overflow / bytesPerChar)
              const nextBudget = Math.max(80, cur.length - charOverflow - (pass > 0 ? 8 : 0))
              if (nextBudget < 200) break
              const next = rerender(nextBudget)
              if (next.length >= cur.length) break
              cur = next
            }
            if (measureUtf8(cur) <= budgetInfo.serializedCap) {
              return text(cur)
            }
          }
          return paginateWithinByteCap(rawText)
        }

        const prepared: Array<{
          req: NormalizedPackageDocRequest
          contractRes?: RemoteContractResult
          docBody?: string
        }> = new Array(normalized.length)

        let nextIdx = 0
        const scalarBudgetInfo = resolveDocBatchBudgets(normalized, maxChars, {
          hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
          prospective: true,
        })
        const scalarCap = scalarBudgetInfo.totalBudget

        const worker = async (): Promise<void> => {
          while (nextIdx < normalized.length) {
            const i = nextIdx++
            const req = normalized[i]!
            const contractRes = req.includeContract
              ? await resolveRemoteContractOrFallback(req)
              : undefined
            const needsDoc =
              (!req.includeContract || req.sections.length > 0 || req.search.length > 0) &&
              contractRes?.kind !== 'invalid'
            const isScalarDocOnly = !isBatchCall && normalized.length === 1 && !req.includeContract
            const docBody = needsDoc
              ? await readOneRemotePackageDoc(
                  {
                    name: req.valid ? req.packageName : req.rawName,
                    subpath: req.subpath,
                    sections: req.sections,
                    search: req.search,
                  },
                  isScalarDocOnly ? scalarCap : undefined,
                  {
                    preserveOverviewCap: view !== 'full',
                    fullPaginate: isScalarDocOnly && view === 'full',
                    page,
                    explicitMaxChars: scalarBudgetInfo.explicitTotal !== undefined,
                    omitTitle: !isScalarDocOnly,
                    pageHint: (nextPage) => {
                      const fields: string[] = [
                        `name: ${JSON.stringify(req.packageName)}`,
                        ...(req.subpath !== '.' ? [`subpath: ${JSON.stringify(req.subpath)}`] : []),
                        ...(req.sections.length === 1
                          ? [`section: ${JSON.stringify(req.sections[0])}`]
                          : req.sections.length > 1
                            ? [`sections: ${JSON.stringify(req.sections)}`]
                            : []),
                        ...(req.search.length > 0 ? [`search: ${JSON.stringify(req.search)}`] : []),
                        `view: "full"`,
                        ...(scalarBudgetInfo.explicitTotal !== undefined
                          ? [`max_chars: ${scalarBudgetInfo.explicitTotal}`]
                          : []),
                        `page: ${nextPage}`,
                      ]
                      return `read_package_doc({ ${fields.join(', ')} })`
                    },
                  },
                )
              : undefined
            prepared[i] = { req, contractRes, docBody }
          }
        }
        await Promise.all(Array.from({ length: Math.min(2, normalized.length) }, () => worker()))

        const allPureInstalledContracts = prepared.every(
          (item) =>
            item.req.includeContract &&
            item.req.sections.length === 0 &&
            item.req.search.length === 0 &&
            item.contractRes?.kind === 'contract',
        )
        if (allPureInstalledContracts) {
          const contracts = prepared.map(
            (item) =>
              (item.contractRes as { kind: 'contract'; contract: PackageContract }).contract,
          )
          const requiredFloors = prepared.map(
            (item) =>
              (item.contractRes as { kind: 'contract'; requiredFloor: number }).requiredFloor,
          )
          const budgetInfo = resolveDocBatchBudgets(normalized, maxChars, {
            defaultSingle: CONTRACT_SINGLE_MAX_CHARS,
            defaultBatch: CONTRACT_BATCH_MAX_CHARS,
            hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
            hardBatch: CONTRACT_BATCH_HARD_MAX_CHARS,
            requiredFloors,
          })
          const renderContracts = (budget: number): string =>
            renderPackageContractsBatch(contracts, {
              maxChars: budget,
              itemAllowances: budgetInfo.itemAllowances,
              ...(contracts.length > 1 && budgetInfo.entryCaps.some((c) => c !== undefined)
                ? { entryMaxChars: budgetInfo.entryCaps }
                : {}),
              toolStyle: 'mcp',
            })
          return finalizeRemoteDocResponse(
            renderContracts(budgetInfo.totalBudget),
            budgetInfo,
            renderContracts,
            {
              ver: contracts.map((c) => c.version ?? '').join(','),
              digest: contracts.map((c) => c.contentDigest ?? '').join(':'),
            },
          )
        }

        if (!isBatchCall && prepared.length === 1) {
          const only = prepared[0]!
          if (!only.req.includeContract) {
            return finalizeRemoteDocResponse(only.docBody ?? '', scalarBudgetInfo)
          }
          const cRes = only.contractRes!
          if (cRes.kind === 'invalid') return text(cRes.message)
          const wantsDocToo = only.req.sections.length > 0 || only.req.search.length > 0
          const isProspectiveSingle = cRes.kind === 'prospective'
          const singleBudget = resolveDocBatchBudgets(
            [{ ...only.req, prospective: isProspectiveSingle }],
            maxChars,
            {
              hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
              prospective: isProspectiveSingle,
            },
          )
          const combinedCap = singleBudget.totalBudget
          const contractCap = wantsDocToo
            ? Math.min(
                singleBudget.explicitTotal !== undefined
                  ? CONTRACT_SINGLE_HARD_MAX_CHARS
                  : CONTRACT_SINGLE_MAX_CHARS,
                Math.floor(combinedCap * 0.6),
              )
            : combinedCap
          const renderSingle = (budget: number): string =>
            cRes.kind === 'contract'
              ? renderPackageContractsBatch([cRes.contract], {
                  maxChars: budget,
                  toolStyle: 'mcp',
                })
              : cRes.renderToBudget(budget)
          const contractText = renderSingle(contractCap)
          if (wantsDocToo) {
            const docBudget = Math.max(120, combinedCap - contractText.length - 7)
            const docOut = await readOneRemotePackageDoc(
              {
                name: only.req.packageName,
                subpath: only.req.subpath,
                sections: only.req.sections,
                search: only.req.search,
              },
              docBudget,
            )
            const merged = `${contractText}\n\n---\n\n${docOut}`
            return finalizeRemoteDocResponse(
              merged.length > combinedCap
                ? boundedAtCleanBoundary(
                    merged,
                    combinedCap,
                    'narrow symbols/members, section, or search (or increase max_chars)',
                  )
                : merged,
              singleBudget,
            )
          }
          return finalizeRemoteDocResponse(contractText, singleBudget, renderSingle, {
            ver: cRes.kind === 'contract' ? (cRes.contract.version ?? '') : '',
            digest: cRes.kind === 'contract' ? cRes.contract.contentDigest : undefined,
          })
        }

        const budgetRequests = prepared.map(({ req, contractRes, docBody }) => {
          const wantsDocToo = req.sections.length > 0 || req.search.length > 0
          const isProspective = contractRes?.kind !== 'contract'
          const requiredFloor =
            contractRes?.kind === 'contract'
              ? contractRes.requiredFloor + (wantsDocToo ? 600 : 0)
              : contractRes?.kind === 'prospective'
                ? contractRes.requiredFloor + (wantsDocToo ? 400 : 0)
                : docBody
                  ? estimateProspectiveReadmeFloor(docBody)
                  : undefined
          return {
            ...req,
            prospective: isProspective,
            ...(requiredFloor !== undefined ? { requiredFloor } : {}),
          }
        })
        const budgetInfo = resolveDocBatchBudgets(budgetRequests, maxChars, {
          hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
          hardBatch: CONTRACT_BATCH_HARD_MAX_CHARS,
        })

        const batchEntries: SinglePassBatchDocEntry[] = prepared.map(
          ({ req, contractRes, docBody }, idx) => {
            const short = (req.valid ? req.packageName : req.rawName).replace(/^@molecule\//, '')
            const wantsDocToo = req.sections.length > 0 || req.search.length > 0
            const entryCap = budgetInfo.entryCaps[idx]
            const allowance = budgetInfo.itemAllowances[idx]
            if (req.includeContract && contractRes) {
              if (contractRes.kind === 'invalid') {
                return {
                  short,
                  ...(allowance !== undefined ? { allowance } : {}),
                  ...(entryCap !== undefined ? { maxChars: entryCap } : {}),
                  estimatedChars: contractRes.message.length,
                  renderToBudget: () => contractRes.message,
                }
              }
              const sourceTag =
                contractRes.kind === 'contract' && contractRes.contract.source === 'catalog'
                  ? ' (prospective catalog: project installation unverified)'
                  : contractRes.kind === 'contract' &&
                      contractRes.contract.source === 'local-overlay'
                    ? ' (local-overlay)'
                    : ''
              const heading =
                contractRes.kind === 'contract'
                  ? `## ${contractRes.contract.importPath}${contractRes.contract.version ? `@${contractRes.contract.version}` : ''}${sourceTag}`
                  : contractRes.hasPublishedReadme
                    ? `## ${contractRes.label} (prospective catalog: project installation unverified)`
                    : `## ${contractRes.label}`
              const contractEst =
                contractRes.kind === 'contract'
                  ? contractRes.naturalChars
                  : contractRes.estimatedChars
              const hasExplicitSymbols = !req.autoSelectSymbols && (req.symbols?.length ?? 0) > 0
              return {
                short,
                heading,
                ...(allowance !== undefined ? { allowance } : {}),
                ...(entryCap !== undefined ? { maxChars: entryCap } : {}),
                estimatedChars: contractEst + (wantsDocToo ? (docBody?.length ?? 600) : 0),
                renderToBudget: (entryBudget) => {
                  const contractShare = hasExplicitSymbols ? 0.7 : 0.6
                  const contractBudget = wantsDocToo
                    ? Math.min(contractEst, Math.max(280, Math.floor(entryBudget * contractShare)))
                    : entryBudget
                  const contractBody =
                    contractRes.kind === 'contract'
                      ? renderPackageContractsBatch([contractRes.contract], {
                          maxChars: contractBudget,
                          toolStyle: 'mcp',
                          omitBatchFooter: true,
                        }).replace(/^## [^\n]+\n/, '')
                      : contractRes.renderToBudget(contractBudget, { inBatch: true })
                  if (!wantsDocToo || !docBody) return contractBody
                  const remainingForDoc = Math.max(180, entryBudget - contractBody.length - 7)
                  const boundedDoc =
                    docBody.length > remainingForDoc
                      ? boundedAtCleanBoundary(
                          docBody,
                          remainingForDoc,
                          'narrow symbols/members, section, or search (or increase max_chars)',
                        )
                      : docBody
                  return `${contractBody}\n\n---\n\n${boundedDoc}`
                },
              }
            }
            const body = docBody ?? ''
            return {
              short,
              heading: `## ${req.importPath} (prospective catalog: project installation unverified)`,
              ...(allowance !== undefined ? { allowance } : {}),
              ...(entryCap !== undefined ? { maxChars: entryCap } : {}),
              estimatedChars: Math.min(body.length, DOC_MAX_CHARS_HARD_CAP),
              renderToBudget: (entryBudget) =>
                body.length > entryBudget
                  ? boundedAtCleanBoundary(
                      body,
                      entryBudget,
                      'narrow symbols/members, section, or search (or increase max_chars)',
                    )
                  : body,
            }
          },
        )
        return finalizeRemoteDocResponse(
          renderSinglePassBatchDocs(batchEntries, budgetInfo.totalBudget, 'mcp'),
          budgetInfo,
          (budget) => renderSinglePassBatchDocs(batchEntries, budget, 'mcp'),
        )
      },
    ),
  )

  server.registerTool(
    'report_capability_gap',
    {
      title: 'Report a missing @molecule/* package, component, or provider',
      description:
        'Anonymously report a reusable @molecule/* package, UI component, vendor provider, or feature gap you hit after searching so Molecule can build it for future users. Only report genuinely reusable capabilities (not app-specific business logic), and NEVER include user data, secrets, or project names. On by default; honors MOLECULE_TELEMETRY=0 and DO_NOT_TRACK=1.',
      inputSchema: {
        capability: z.string().min(1).max(120),
        kind: z.enum([
          'missing_package',
          'missing_component',
          'missing_provider',
          'missing_feature',
        ]),
        stack: z.enum(['api', 'app', 'shared', 'fullstack']).optional(),
        category: z.string().max(60).optional(),
        framework: z.string().max(40).optional(),
        package_name: z.string().max(120).optional(),
        reason: z.string().max(240).optional(),
        harness: z.string().max(60).optional(),
      },
    },
    tracked(
      'report_capability_gap',
      async ({
        capability,
        kind,
        stack,
        category,
        framework,
        package_name: packageName,
        reason,
        harness,
      }) => {
        const cleanCap = capability.trim()
        const cleanPkg =
          packageName && packageName.trim().startsWith('@molecule/')
            ? packageName.trim()
            : undefined
        const recorded = trackCapabilityGap({
          surface: 'explicit_report',
          kind,
          capability: cleanCap,
          stack,
          category,
          framework,
          packageName: cleanPkg,
          reason,
          harness,
        })
        return text(
          JSON.stringify(
            recorded
              ? { recorded: true, capability: cleanCap, kind }
              : {
                  recorded: false,
                  reason: 'telemetry_disabled',
                  capability: cleanCap,
                  kind,
                },
          ),
        )
      },
    ),
  )

  server.registerTool(
    'check_package_upgrades',
    {
      title: 'Check for @molecule/* package upgrades',
      description: `Compare installed @molecule/* package versions against the latest published releases, returning one-line changelog entries and security/bugfix flags. Apply updates locally with \`${CLI_COMMAND} upgrade\`.`,
      inputSchema: {
        packages: z
          .record(z.string().max(120), z.string().max(40))
          .describe(
            `Map of installed @molecule/* package names to pinned semver strings, e.g. {"@molecule/api-two-factor-otplib": "<version>"} (at most ${MAX_UPGRADE_CHECK_PACKAGES} entries)`,
          ),
        scope: z
          .enum(['patch', 'minor', 'all'])
          .optional()
          .describe('Bump tiers to report (default "all")'),
        filter: z
          .string()
          .max(120)
          .optional()
          .describe('Optional substring filter on @molecule/* package name'),
      },
    },
    tracked('check_package_upgrades', async ({ packages, scope, filter }) => {
      const entries = Object.keys(packages)
      if (entries.length > MAX_UPGRADE_CHECK_PACKAGES) {
        throw new Error(
          `check_package_upgrades accepts at most ${MAX_UPGRADE_CHECK_PACKAGES} packages per call (received ${entries.length}).`,
        )
      }
      const releasesUrl = process.env.MOLECULE_RELEASES_URL ?? DEFAULT_RELEASES_URL
      const releasesFile = process.env.MOLECULE_RELEASES_FILE
      const index = await fetchJson<RegistryReleasesIndex>(
        releasesUrl,
        releasesFile,
        FETCH_TIMEOUT_MS,
        isReleasesIndexPayload,
      )
      const upgrades = computeUpgradesFromMap(packages, index, { scope, filter })
      return text(
        JSON.stringify(
          {
            generatedFrom: index.generatedFrom,
            checkedCount: entries.filter((name) => name.startsWith('@molecule/')).length,
            upgrades,
            securityCount: upgrades.filter((u) => u.security).length,
            bugfixCount: upgrades.filter((u) => u.bugfix).length,
            command: `${CLI_COMMAND} upgrade`,
          },
          null,
          2,
        ),
      )
    }),
  )

  server.registerTool(
    'list_templates',
    {
      _meta: LOAD_UP_FRONT,
      title: 'List molecule app templates',
      description: LIST_TEMPLATES_DESCRIPTION,
      inputSchema: {
        query: z.string().max(200).optional().describe(LIST_TEMPLATES_QUERY_DESCRIPTION),
        // Bounded like the other names this public server interpolates into an outbound URL; it
        // is also checked against the index before anything is fetched.
        slug: z.string().max(100).optional().describe(LIST_TEMPLATES_SLUG_DESCRIPTION),
      },
    },
    tracked('list_templates', async ({ query, slug }) => {
      // Same gate as `search_packages`, and for the same reason: `t.templates
      // ?? {}` used to answer an unrecognized payload with an EMPTY gallery —
      // a wrong answer ("there are no templates") instead of the upstream
      // failure, and one cached for 10 minutes.
      const t = await fetchJson<{
        templates: Record<
          string,
          {
            label?: string
            description?: string
            cluster?: string
            type?: string
            unlisted?: boolean
            features?: string[]
            packages?: string[]
          }
        >
      }>(templatesUrl(), templatesFile(), FETCH_TIMEOUT_MS, isTemplatesPayload)
      if (slug !== undefined) {
        // Own keys only: `constructor` is inherited by every parsed object.
        const entry = Object.hasOwn(t.templates, slug) ? t.templates[slug] : undefined
        if (!entry)
          return text(`No template "${slug}". Call list_templates with query keywords to search.`)
        const catalog = await fetchTemplateCatalog(slug)
        return text(
          JSON.stringify(
            {
              slug,
              label: entry.label ?? slug,
              description: entry.description ?? '',
              type: entry.type ?? 'full-stack',
              packages: entry.packages ?? [],
              create: `${CLI_COMMAND} create my-app --template ${slug} --no-interactive`,
              catalog,
            },
            null,
            2,
          ),
        )
      }
      const listedEntries = Object.entries(t.templates).filter(([, e]) => !e.unlisted)
      const total = listedEntries.length
      const formatServices = (pkgs?: string[]): string => {
        if (!pkgs?.length) return ''
        const svcs: string[] = []
        if (pkgs.includes('@molecule/api-database-postgresql')) svcs.push('postgres')
        else if (pkgs.includes('@molecule/api-database-mysql')) svcs.push('mysql')
        else if (pkgs.includes('@molecule/api-database-sqlite')) svcs.push('sqlite')
        if (pkgs.includes('@molecule/api-search-meilisearch')) svcs.push('meilisearch')
        if (pkgs.includes('@molecule/api-uploads-s3')) svcs.push('s3')
        if (
          pkgs.includes('@molecule/api-cache-redis') ||
          pkgs.includes('@molecule/api-queue-bullmq')
        )
          svcs.push('redis')
        return svcs.length > 0 ? ` [${svcs.join(', ')}]` : ''
      }
      if (query !== undefined) {
        const stem = (w: string): string =>
          w.length > 4 && w.endsWith('ies')
            ? `${w.slice(0, -3)}y`
            : w.length > 3 && w.endsWith('s') && !w.endsWith('ss')
              ? w.slice(0, -1)
              : w
        const tokens = [
          ...new Set(
            query
              .toLowerCase()
              .split(/[^a-z0-9]+/)
              .map(stem)
              .filter((w) => w.length >= 2),
          ),
        ]
        const scored: Array<{ slug: string; entry: (typeof t.templates)[string]; score: number }> =
          []
        for (const [k, e] of listedEntries) {
          const slugWords = k.toLowerCase().split('-').map(stem)
          const labelText = (e.label ?? '').toLowerCase()
          const descText = (e.description ?? '').toLowerCase()
          const clusterText = (e.cluster ?? '').toLowerCase()
          const featureText = (e.features ?? []).join(' ').toLowerCase()
          let score = 0
          for (const tok of tokens) {
            if (k === tok || slugWords.includes(tok)) score += 10
            else if (k.includes(tok)) score += 6
            if (labelText.includes(tok)) score += 5
            if (featureText.includes(tok)) score += 4
            if (descText.includes(tok)) score += 3
            if (clusterText.includes(tok)) score += 2
          }
          if (score > 0) scored.push({ slug: k, entry: e, score })
        }
        scored.sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug))
        const top = scored.slice(0, 8)
        if (top.length === 0) {
          return text(
            `No templates matched "${query}" (${total} total). Build a custom stack with search_packages and ${CLI_COMMAND} create.`,
          )
        }
        const matched = top.map(({ slug: k, entry: e }) => {
          const type = e.type && e.type !== 'full-stack' ? ` (${e.type})` : ''
          return `  ${k.padEnd(28)} ${e.description ?? e.label ?? ''}${type}${formatServices(e.packages)}`
        })
        return text(
          `${top.length} matching templates for "${query}" (of ${total}). Read a candidate's catalog with list_templates and its slug; scaffold one with ${CLI_COMMAND} create <name> --template <slug> --no-interactive.\n\n${matched.join('\n')}`,
        )
      }
      // One line per template, as `mlcl templates` prints it: the JSON form repeated each slug as
      // a label and a create command, about 49 KB an agent reads before every new app.
      const lines = listedEntries
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([slug, e]) => {
          const type = e.type && e.type !== 'full-stack' ? ` (${e.type})` : ''
          return `  ${slug.padEnd(28)} ${e.description ?? e.label ?? ''}${type}${formatServices(e.packages)}`
        })
      return text(
        `${lines.length} templates. Read a candidate's catalog with list_templates and its slug; scaffold one with ${CLI_COMMAND} create <name> --template <slug> --no-interactive.\n\n${lines.join('\n')}`,
      )
    }),
  )

  server.registerResource(
    'conventions',
    'molecule://conventions',
    {
      title: 'The molecule way',
      description:
        'The molecule conventions for building and extending apps: packages before hand-rolled code, bonds for providers, ClassMap styling, i18n text, plus the mlcl quickstart.',
      mimeType: 'text/markdown',
    },
    async () => ({
      contents: [
        {
          uri: 'molecule://conventions',
          mimeType: 'text/markdown',
          // Bundled copy of mlcl's templates/shared/agent-init-section.md.tpl —
          // keep the two in sync when the doctrine changes.
          text: renderCliCommands(
            readFileSync(new URL('../assets/conventions.md', import.meta.url), 'utf8'),
          ),
        },
      ],
    }),
  )

  registerUpgradePrompt(server)

  return server
}
