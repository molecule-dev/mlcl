import { randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { type ClientRequest, get } from 'node:http'
import { get as httpsGet } from 'node:https'
import { createConnection, createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'

import {
  diagnosePlaywrightLaunchFailure,
  extractMissingPlaywrightSharedLibs,
  formatBoundedInstallDepsCommand,
  type PlaywrightLaunchDiagnostic,
} from './browser-readiness.js'
import { type CheckCommand, spawnCheckCommand, stopCheckCommand } from './check-process.js'
import {
  deriveAggregateStatuses,
  extractListeningOriginFromOutput,
  parseRuntimeDescriptor,
  type RuntimeProjectKind,
  type RuntimeSnapshot,
  type ServiceRole,
  type ServiceSnapshot,
  sortServicesTopologically,
} from './runtime-plan.js'

export {
  diagnosePlaywrightLaunchFailure,
  extractMissingPlaywrightSharedLibs,
  formatBoundedInstallDepsCommand,
  type PlaywrightLaunchDiagnostic,
}

/** How long the start script has to produce a ready HTTP response. */
export const SERVE_READY_TIMEOUT_MS = 15_000
const SERVE_POLL_MS = 75
const EPHEMERAL_POLL_MS = 25

/** One supervised service managed by {@link runServeCheck}. */
export interface ServeServiceSpec {
  role: ServiceRole
  dir: string
  command: string
  port: number | 'ephemeral'
  readyPath: string
  dependsOn: ServiceRole[]
  host?: string
  mountPath?: string
  portEnv?: string[]
  upstreamEnv?: Partial<Record<ServiceRole, string>>
  proxyReadyPath?: string
  env?: Record<string, string>
  /** Exact caller-supplied ready URL when this service is the matched target. */
  targetReadyUrl?: URL
}

/** Input contract for {@link runServeCheck}. */
export interface RunServeCheckStep {
  dir: string
  command: string
  ready: URL
  run: string
  requireOk?: boolean
  extraEnv?: Record<string, string>
  readyTimeoutMs?: number
  services?: ServeServiceSpec[]
  targetRole?: ServiceRole
  projectKind?: RuntimeProjectKind
  projectId?: string
}

/** Outcome of {@link runServeCheck}, including the runtime snapshot at completion or failure. */
export interface RunServeCheckResult {
  error?: Error
  diagnostic: string
  log: string
  snapshot: RuntimeSnapshot
}

/** Check TCP port availability even if the listener does not speak HTTP. */
function checkPort(host: string, port: number, role: ServiceRole): Promise<void> {
  return new Promise((resolveCheck, rejectCheck) => {
    const probe = createServer((socket) => socket.destroy())
    probe.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        rejectCheck(
          new Error(
            `Port ${port} required by service "${role}" is already in use by another process.`,
          ),
        )
      } else if (host === '::1' && ['EAFNOSUPPORT', 'EADDRNOTAVAIL'].includes(error.code ?? '')) {
        resolveCheck() // localhost still works via IPv4 on systems without IPv6 loopback.
      } else {
        rejectCheck(new Error(`Could not check port ${port} on ${host}: ${error.message}`))
      }
    })
    probe.listen({ host, port, exclusive: true }, () => {
      probe.close((error) => (error ? rejectCheck(error) : resolveCheck()))
    })
  })
}

/** Wait until a fixed-port upstream service accepts a TCP connection on loopback. */
function waitForTcpListening(
  hosts: readonly string[],
  port: number,
  role: ServiceRole,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<void> {
  return new Promise((resolveWait, rejectWait) => {
    if (signal.aborted) {
      rejectWait(signal.reason)
      return
    }
    const sockets = new Set<ReturnType<typeof createConnection>>()
    let done = false
    const finish = (error?: unknown): void => {
      if (done) return
      done = true
      clearInterval(poller)
      clearTimeout(deadline)
      signal.removeEventListener('abort', onAbort)
      for (const socket of sockets) socket.destroy()
      sockets.clear()
      if (error === undefined) resolveWait()
      else rejectWait(error)
    }
    const onAbort = (): void => finish(signal.reason)
    const poll = (): void => {
      for (const host of hosts) {
        const socket = createConnection({ host, port })
        sockets.add(socket)
        socket.once('connect', () => {
          socket.destroy()
          finish()
        })
        socket.once('error', () => {
          socket.destroy()
        })
        socket.once('close', () => sockets.delete(socket))
      }
    }
    const poller = setInterval(poll, EPHEMERAL_POLL_MS)
    const deadline = setTimeout(
      () =>
        finish(
          new Error(`Service "${role}" did not open TCP port ${port} within ${timeoutMs / 1000}s.`),
        ),
      timeoutMs,
    )
    signal.addEventListener('abort', onAbort, { once: true })
    poll()
  })
}

interface BoundEphemeralInfo {
  port: number
  origin: string
  pid?: number
  readyPath?: string
}

/**
 * Wait for a service launched with `PORT=0` to publish its OS-assigned port via
 * `MLCL_RUNTIME_DESCRIPTOR` (atomic JSON) or fallback stdout/stderr listening banner.
 */
function waitForEphemeralBind(
  svc: ServeServiceSpec,
  child: CheckCommand,
  descriptorPath: string,
  getObservedOrigin: () => string | null,
  excludeOrigins: ReadonlySet<string>,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<BoundEphemeralInfo> {
  return new Promise((resolveBind, rejectBind) => {
    if (signal.aborted) {
      rejectBind(signal.reason)
      return
    }
    let done = false
    const finish = (result?: BoundEphemeralInfo, error?: unknown): void => {
      if (done) return
      done = true
      clearInterval(poller)
      clearTimeout(deadline)
      signal.removeEventListener('abort', onAbort)
      if (error !== undefined) rejectBind(error)
      else resolveBind(result!)
    }
    const onAbort = (): void => finish(undefined, signal.reason)
    const inspect = (): void => {
      if (existsSync(descriptorPath)) {
        try {
          const desc = parseRuntimeDescriptor(readFileSync(descriptorPath, 'utf8'))
          if (desc) {
            finish({
              port: desc.port,
              origin: desc.origin,
              pid: desc.pid,
              readyPath: desc.readyPath,
            })
            return
          }
        } catch (_error) {
          // Descriptor may still be in flight; retry on next poll.
        }
      }
      const fromLine = getObservedOrigin()
      const fromOutput = fromLine ?? extractListeningOriginFromOutput(outputOf(child))
      if (fromOutput) {
        try {
          const parsed = new URL(fromOutput)
          const port = Number(parsed.port)
          if (
            Number.isInteger(port) &&
            port > 0 &&
            port <= 65535 &&
            !excludeOrigins.has(parsed.origin)
          ) {
            finish({ port, origin: parsed.origin })
          }
        } catch (_error) {
          // Ignore malformed output match and keep waiting.
        }
      }
    }
    const poller = setInterval(inspect, EPHEMERAL_POLL_MS)
    const deadline = setTimeout(
      () =>
        finish(
          undefined,
          new Error(
            `Service "${svc.role}" did not publish an ephemeral bound port within ${timeoutMs / 1000}s.`,
          ),
        ),
      timeoutMs,
    )
    signal.addEventListener('abort', onAbort, { once: true })
    inspect()
  })
}

interface ReadinessProbe {
  role: ServiceRole
  label: string
  url: URL
  hosts: readonly string[]
  isProxy?: boolean
  lastStatus?: number
}

function sendProbeRequest(url: URL, hostname: string): ClientRequest {
  if (url.protocol === 'https:') {
    return httpsGet(url, {
      hostname,
      headers: { host: url.host },
      agent: false,
      rejectUnauthorized: false,
    })
  }
  return get(url, {
    hostname,
    headers: { host: url.host },
    agent: false,
  })
}

/**
 * Single readiness barrier: waits until every required service endpoint (and any frontend
 * proxy health path) returns HTTP 2xx live simultaneously under one shared deadline and
 * AbortSignal.
 *
 * HTTP 503 (or any non-2xx when `requireOk` is true, the default) keeps waiting until 2xx
 * or the deadline expires. Multi-service barriers re-verify previously passed dependencies
 * and require a simultaneous live confirmation across every probe before succeeding.
 */
function waitForReadinessBarrier(
  probes: readonly ReadinessProbe[],
  signal: AbortSignal,
  requireOk: boolean,
  readyTimeoutMs: number,
  multiService: boolean,
): Promise<void> {
  return new Promise((resolveBarrier, rejectBarrier) => {
    signal.throwIfAborted()
    if (probes.length === 0) {
      resolveBarrier()
      return
    }
    const requests = new Set<ClientRequest>()
    const passed = new Set<number>()
    const recheckInFlight = new Set<number>()
    let confirming = false
    let finished = false
    const finish = (error?: unknown): void => {
      if (finished) return
      finished = true
      clearInterval(poller)
      clearTimeout(deadline)
      signal.removeEventListener('abort', abort)
      for (const request of requests) request.destroy()
      requests.clear()
      if (error === undefined) resolveBarrier()
      else rejectBarrier(error)
    }
    const abort = (): void => finish(signal.reason)

    const probeLiveOnce = (probe: ReadinessProbe): Promise<boolean> =>
      new Promise((resolveProbe) => {
        if (finished) {
          resolveProbe(false)
          return
        }
        let settled = false
        let remaining = probe.hosts.length
        let sawHttpStatus = false
        const active: ClientRequest[] = []
        const done = (ok: boolean): void => {
          if (settled) return
          settled = true
          for (const req of active) {
            requests.delete(req)
            req.destroy()
          }
          if (!ok && !sawHttpStatus) probe.lastStatus = undefined
          resolveProbe(ok)
        }
        const oneFailed = (): void => {
          remaining -= 1
          if (remaining <= 0) done(false)
        }
        for (const hostname of probe.hosts) {
          let request: ClientRequest
          try {
            request = sendProbeRequest(probe.url, hostname)
          } catch (_error) {
            oneFailed()
            continue
          }
          active.push(request)
          requests.add(request)
          request.once('response', (response) => {
            const status = response.statusCode ?? 0
            sawHttpStatus = true
            probe.lastStatus = status
            response.destroy()
            if (!requireOk || (status >= 200 && status < 300)) done(true)
            else oneFailed()
          })
          request.once('information', () => {
            if (!requireOk) done(true)
            else oneFailed()
          })
          request.once('upgrade', (_response, socket) => {
            socket.destroy()
            if (!requireOk) done(true)
            else oneFailed()
          })
          request.once('close', () => requests.delete(request))
          request.once('error', () => {
            oneFailed()
          })
        }
      })

    const confirmBarrierLive = (): void => {
      if (finished || confirming) return
      if (probes.length <= 1) {
        finish()
        return
      }
      confirming = true
      void Promise.all(probes.map((probe) => probeLiveOnce(probe))).then(
        (results) => {
          if (finished) return
          confirming = false
          let allHealthy = true
          for (let i = 0; i < results.length; i += 1) {
            if (!results[i]) {
              passed.delete(i)
              allHealthy = false
            }
          }
          if (allHealthy) finish()
        },
        (error) => {
          confirming = false
          finish(error)
        },
      )
    }

    const poll = (): void => {
      if (confirming || finished) return
      try {
        for (let i = 0; i < probes.length; i++) {
          const probe = probes[i]!
          if (passed.has(i)) {
            if (probes.length > 1 && !recheckInFlight.has(i)) {
              recheckInFlight.add(i)
              void probeLiveOnce(probe).then((ok) => {
                recheckInFlight.delete(i)
                if (!finished && !ok) passed.delete(i)
              })
            }
            continue
          }
          for (const hostname of probe.hosts) {
            // Pin localhost to loopback, preserve the Host header and check status on headers.
            const request = sendProbeRequest(probe.url, hostname)
            requests.add(request)
            request.once('response', (response) => {
              const status = response.statusCode ?? 0
              probe.lastStatus = status
              response.destroy()
              if (!requireOk || (status >= 200 && status < 300)) {
                passed.add(i)
                if (passed.size === probes.length) confirmBarrierLive()
              }
            })
            request.once('information', () => {
              if (!requireOk) {
                passed.add(i)
                if (passed.size === probes.length) confirmBarrierLive()
              }
            })
            request.once('upgrade', (_response, socket) => {
              socket.destroy()
              if (!requireOk) {
                passed.add(i)
                if (passed.size === probes.length) confirmBarrierLive()
              }
            })
            request.once('close', () => requests.delete(request))
            request.once('error', (_error) => {
              // Refused or broken connections are retried on the next poll.
            })
          }
        }
      } catch (error) {
        finish(error)
      }
    }
    const poller = setInterval(poll, SERVE_POLL_MS)
    const deadline = setTimeout(() => {
      const pending = probes.find((_p, idx) => !passed.has(idx)) ?? probes[0]!
      const subject = multiService
        ? pending.isProxy
          ? `Service "${pending.role}" proxy`
          : `Service "${pending.label}"`
        : 'The service'
      if (pending.lastStatus !== undefined) {
        finish(
          new Error(
            `${subject} did not answer with HTTP 2xx at GET ${pending.url.href} within ${readyTimeoutMs / 1000}s (last status: ${pending.lastStatus}).`,
          ),
        )
      } else {
        finish(
          new Error(
            `${subject} did not answer at ${pending.url.host}${pending.url.pathname} within ${readyTimeoutMs / 1000}s.`,
          ),
        )
      }
    }, readyTimeoutMs)
    signal.addEventListener('abort', abort, { once: true })
    poll()
  })
}

type CommandExit = Awaited<CheckCommand['exited']>

function exitMessage(exit: CommandExit): string {
  if (exit.error) return `could not start (${exit.error.message})`
  if (exit.signal) return `was stopped by ${exit.signal}`
  return `exited with status ${exit.code}`
}

function waitForExit(command: CheckCommand, signal: AbortSignal): Promise<CommandExit> {
  return new Promise((resolveExit, rejectExit) => {
    signal.throwIfAborted()
    const abort = (): void => rejectExit(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    void command.exited.then((exit) => {
      signal.removeEventListener('abort', abort)
      resolveExit(exit)
    })
  })
}

function outputOf(command: CheckCommand | undefined): string {
  if (!command) return ''
  const { stdout, stderr } = command.output()
  return [stdout, stderr].filter(Boolean).join('\n')
}

function buildServiceEnv(
  svc: ServeServiceSpec,
  stepExtraEnv: Record<string, string> | undefined,
  boundOrigins: ReadonlyMap<ServiceRole, string>,
  multiService: boolean,
  descriptorPath?: string,
): Record<string, string> {
  const env: Record<string, string> = {
    ...(stepExtraEnv ?? {}),
    ...(svc.env ?? {}),
  }

  // In multi-service full-stack runs, do not leak an outer API PORT onto the frontend service
  // unless the frontend explicitly declares PORT in its portEnv.
  const portEnvKeys = svc.portEnv ?? (svc.role === 'app' ? ['VITE_PORT', 'APP_PORT'] : ['PORT'])
  if (multiService && svc.role === 'app' && !portEnvKeys.includes('PORT') && !svc.env?.PORT) {
    delete env.PORT
    delete env.API_PORT
  }

  const portStr = svc.port === 'ephemeral' ? '0' : String(svc.port)
  for (const key of portEnvKeys) env[key] = portStr

  if (svc.upstreamEnv) {
    for (const [depRole, envKey] of Object.entries(svc.upstreamEnv)) {
      if (!envKey) continue
      const origin = boundOrigins.get(depRole as ServiceRole)
      if (origin) env[envKey] = origin
    }
  }

  const host = svc.host === 'localhost' ? '127.0.0.1' : (svc.host ?? '127.0.0.1')
  if (svc.role === 'app') {
    env.VITE_HOST = env.VITE_HOST ?? host
    env.VITE_OPEN = 'false'
  } else {
    env.HOST = env.HOST ?? host
  }

  if (svc.mountPath && svc.mountPath !== '/' && !env.BASE_PATH) {
    env.BASE_PATH = svc.mountPath
  }

  if (descriptorPath) {
    env.MLCL_RUNTIME_DESCRIPTOR = descriptorPath
  }

  return env
}

function resolveServiceCommand(svc: ServeServiceSpec, env: Record<string, string>): string {
  const portVal = svc.port === 'ephemeral' ? '0' : String(svc.port)
  return svc.command.replace(/\$\{PORT\}/g, env.PORT ?? portVal)
}

function hostsForService(svc: ServeServiceSpec, fallbackHost: string): string[] {
  const host = svc.host ?? fallbackHost
  return host === 'localhost' ? ['127.0.0.1', '::1'] : ['127.0.0.1']
}

/**
 * Start one or more topologically ordered services, enforce a single HTTP 2xx readiness
 * barrier (including frontend-to-API proxy verification), race child exits across both
 * startup and the entire assertion, and stop all supervised processes cleanly.
 */
export async function runServeCheck(
  step: RunServeCheckStep,
  signal: AbortSignal,
): Promise<RunServeCheckResult> {
  const requireOk = step.requireOk ?? true
  const readyTimeoutMs = step.readyTimeoutMs ?? SERVE_READY_TIMEOUT_MS
  const runId = randomUUID()
  const projectId = step.projectId ?? basename(resolve(step.dir))

  const rawServices: ServeServiceSpec[] =
    step.services && step.services.length > 0
      ? step.services
      : [
          {
            role: step.targetRole ?? 'app',
            dir: step.dir,
            command: step.command,
            port: Number(step.ready.port || 80),
            readyPath: `${step.ready.pathname}${step.ready.search}`,
            dependsOn: [],
            host: step.ready.hostname || '127.0.0.1',
            env: step.extraEnv,
            targetReadyUrl: step.ready,
          },
        ]

  const orderedServices = sortServicesTopologically(rawServices)
  const multiService = orderedServices.length > 1
  const projectKind: RuntimeProjectKind =
    step.projectKind ??
    (multiService
      ? 'full-stack'
      : orderedServices[0]?.role === 'static'
        ? 'static'
        : orderedServices[0]?.role === 'api'
          ? 'api'
          : 'app')

  const serviceSnapshots = new Map<ServiceRole, ServiceSnapshot>()
  for (const svc of orderedServices) {
    serviceSnapshots.set(svc.role, {
      role: svc.role,
      status: 'starting',
      ...(typeof svc.port === 'number' ? { port: svc.port } : {}),
      readyPath: svc.readyPath,
      ...(svc.mountPath ? { mountPath: svc.mountPath } : {}),
    })
  }

  const overflow = new AbortController()
  const childCrash = new AbortController()
  const running = AbortSignal.any([signal, overflow.signal, childCrash.signal])
  const onOverflow = (error: Error): void => overflow.abort(error)

  const spawned: Array<{ role: ServiceRole; command: CheckCommand }> = []
  const boundOrigins = new Map<ServiceRole, string>()
  const boundPorts = new Map<ServiceRole, number>()
  let descriptorDir: string | undefined
  let assertion: CheckCommand | undefined
  let assertionStarted = false
  let stopping = false
  let crashedRole: ServiceRole | undefined
  let runtimeFailed = false
  let error: Error | undefined

  try {
    signal.throwIfAborted()

    // 1. Pre-spawn fixed-port ownership check across every fixed-port service.
    //    Never silently relocate a service or terminate a foreign listener.
    for (const svc of orderedServices) {
      if (typeof svc.port === 'number') {
        const probeHosts = hostsForService(svc, step.ready.hostname)
        for (const host of probeHosts) {
          try {
            await checkPort(host, svc.port, svc.role)
          } catch (portErr) {
            const snap = serviceSnapshots.get(svc.role)
            if (snap) {
              snap.status = 'misconfigured'
              snap.error = portErr instanceof Error ? portErr.message : String(portErr)
            }
            runtimeFailed = true
            throw portErr
          }
        }
      }
    }
    signal.throwIfAborted()

    if (orderedServices.some((svc) => svc.port === 'ephemeral')) {
      descriptorDir = mkdtempSync(join(tmpdir(), 'mlcl-serve-rt-'))
    }

    // 2. Start services in topological dependsOn order (dependencies first).
    const dependentRoles = new Set<ServiceRole>()
    for (const svc of orderedServices) {
      for (const dep of svc.dependsOn) dependentRoles.add(dep)
    }

    for (const svc of orderedServices) {
      running.throwIfAborted()
      const descriptorPath =
        svc.port === 'ephemeral' && descriptorDir
          ? join(descriptorDir, `${svc.role}.descriptor.json`)
          : undefined
      const svcEnv = buildServiceEnv(svc, step.extraEnv, boundOrigins, multiService, descriptorPath)
      const resolvedCmd = resolveServiceCommand(svc, svcEnv)
      const excludeOrigins = new Set(boundOrigins.values())
      let observedStdoutOrigin: string | null = null
      const child = spawnCheckCommand(
        resolvedCmd,
        svc.dir,
        onOverflow,
        svc.port === 'ephemeral'
          ? (line) => {
              if (!observedStdoutOrigin) {
                const candidate = extractListeningOriginFromOutput(line)
                if (candidate && !excludeOrigins.has(candidate)) {
                  observedStdoutOrigin = candidate
                }
              }
            }
          : undefined,
        svcEnv,
      )
      spawned.push({ role: svc.role, command: child })

      void child.exited.then((exit) => {
        if (stopping) return
        if (crashedRole === undefined) crashedRole = svc.role
        const phase = assertionStarted ? 'during the assertion' : 'before the service answered'
        const message =
          !multiService && !assertionStarted
            ? `The start script ${exitMessage(exit)} ${phase}.`
            : `Service "${svc.role}" ${exitMessage(exit)} ${phase}.`
        const snap = serviceSnapshots.get(svc.role)
        if (snap) {
          snap.status = 'down'
          snap.error = message
        }
        runtimeFailed = true
        childCrash.abort(new Error(message))
      })

      if (svc.port === 'ephemeral') {
        const bound = await waitForEphemeralBind(
          svc,
          child,
          descriptorPath!,
          () => observedStdoutOrigin,
          excludeOrigins,
          running,
          readyTimeoutMs,
        )
        boundPorts.set(svc.role, bound.port)
        boundOrigins.set(svc.role, bound.origin)
        const snap = serviceSnapshots.get(svc.role)
        if (snap) {
          snap.port = bound.port
          snap.origin = bound.origin
          if (bound.pid !== undefined) snap.pid = bound.pid
        }
      } else {
        const protocol = svc.targetReadyUrl?.protocol === 'https:' ? 'https' : 'http'
        const origin = `${protocol}://127.0.0.1:${svc.port}`
        boundPorts.set(svc.role, svc.port)
        boundOrigins.set(svc.role, origin)
        const snap = serviceSnapshots.get(svc.role)
        if (snap) {
          snap.port = svc.port
          snap.origin = origin
        }
        if (dependentRoles.has(svc.role)) {
          await waitForTcpListening(
            hostsForService(svc, step.ready.hostname),
            svc.port,
            svc.role,
            running,
            readyTimeoutMs,
          )
        }
      }
    }

    // 3. Single readiness barrier across all required services and frontend proxy health.
    const probes: ReadinessProbe[] = []
    for (const svc of orderedServices) {
      const origin = boundOrigins.get(svc.role)!
      const useCallerUrl = Boolean(svc.targetReadyUrl && svc.port !== 'ephemeral')
      const callerPath = svc.targetReadyUrl
        ? `${svc.targetReadyUrl.pathname}${svc.targetReadyUrl.search}`
        : undefined
      const callerMatchesServiceReady = useCallerUrl && callerPath === svc.readyPath
      const serviceUrl = callerMatchesServiceReady
        ? svc.targetReadyUrl!
        : useCallerUrl && svc.targetReadyUrl
          ? new URL(svc.readyPath, svc.targetReadyUrl.origin)
          : new URL(svc.readyPath, origin)
      const serviceHosts =
        useCallerUrl && svc.targetReadyUrl
          ? svc.targetReadyUrl.hostname === 'localhost'
            ? ['127.0.0.1', '::1']
            : ['127.0.0.1']
          : ['127.0.0.1']
      probes.push({ role: svc.role, label: svc.role, url: serviceUrl, hosts: serviceHosts })

      const seenPaths = new Set<string>([`${serviceUrl.pathname}${serviceUrl.search}`])
      if (useCallerUrl && svc.targetReadyUrl && !callerMatchesServiceReady) {
        const targetPath = `${svc.targetReadyUrl.pathname}${svc.targetReadyUrl.search}`
        seenPaths.add(targetPath)
        const isProxyPath =
          svc.dependsOn.length > 0 &&
          (targetPath === svc.proxyReadyPath ||
            targetPath === '/health' ||
            targetPath === '/health/ready' ||
            targetPath === '/health/live' ||
            targetPath === '/api' ||
            targetPath.startsWith('/api/'))
        probes.push({
          role: svc.role,
          label: isProxyPath ? `${svc.role} proxy` : svc.role,
          url: svc.targetReadyUrl,
          hosts: svc.targetReadyUrl.hostname === 'localhost' ? ['127.0.0.1', '::1'] : ['127.0.0.1'],
          ...(isProxyPath ? { isProxy: true } : {}),
        })
      }

      if (svc.dependsOn.length > 0 && svc.proxyReadyPath && !seenPaths.has(svc.proxyReadyPath)) {
        const proxyUrl = new URL(svc.proxyReadyPath, origin)
        probes.push({
          role: svc.role,
          label: `${svc.role} proxy`,
          url: proxyUrl,
          hosts: ['127.0.0.1'],
          isProxy: true,
        })
      }
    }

    await waitForReadinessBarrier(probes, running, requireOk, readyTimeoutMs, multiService)

    for (const svc of orderedServices) {
      const snap = serviceSnapshots.get(svc.role)
      if (snap) snap.status = 'ready'
    }

    // 4. Execute assertion raced against all supervised children under the same AbortSignal.
    running.throwIfAborted()
    assertionStarted = true

    const targetSvc =
      orderedServices.find((svc) => svc.role === step.targetRole) ??
      orderedServices.find((svc) => svc.targetReadyUrl !== undefined) ??
      orderedServices[orderedServices.length - 1]!
    const targetPort = boundPorts.get(targetSvc.role) ?? Number(step.ready.port || 80)
    const targetOrigin = boundOrigins.get(targetSvc.role) ?? step.ready.origin
    const effectiveReadyUrl =
      targetSvc.targetReadyUrl && targetSvc.port !== 'ephemeral'
        ? targetSvc.targetReadyUrl
        : new URL(targetSvc.readyPath, targetOrigin)
    const apiOrigin = boundOrigins.get('api')
    const appOrigin = boundOrigins.get('app') ?? boundOrigins.get('static')

    const assertionEnv: Record<string, string> = {
      ...step.extraEnv,
      MLCL_SERVE_URL: effectiveReadyUrl.href,
      MLCL_SERVE_PORT: String(targetPort),
      ...(apiOrigin ? { MLCL_API_URL: apiOrigin } : {}),
      ...(appOrigin ? { MLCL_APP_URL: appOrigin } : {}),
    }

    assertion = spawnCheckCommand(step.run, step.dir, onOverflow, undefined, assertionEnv)
    const exit = await waitForExit(assertion, running)
    if (childCrash.signal.aborted) {
      throw childCrash.signal.reason
    }
    if (exit.code !== 0) {
      error = new Error(`The assertion ${exitMessage(exit)}.`)
    }
  } catch (cause) {
    error = cause instanceof Error ? cause : new Error(String(cause))
    if (!assertionStarted || crashedRole !== undefined) {
      runtimeFailed = true
    }
  } finally {
    stopping = true
    const commands: CheckCommand[] = [
      ...(assertion ? [assertion] : []),
      ...spawned.map((entry) => entry.command),
    ]
    const cleanup = await Promise.allSettled(commands.map(stopCheckCommand))
    const failed = cleanup.find((result) => result.status === 'rejected')
    if (failed) {
      const message = `Could not stop a serve process: ${String(failed.reason)}`
      error = error ? new Error(`${error.message}\n${message}`) : new Error(message)
    }
    if (descriptorDir) {
      try {
        rmSync(descriptorDir, { recursive: true, force: true })
      } catch (_error) {
        // Best-effort cleanup of temp runtime descriptor directory.
      }
    }
  }

  if (runtimeFailed) {
    for (const snap of serviceSnapshots.values()) {
      if (snap.status === 'starting') {
        snap.status = 'down'
        if (!snap.error && error) snap.error = error.message
      }
    }
  }

  const serviceOutputs = spawned.map(({ role, command }) => ({
    role,
    text: outputOf(command),
  }))
  const combinedServerOutput = multiService
    ? serviceOutputs
        .filter((entry) => entry.text.length > 0)
        .map((entry) => `Service "${entry.role}" output:\n${entry.text}`)
        .join('\n')
    : (serviceOutputs[0]?.text ?? '')
  const crashedOutput =
    crashedRole !== undefined
      ? (serviceOutputs.find((entry) => entry.role === crashedRole)?.text ?? '')
      : ''
  const assertionOutput = outputOf(assertion)

  const rawDiagnostic =
    crashedRole !== undefined
      ? [crashedOutput || combinedServerOutput, assertionOutput].filter(Boolean).join('\n')
      : assertion
        ? assertionOutput
        : combinedServerOutput

  const playwrightDiag = error
    ? diagnosePlaywrightLaunchFailure(rawDiagnostic, { stepKind: 'serve' })
    : null

  const log = [
    error?.message,
    playwrightDiag && `Playwright diagnostic: ${playwrightDiag.diagnostic}`,
    combinedServerOutput &&
      (multiService ? combinedServerOutput : `Start script output:\n${combinedServerOutput}`),
    assertionOutput && `Assertion output:\n${assertionOutput}`,
  ]
    .filter(Boolean)
    .join('\n')

  const servicesList = [...serviceSnapshots.values()]
  const { apiStatus, appStatus } = deriveAggregateStatuses({ projectKind }, servicesList)
  const snapshot: RuntimeSnapshot = {
    projectId,
    sandboxId: 'local',
    runId,
    generation: 1,
    state: runtimeFailed ? 'failed' : 'ready',
    services: servicesList,
    apiStatus,
    appStatus,
    sourceRevision: 'local',
  }

  return {
    error,
    diagnostic: playwrightDiag ? playwrightDiag.diagnostic : rawDiagnostic,
    log,
    snapshot,
  }
}
