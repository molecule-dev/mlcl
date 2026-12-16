/**
 * Shared MCP prompt registration for `/molecule:upgrade` (`/mcp__molecule__upgrade`).
 *
 * Reads the bundled copy of `templates/command-skills/molecule-upgrade/SKILL.md`
 * (`mcp/assets/upgrade-prompt.md`, kept byte-identical by `scripts/sync-shared-skills.mjs`)
 * so the slash command skill and both MCP servers (local stdio + hosted HTTP)
 * deliver one single workflow.
 *
 * @module
 */
import { readFileSync } from 'node:fs'

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { CLI_COMMAND, renderCliCommands } from '#cli-command'
import { z } from 'zod'

/** Name of the MCP prompt registered on both local and remote Molecule MCP servers. */
export const UPGRADE_PROMPT_NAME = 'upgrade'

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---\r?\n*/

/** Load the canonical upgrade workflow markdown body (frontmatter stripped). */
export function readUpgradePromptBody(): string {
  const raw = readFileSync(new URL('../assets/upgrade-prompt.md', import.meta.url), 'utf8')
  return renderCliCommands(raw.replace(FRONTMATTER_RE, '')).trim()
}

/**
 * Render the upgrade prompt text, prepending the exact scoped `mlcl upgrade`
 * command when optional `scope` or `filter` arguments are supplied.
 */
export function renderUpgradePrompt(args?: {
  scope?: 'patch' | 'minor' | 'all'
  filter?: string
}): string {
  const body = readUpgradePromptBody()
  const scope = args?.scope ?? 'all'
  const rawFilter = args?.filter?.trim()
  const filter = rawFilter && /^[a-zA-Z0-9@/_.-]+$/.test(rawFilter) ? rawFilter : undefined
  if (scope === 'all' && !filter) return body
  const flags = [`--${scope}`, ...(filter ? ['--filter', filter] : [])].join(' ')
  return `Requested upgrade command: \`${CLI_COMMAND} upgrade ${flags}\`\n\n${body}`
}

/**
 * Register the `upgrade` MCP prompt on a Molecule MCP server (local or hosted).
 */
export function registerUpgradePrompt(server: McpServer): void {
  server.registerPrompt(
    UPGRADE_PROMPT_NAME,
    {
      title: 'Upgrade a Molecule project',
      description: `Upgrade a Molecule project to the latest mlcl CLI and @molecule/* packages, fix breaking changes, adopt newly composable/default package APIs, refresh project config, and verify with ${CLI_COMMAND} check.`,
      argsSchema: {
        scope: z
          .enum(['patch', 'minor', 'all'])
          .optional()
          .describe('Upgrade scope: patch, minor, or all (default: all)'),
        filter: z
          .string()
          .max(120)
          .optional()
          .describe('Optional @molecule/* package name substring to limit upgrades'),
      },
    },
    async ({ scope, filter }) => ({
      description: 'Upgrade mlcl and @molecule/* packages in this Molecule project',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: renderUpgradePrompt({ scope, filter }),
          },
        },
      ],
    }),
  )
}
