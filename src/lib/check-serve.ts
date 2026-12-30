import { type ClientRequest, get } from 'node:http'
import { createServer } from 'node:net'
import { stripVTControlCharacters } from 'node:util'

import { type CheckCommand, spawnCheckCommand, stopCheckCommand } from './check-process.js'

/** Structured compact diagnostic for a Playwright browser launch failure. */
export interface PlaywrightLaunchDiagnostic {
  kind: 'missing-libs' | 'missing-binary'
  browser: string
  missingLibs?: string[]
  fixCommand: string
  diagnostic: string
}

/**
 * Extract missing Linux shared library filenames (e.g. `libnspr4.so`, `libnss3.so`)
 * from Playwright launch errors, boxed `Missing libraries:` banners, or `ldd` output.
 */
export function extractMissingPlaywrightSharedLibs(rawLog: string): string[] {
  const clean = stripVTControlCharacters(rawLog)
  const libs: string[] = []
  const add = (lib: string): void => {
    const trimmed = lib.trim()
    if (trimmed && !libs.includes(trimmed)) libs.push(trimmed)
  }
  for (const m of clean.matchAll(/error while loading shared libraries:\s*([^\s:]+)/gi)) {
    add(m[1]!)
  }
  for (const m of clean.matchAll(
    /\b([A-Za-z0-9._+-]+\.so(?:\.[0-9A-Za-z._-]+)?):\s*cannot open shared object file/gi,
  )) {
    add(m[1]!)
  }
  for (const m of clean.matchAll(
    /^\s*([A-Za-z0-9._+-]+\.so(?:\.[0-9A-Za-z._-]+)?)\s*=>\s*not found\s*$/gim,
  )) {
    add(m[1]!)
  }
  let inMissingBlock = false
  for (const rawLine of clean.split(/\r?\n/)) {
    const line = rawLine.replace(/[║│]/g, ' ')
    if (/Missing libraries:/i.test(line)) {
      inMissingBlock = true
      continue
    }
    if (inMissingBlock) {
      const m = /^\s*([A-Za-z0-9._+-]+\.so(?:\.[0-9A-Za-z._-]+)?)\s*$/.exec(line)
      if (m) add(m[1]!)
      else if (line.trim()) inMissingBlock = false
    }
  }
  return libs
}

/**
 * Wrap a Linux `playwright install-deps` remediation command so running it bounds verbose
 * apt/dnf output to the last 20 lines while preserving the real exit status via `pipefail`.
 */
export function formatBoundedInstallDepsCommand(rawCommand: string): string {
  const trimmed = rawCommand.replace(/\s+/g, ' ').trim()
  if (!trimmed) return trimmed
  if (/(?:\|\s*tail\b|>\s*\/dev\/null|pipefail)/i.test(trimmed)) return trimmed
  const escaped = trimmed.replace(/'/g, "'\\''")
  return `bash -o pipefail -c '${escaped} 2>&1 | tail -n 20'`
}

const BROWSER_SHARED_LIB_RE =
  /^(?:libnspr4|libnss3|libnssutil3|libatk(?:-1\.0|-bridge-2\.0)?|libcups|libdrm|libxkbcommon|libxcomposite|libxdamage|libxfixes|libxrandr|libgbm|libpango(?:-1\.0|cairo-1\.0)?|libcairo|libasound|libatspi|libgtk-3|libgdk-3|libx11(?:-xcb)?|libxcb|libxext|libxshmfence|libdbus(?:-1)?|libwayland|libgstreamer|libgst|libwebkit|libxul|libwoff2|libharfbuzz-icu|libenchant|libsecret-1|libhyphen|libmanette|libepoxy|libflite|libglesv2|libegl|libgl)\.so(?:\.[0-9A-Za-z._-]+)?$/i

const NON_BROWSER_NATIVE_LIB_RE =
  /(?:libsqlite|better_sqlite|libpq|libmysql|libmariadb|libvips|sharp|libnode|libpython|libduckdb)/i

function isPureLddOutput(clean: string): boolean {
  const nonEmpty = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (nonEmpty.length === 0) return false
  return nonEmpty.every(
    (line) =>
      /=>\s*(?:not found|\/|0x)/i.test(line) ||
      /^(?:linux-vdso|ld-linux|\/lib|statically linked\b)/i.test(line),
  )
}

function hasDemonstrableBrowserSharedLibFailure(
  clean: string,
  missingLibs: readonly string[],
): boolean {
  if (/Host system is missing dependencies to run browsers/i.test(clean)) return true
  if (/\bplaywright\s+install-deps\b/i.test(clean) && missingLibs.length > 0) return true
  if (missingLibs.length === 0) return false

  const hasBrowserLib = missingLibs.some((lib) => BROWSER_SHARED_LIB_RE.test(lib))
  const allNonBrowserNative = missingLibs.every((lib) => NON_BROWSER_NATIVE_LIB_RE.test(lib))
  if (allNonBrowserNative) return false

  // Direct browser binary shared-library loader error (e.g.
  // `chrome-headless-shell: error while loading shared libraries: ...` or
  // `/cache/ms-playwright/.../headless_shell: error while loading shared libraries: ...`).
  // Require the browser executable name (or ms-playwright path) to be the loader subject
  // directly before `:`, never a Playwright project label like `[chromium]` followed by an
  // unrelated native binary's shared-lib error (such as ImageMagick `libMagickCore.so`).
  if (
    /(?:^|[\s/\\])(?:chrome-headless-shell|chrome|chromium(?:[-_]headless[-_]shell)?|headless_shell|firefox|webkit|minibrowser|wpewebprocess|webkitwebprocess)\s*:\s*(?:error while loading shared libraries|cannot open shared object file)/im.test(
      clean,
    ) ||
    /[\\/]ms-playwright[\\/][^\r\n:]+:\s*(?:error while loading shared libraries|cannot open shared object file)/i.test(
      clean,
    )
  ) {
    return true
  }

  // Known browser system libraries failing to load (e.g. libnspr4, libnss3, libgbm, libatk,
  // libasound, libdbus, libdrm, libxkbcommon) in a pure `ldd` output or an unattributed loader
  // error (never when every shared-lib loader line names a non-browser binary like `convert:`).
  const loaderLines = clean
    .split(/\r?\n/)
    .filter((line) =>
      /(?:error while loading shared libraries|cannot open shared object file)/i.test(line),
    )
  const nonBrowserLoaderSubjectRe =
    /(?:^|[\s/\\])([a-z0-9._+-]+)\s*:\s*(?:error while loading shared libraries|cannot open shared object file)/i
  const browserSubjectNameRe =
    /^(?:chrome-headless-shell|chrome|chromium(?:[-_]headless[-_]shell)?|headless_shell|firefox|webkit|minibrowser|wpewebprocess|webkitwebprocess)$/i
  const allLoaderLinesAreNonBrowser =
    loaderLines.length > 0 &&
    loaderLines.every((line) => {
      if (/[\\/]ms-playwright[\\/]/i.test(line)) return false
      const subjectMatch = nonBrowserLoaderSubjectRe.exec(line)
      if (!subjectMatch) return false
      return !browserSubjectNameRe.test(subjectMatch[1]!)
    })
  if (
    hasBrowserLib &&
    (isPureLddOutput(clean) || (loaderLines.length > 0 && !allLoaderLinesAreNonBrowser))
  ) {
    return true
  }

  // Playwright/browser launch failure with explicit launch context, browser logs, or boxed
  // Playwright missing-libraries banner. Never treat a non-browser executable's launch error
  // (for example `Error: Failed to launch convert: error while loading shared libraries: libX11.so.6`)
  // as a Chromium dependency failure.
  if (
    allLoaderLinesAreNonBrowser &&
    !/browserType\.launch|[\\/]ms-playwright[\\/]|chrome-headless-shell|Host system is missing dependencies to run browsers|\bplaywright\s+install-deps\b/i.test(
      clean,
    )
  ) {
    return false
  }
  const hasPlaywrightLaunchContext =
    /browserType\.launch/i.test(clean) ||
    /\bFailed to launch\b[^\r\n]*(?:the\s+)?(?:browser|chromium|chrome(?:-headless-shell)?|firefox|webkit|ms-playwright|headless[_-]shell)/i.test(
      clean,
    ) ||
    (/\bFailed to launch\b/i.test(clean) &&
      !allLoaderLinesAreNonBrowser &&
      (hasBrowserLib || /chrome-headless-shell|[\\/]ms-playwright[\\/]/i.test(clean))) ||
    (/\bBrowser logs:/i.test(clean) &&
      /[\\/]ms-playwright[\\/]|<launching>|chrome-headless-shell/i.test(clean)) ||
    (/Missing libraries:/i.test(clean) && /[╔═║]/.test(clean) && /\bplaywright\b/i.test(clean))
  if (hasPlaywrightLaunchContext) {
    if (hasBrowserLib) return true
    if (
      /(?:browserType\.launch|Failed to launch)[^\r\n]*(?:shared libraries|cannot open shared object)/i.test(
        clean,
      )
    ) {
      return true
    }
    const browserLogSlice = /\bBrowser logs:[\s\S]{0,4000}/.exec(clean)?.[0] ?? ''
    if (
      browserLogSlice &&
      /(?:error while loading shared libraries|cannot open shared object file)/i.test(
        browserLogSlice,
      ) &&
      !NON_BROWSER_NATIVE_LIB_RE.test(browserLogSlice)
    ) {
      return true
    }
  }

  return false
}

/**
 * Detect Playwright browser launch failures caused by missing Linux shared libraries
 * (e.g. `libnspr4.so`) or a missing browser binary (`Executable doesn't exist at ...`),
 * returning a compact 1-line actionable diagnostic instead of multi-KB raw logs.
 * Only collapses shared-library failures when the failure is demonstrably browser-related.
 */
export function diagnosePlaywrightLaunchFailure(
  rawLog: string,
  options?: { stepKind?: 'e2e' | 'serve' | 'unit' },
): PlaywrightLaunchDiagnostic | null {
  const clean = stripVTControlCharacters(rawLog)
  const missingLibs = extractMissingPlaywrightSharedLibs(clean)
  if (hasDemonstrableBrowserSharedLibFailure(clean, missingLibs)) {
    const browser = /\bwebkit\b/i.test(clean)
      ? 'webkit'
      : /\bfirefox\b/i.test(clean)
        ? 'firefox'
        : 'chromium'
    const listed = missingLibs.slice(0, 4).join(', ')
    const extra = missingLibs.length > 4 ? `, +${missingLibs.length - 4} more` : ''
    const detail = missingLibs.length > 0 ? ` (${listed}${extra})` : ''
    const fixCommand = formatBoundedInstallDepsCommand(`npx playwright install-deps ${browser}`)
    const rerunSuffix = options?.stepKind === 'serve' || options?.stepKind === 'unit' ? '' : ' e2e'
    return {
      kind: 'missing-libs',
      browser,
      ...(missingLibs.length > 0 ? { missingLibs } : {}),
      fixCommand,
      diagnostic: `Playwright browser launch failed due to missing Linux shared libraries${detail}. Run \`${fixCommand}\` and re-run${rerunSuffix}.`,
    }
  }

  const execMatches = [
    ...clean.matchAll(
      /Executable doesn't exist at [^\r\n]*?[\\/](chromium(?:_headless_shell)?|firefox|webkit|ffmpeg)-\d+[\\/]/gi,
    ),
  ]
  const genericMissingExec =
    /browserType\.launch:\s*Executable doesn't exist/i.test(clean) ||
    (/Executable doesn't exist at\b/i.test(clean) && /playwright/i.test(clean))
  if (execMatches.length > 0 || genericMissingExec) {
    const found = new Set(execMatches.map((m) => m[1]!.toLowerCase()))
    const browser = found.has('webkit') ? 'webkit' : found.has('firefox') ? 'firefox' : 'chromium'
    const installArgs =
      found.has('chromium_headless_shell') && !found.has('chromium')
        ? '--only-shell chromium'
        : found.has('chromium') && !found.has('chromium_headless_shell')
          ? '--no-shell chromium'
          : browser
    const fixCommand = `npx playwright install ${installArgs}`
    return {
      kind: 'missing-binary',
      browser,
      fixCommand,
      diagnostic: `Playwright ${browser} cannot launch (Executable doesn't exist). Run \`${fixCommand}\` and re-run.`,
    }
  }
  return null
}

/** How long the start script has to produce an HTTP response. */
export const SERVE_READY_TIMEOUT_MS = 15_000
const SERVE_POLL_MS = 75

/** Check TCP port availability even if the listener does not speak HTTP. */
function checkPort(host: string, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const probe = createServer((socket) => socket.destroy())
    probe.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') reject(new Error(`Port ${port} is already in use.`))
      else if (host === '::1' && ['EAFNOSUPPORT', 'EADDRNOTAVAIL'].includes(error.code ?? ''))
        resolve() // localhost still works via IPv4 on systems without IPv6 loopback.
      else reject(new Error(`Could not check port ${port} on ${host}: ${error.message}`))
    })
    probe.listen({ host, port, exclusive: true }, () => {
      probe.close((error) => (error ? reject(error) : resolve()))
    })
  })
}

/** A response's headers are enough. Keep polling even if a previous connection stalls. */
function waitForAnswer(
  url: URL,
  hosts: readonly string[],
  signal: AbortSignal,
  requireOk: boolean,
): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const requests = new Set<ClientRequest>()
    const finish = (error?: unknown): void => {
      clearInterval(poller)
      clearTimeout(deadline)
      signal.removeEventListener('abort', abort)
      for (const request of requests) request.destroy()
      if (error === undefined) resolve()
      else reject(error)
    }
    const abort = (): void => finish(signal.reason)
    const poll = (): void => {
      try {
        for (const hostname of hosts) {
          // Pin localhost to loopback, preserve the Host header and stop at the response headers.
          const request = get(url, { hostname, headers: { host: url.host }, agent: false })
          requests.add(request)
          request.once('response', (response) => {
            const status = response.statusCode ?? 0
            if (!requireOk || (status >= 200 && status < 300)) finish()
            else response.destroy()
          })
          request.once('information', () => {
            if (!requireOk) finish()
          })
          request.once('upgrade', (_response, socket) => {
            socket.destroy()
            if (!requireOk) finish()
          })
          request.once('close', () => requests.delete(request))
          request.once('error', (_error) => {
            // Refused or broken connections are retried on the next poll.
          })
        }
      } catch (error) {
        finish(error)
      }
    }
    const poller = setInterval(poll, SERVE_POLL_MS)
    const deadline = setTimeout(
      () =>
        finish(
          new Error(
            `The service did not answer at ${url.host}${url.pathname} within ${SERVE_READY_TIMEOUT_MS / 1000}s.`,
          ),
        ),
      SERVE_READY_TIMEOUT_MS,
    )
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
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const abort = (): void => reject(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    void command.exited.then((exit) => {
      signal.removeEventListener('abort', abort)
      resolve(exit)
    })
  })
}

function outputOf(command: CheckCommand | undefined): string {
  if (!command) return ''
  const { stdout, stderr } = command.output()
  return [stdout, stderr].filter(Boolean).join('\n')
}

/** Start one npm script and keep it alive while running the caller's assertion. */
export async function runServeCheck(
  step: { dir: string; command: string; ready: URL; run: string; requireOk?: boolean },
  signal: AbortSignal,
): Promise<{ error?: Error; diagnostic: string; log: string }> {
  const hosts = step.ready.hostname === 'localhost' ? ['127.0.0.1', '::1'] : ['127.0.0.1']
  const port = Number(step.ready.port || 80)
  const overflow = new AbortController()
  const running = AbortSignal.any([signal, overflow.signal])
  const onOverflow = (error: Error): void => overflow.abort(error)
  let server: CheckCommand | undefined
  let assertion: CheckCommand | undefined
  let error: Error | undefined
  try {
    signal.throwIfAborted()
    for (const host of hosts) await checkPort(host, port)
    signal.throwIfAborted()

    server = spawnCheckCommand(step.command, step.dir, onOverflow)
    const startup = new AbortController()
    void server.exited.then((exit) => {
      startup.abort(new Error(`The start script ${exitMessage(exit)} before the service answered.`))
    })
    await waitForAnswer(
      step.ready,
      hosts,
      AbortSignal.any([running, startup.signal]),
      step.requireOk ?? false,
    )

    running.throwIfAborted()
    assertion = spawnCheckCommand(step.run, step.dir, onOverflow)
    const exit = await waitForExit(assertion, running)
    if (exit.code !== 0) error = new Error(`The assertion ${exitMessage(exit)}.`)
  } catch (cause) {
    error = cause instanceof Error ? cause : new Error(String(cause))
  } finally {
    const commands = [assertion, server].filter((command) => command !== undefined)
    const cleanup = await Promise.allSettled(commands.map(stopCheckCommand))
    const failed = cleanup.find((result) => result.status === 'rejected')
    if (failed) {
      const message = `Could not stop a serve process: ${String(failed.reason)}`
      error = error ? new Error(`${error.message}\n${message}`) : new Error(message)
    }
  }

  const serverOutput = outputOf(server)
  const assertionOutput = outputOf(assertion)
  const rawDiagnostic = assertion ? assertionOutput : serverOutput
  const playwrightDiag = error
    ? diagnosePlaywrightLaunchFailure(rawDiagnostic, { stepKind: 'serve' })
    : null
  const log = [
    error?.message,
    playwrightDiag && `Playwright diagnostic: ${playwrightDiag.diagnostic}`,
    serverOutput && `Start script output:\n${serverOutput}`,
    assertionOutput && `Assertion output:\n${assertionOutput}`,
  ]
    .filter(Boolean)
    .join('\n')
  return {
    error,
    diagnostic: playwrightDiag ? playwrightDiag.diagnostic : rawDiagnostic,
    log,
  }
}
