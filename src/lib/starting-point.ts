/**
 * How a coding agent chooses the starting point of a new app: a flagship template or a custom
 * stack of packages.
 *
 * These are the rules the Molecule harness's own starting-point selection follows (molecule.dev's
 * selection step): judge a template on its full catalog, start from one only when it covers the
 * core of the request and is the right size for it, use `static-site` for a site with no server,
 * and otherwise build a custom stack with SQLite unless another database is needed. Every surface
 * another harness reads — the `mlcl templates` header, the conventions section, the
 * build-with-molecule skill and the MCP tools — prints these same lines, so a harness makes the
 * choice the same way wherever it reads about templates. Tests hold each surface to this text.
 *
 * @module
 */

import { CLI_COMMAND } from '#cli-command'

/** The rules, one bullet each, without the bullet characters. */
export function startingPointRules(): string[] {
  return [
    `Search templates with \`${CLI_COMMAND} templates --query "<keywords>"\` (or MCP \`list_templates\` with \`query\`); each hit lists required services inline (e.g. \`[postgres, meilisearch, s3]\`). Only fetch a catalog (\`${CLI_COMMAND} templates <slug>\`, at most 1–2) when both the domain and listed services fit.`,
    'Start from a template only when its catalog covers the core of the request, its required services (most flagship templates require PostgreSQL) are available or requested, and it is the right size — adapt it in place, never pick a template just because it is the closest match.',
    'A site with no accounts, server, or database is `static-site`.',
    `Otherwise build a custom stack: search needed capabilities with \`${CLI_COMMAND} search <capability>\` (at most ~3 searches), then \`${CLI_COMMAND} create <name> --type full-stack --framework react --packages <packages> --no-interactive\` (or MCP \`scaffold_project\`). For local SQLite apps without Postgres/S3/Meilisearch, include \`@molecule/api-database-sqlite\`, \`@molecule/api-resource-user\` (for accounts), and matching \`@molecule/api-resource-*\` packages (e.g. \`@molecule/api-resource-article\` for blog posts with drafts/publish/search, \`@molecule/api-resource-comment\` for comments) in the initial create so everything installs once. Pass \`.\` as the name in an empty repo.`,
  ]
}

/** The sentence that introduces the rules. */
export const STARTING_POINT_LEAD =
  'Each template is a complete app with its own data model, API and screens, so choose the starting point deliberately:'

/**
 * The rules as a Markdown list under their lead sentence, the form the conventions section and the
 * build-with-molecule skill carry verbatim.
 *
 * @param indent - Spaces before each line, for a list nested under a numbered step.
 * @returns The Markdown block, without a trailing newline.
 */
export function startingPointMarkdown(indent = ''): string {
  return [
    `${indent}${STARTING_POINT_LEAD}`,
    '',
    ...startingPointRules().map((rule) => `${indent}- ${rule}`),
  ].join('\n')
}
