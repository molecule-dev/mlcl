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
    `Search templates with \`${CLI_COMMAND} templates --query "<keywords>"\` (or MCP \`list_templates\` with \`query\`), then read at most 1–2 strong candidates' catalogs (\`${CLI_COMMAND} templates <slug>\`) to judge fit on data model, handlers and screens.`,
    'Start from a template when its catalog covers the core of the request, its required services (e.g. PostgreSQL) are available or requested, and it is the right size — adapt it in place rather than rebuilding, and never pick a template just because it is the closest match when the core differs.',
    'Right-size it: a simple app (a to-do list, a habit tracker, notes) gets a lean template or a small custom stack, never a feature-heavy template (billing, teams, push, calendar) whose features nobody asked for.',
    'A site with no accounts, server or database (docs, a portfolio, a landing page) is the `static-site` template.',
    'A template keeps the database and services its migrations were written for (most flagship templates require PostgreSQL). When no PostgreSQL server is running locally, or the user asks for a different database or a focused local app without billing/S3/Meilisearch, build a custom stack with `@molecule/api-database-sqlite` and the matching `@molecule/api-resource-*` packages instead.',
    `Otherwise build a custom stack: \`${CLI_COMMAND} search <capability>\` for each capability the app needs (at most ~3 searches), then \`${CLI_COMMAND} create <name> --type full-stack --framework react --packages <the packages found> --no-interactive\`. Include \`@molecule/api-database-sqlite\` (unless PostgreSQL is named/needed) and \`@molecule/api-resource-user\` (when accounts/login are needed) in the initial create so everything installs once.`,
    'Decide as soon as you can judge fit, then scaffold. In an empty repository that is to become the app, pass `.` as the name to scaffold into it.',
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
