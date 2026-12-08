import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { Args, Command, Flags } from '@oclif/core'
import { CLI_COMMAND } from '#cli-command'

import { STARTING_POINT_LEAD, startingPointRules } from '../lib/starting-point.js'
import { ui } from '../lib/ui.js'

interface TemplateEntry {
  label?: string
  description?: string
  cluster?: string
  type?: string
  unlisted?: boolean
  features?: string[]
  packages?: string[]
}

/** Basic singularization so "blogs" matches "blog" and "tools" matches "tool". */
function stemToken(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1)
  return word
}

/** External infra/services implied by a template's packages so callers can judge local fit in one step. */
function templateServices(packages?: string[]): string[] {
  if (!packages || packages.length === 0) return []
  const out = new Set<string>()
  for (const pkg of packages) {
    if (pkg.includes('database-postgresql')) out.add('postgres')
    else if (pkg.includes('database-mysql')) out.add('mysql')
    else if (pkg.includes('database-mongodb')) out.add('mongodb')
    else if (pkg.includes('database-sqlite')) out.add('sqlite')
    else if (pkg.includes('search-meilisearch')) out.add('meilisearch')
    else if (pkg.includes('search-elasticsearch')) out.add('elasticsearch')
    else if (pkg.includes('uploads-s3')) out.add('s3')
    else if (pkg.includes('cache-redis') || pkg.includes('queue-bullmq')) out.add('redis')
    else if (pkg.includes('payments-stripe')) out.add('stripe')
  }
  return [...out]
}

/** Filter and rank templates against a keyword query. */
export function filterTemplates(
  templates: Record<string, TemplateEntry>,
  query: string,
  limit = 8,
): Array<[string, TemplateEntry]> {
  const tokens = [
    ...new Set(
      query
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .map(stemToken)
        .filter((w) => w.length >= 2),
    ),
  ]
  if (tokens.length === 0) return []
  const scored: Array<{ entry: [string, TemplateEntry]; score: number }> = []
  for (const [slug, t] of Object.entries(templates)) {
    if (t.unlisted) continue
    const slugWords = slug.toLowerCase().split('-').map(stemToken)
    const labelText = (t.label ?? '').toLowerCase()
    const descText = (t.description ?? '').toLowerCase()
    const clusterText = (t.cluster ?? '').toLowerCase()
    const featureText = (t.features ?? []).join(' ').toLowerCase()
    let score = 0
    for (const tok of tokens) {
      if (slug === tok || slugWords.includes(tok)) score += 10
      else if (slug.includes(tok)) score += 6
      if (labelText.includes(tok)) score += 5
      if (featureText.includes(tok)) score += 4
      if (descText.includes(tok)) score += 3
      if (clusterText.includes(tok)) score += 2
    }
    if (score > 0) scored.push({ entry: [slug, t], score })
  }
  scored.sort((a, b) => b.score - a.score || a.entry[0].localeCompare(b.entry[0]))
  return scored.slice(0, limit).map((s) => s.entry)
}

/**
 * List the flagship templates available to `mlcl create --template <slug>`, or show one
 * template's catalog (its data model, API handlers, screens and integrations) so an agent can
 * judge whether it fits before scaffolding it. Reads the same registry the create command resolves
 * templates from, so the list can never drift from what actually scaffolds.
 */
export default class Templates extends Command {
  static override description = `List flagship app templates for ${CLI_COMMAND} create --template <slug> (blog, crm, team-chat, …), or show one template's catalog`

  static override examples = [
    '<%= config.bin %> templates',
    '<%= config.bin %> templates online-store',
    '<%= config.bin %> templates --json',
  ]

  static override args = {
    slug: Args.string({
      description: "A template's slug: show its catalog (data model, API handlers, screens)",
      required: false,
    }),
  }

  static override flags = {
    query: Flags.string({
      char: 'q',
      description:
        'Filter templates by keywords (returns the top matches instead of the full list)',
    }),
    json: Flags.boolean({
      description: 'Output machine-readable JSON',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(Templates)
    const registryPath = join(this.config.root, 'templates', 'apps', 'registry.json')

    let templates: Record<string, TemplateEntry>
    try {
      templates = JSON.parse(readFileSync(registryPath, 'utf8')).templates
    } catch (_error) {
      // The registry ships inside the package — if it cannot be read, every
      // template feature is broken, so stop with an actionable message.
      this.error(
        `Template registry not found at ${registryPath}. If mlcl was installed from npm, this is a packaging bug — please report it: https://github.com/molecule-dev/mlcl/issues`,
      )
    }

    if (args.slug !== undefined) {
      this.showCatalog(args.slug, templates, flags.json)
      return
    }

    const listedEntries = Object.entries(templates).filter(([, t]) => !t.unlisted)
    const total = listedEntries.length
    const entries =
      flags.query !== undefined
        ? filterTemplates(templates, flags.query)
        : listedEntries.sort(([a], [b]) => a.localeCompare(b))

    if (flags.json) {
      this.log(
        JSON.stringify(
          entries.map(([slug, t]) => ({
            slug,
            label: t.label ?? slug,
            description: t.description ?? '',
            type: t.type ?? 'full-stack',
            packageCount: t.packages?.length ?? 0,
            create: `${CLI_COMMAND} create my-app --template ${slug} --no-interactive`,
          })),
          null,
          2,
        ),
      )
      return
    }

    if (flags.query !== undefined) {
      if (entries.length === 0) {
        this.log(
          `No templates matched "${flags.query}" (${total} total). Build a custom stack with \`${CLI_COMMAND} search <capability>\` and \`${CLI_COMMAND} create . --type full-stack --framework react --packages <list> --no-interactive\`.`,
        )
        return
      }
      this.log(
        `${entries.length} matching templates for "${flags.query}" (of ${total}) — inspect one with \`${CLI_COMMAND} templates <slug>\`, or build a custom stack if none fits:\n`,
      )
      for (const [slug, t] of entries) {
        const type = t.type && t.type !== 'full-stack' ? ui.dim(` (${t.type})`) : ''
        const services = templateServices(t.packages)
        const infra = services.length > 0 ? ui.dim(` [${services.join(', ')}]`) : ''
        this.log(`  ${ui.id(slug.padEnd(28))} ${t.description ?? t.label ?? ''}${infra}${type}`)
      }
      return
    }

    // The rules for choosing sit in the header because an agent often reads only the top of this
    // list (`| head -40`), and this list is where it decides: a template only when one covers the
    // core of the request, otherwise a custom stack, never a hand-built project.
    this.log(
      `\n${ui.heading(`${entries.length} templates`)} ${ui.dim('— scaffold one with:')} ${ui.cmd(`${CLI_COMMAND} create <name> --template <slug>`)}\n` +
        `${STARTING_POINT_LEAD}\n` +
        startingPointRules()
          .map((rule) => `  • ${rule}`)
          .join('\n') +
        '\n',
    )
    // One line per template: its slug, then its description. The label repeats the slug in
    // words, so it is left out; so is the type of the full-stack majority.
    for (const [slug, t] of entries) {
      const type = t.type && t.type !== 'full-stack' ? ui.dim(` (${t.type})`) : ''
      this.log(`  ${ui.id(slug.padEnd(28))} ${t.description ?? t.label ?? ''}${type}`)
    }
    this.log('')
  }

  /**
   * Print one template's catalog, the document a harness judges fit on.
   *
   * @param slug - The template asked for.
   * @param templates - The template registry.
   * @param json - Whether to print JSON.
   */
  private showCatalog(slug: string, templates: Record<string, TemplateEntry>, json: boolean): void {
    // Own keys only: a slug is looked up in a parsed object, where `constructor` is inherited.
    const entry = Object.hasOwn(templates, slug) ? templates[slug] : undefined
    if (!entry) {
      this.error(`No template "${slug}". Run \`${CLI_COMMAND} templates\` for the list.`, {
        exit: 2,
      })
    }
    const catalogPath = join(this.config.root, 'templates', 'apps', slug, 'CATALOG.md')
    const catalog = existsSync(catalogPath)
      ? readFileSync(catalogPath, 'utf8').trimEnd()
      : undefined
    const create = `${CLI_COMMAND} create <name> --template ${slug} --no-interactive`
    if (json) {
      this.log(
        JSON.stringify(
          {
            slug,
            label: entry.label ?? slug,
            description: entry.description ?? '',
            type: entry.type ?? 'full-stack',
            packages: entry.packages ?? [],
            create,
            catalog: catalog ?? null,
          },
          null,
          2,
        ),
      )
      return
    }
    if (catalog) this.log(catalog)
    else {
      this.log(`# ${entry.label ?? slug}\n\n${entry.description ?? ''}\n`)
      this.log(`Packages: ${(entry.packages ?? []).join(', ')}`)
    }
    this.log(`\n${ui.dim('Scaffold it:')} ${ui.cmd(create)}`)
  }
}
