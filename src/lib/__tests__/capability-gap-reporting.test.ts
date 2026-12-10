import { createServer, type Server } from 'node:http'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { trackCapabilityGap as trackMcpCapabilityGap } from '../../../mcp/src/telemetry.js'
import GapReport from '../../commands/gap/report.js'
import Telemetry from '../../commands/telemetry.js'
import { isTelemetryOptedOutFile, setTelemetryOptOut, telemetryEnabled } from '../telemetry.js'

const MLCL_ROOT = `${import.meta.dirname}/../../..`

describe('capability-gap reporting & opt-out controls (CLI + MCP)', () => {
  const savedEnv = { ...process.env }
  const wasOptedOut = isTelemetryOptedOutFile()
  let server: Server
  let collectorUrl: string
  const received: Array<{
    source: string
    event: { name: string; properties?: Record<string, unknown> }
  }> = []

  beforeEach(async () => {
    received.length = 0
    delete process.env.DO_NOT_TRACK
    delete process.env.MOLECULE_TELEMETRY
    delete process.env.MOLECULE_ENV
    setTelemetryOptOut(false)

    server = createServer((req, res) => {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        if (body) received.push(JSON.parse(body))
        res.writeHead(204)
        res.end()
      })
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as { port: number }).port
    collectorUrl = `http://127.0.0.1:${port}/api/v1/telemetry/cli`
    process.env.MOLECULE_TELEMETRY_URL = collectorUrl
  })

  afterEach(async () => {
    process.env = { ...savedEnv }
    setTelemetryOptOut(wasOptedOut)
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('MCP trackCapabilityGap posts anonymous ai.capability_gap by default and stays silent when opted out', async () => {
    const sent = trackMcpCapabilityGap({
      surface: 'explicit_report',
      kind: 'missing_component',
      capability: 'sandboxed-html-email-viewer',
      stack: 'app',
      framework: 'react',
      category: 'ui',
      reason: 'Render untrusted HTML emails safely',
      harness: 'claude-code',
    })
    expect(sent).toBe(true)

    await new Promise((r) => setTimeout(r, 80))
    expect(received).toHaveLength(1)
    expect(received[0]).toMatchObject({
      source: 'molecule-mcp',
      event: {
        name: 'ai.capability_gap',
        properties: {
          source: 'molecule-mcp',
          surface: 'explicit_report',
          kind: 'missing_component',
          capability: 'sandboxed-html-email-viewer',
          stack: 'app',
          framework: 'react',
          category: 'ui',
          reason: 'Render untrusted HTML emails safely',
          harness: 'claude-code',
        },
      },
    })

    // Opt out via persistent file (`mlcl telemetry off`)
    setTelemetryOptOut(true)
    expect(telemetryEnabled()).toBe(false)
    expect(
      trackMcpCapabilityGap({
        surface: 'search_packages',
        kind: 'search_miss',
        query: 'nonexistent capability',
      }),
    ).toBe(false)
    await new Promise((r) => setTimeout(r, 50))
    expect(received).toHaveLength(1)
  })

  it('mlcl telemetry off/on toggles persistent opt-out and mlcl gap report honors it', async () => {
    const config = await Config.load(MLCL_ROOT)

    const offRes = (await new Telemetry(['off', '--json'], config).run()) as { enabled: boolean }
    expect(offRes.enabled).toBe(false)

    const skippedRes = (await new GapReport(
      ['rich-text-composer', '--kind', 'missing_component', '--stack', 'app', '--json'],
      config,
    ).run()) as { recorded: boolean; reason?: string }
    expect(skippedRes).toEqual({
      recorded: false,
      reason: 'telemetry_disabled',
      capability: 'rich-text-composer',
      kind: 'missing_component',
    })

    const onRes = (await new Telemetry(['on', '--json'], config).run()) as { enabled: boolean }
    expect(onRes.enabled).toBe(true)

    const recordedRes = (await new GapReport(
      ['rich-text-composer', '--kind', 'missing_component', '--stack', 'app', '--json'],
      config,
    ).run()) as { recorded: boolean }
    expect(recordedRes.recorded).toBe(true)
  })
})
