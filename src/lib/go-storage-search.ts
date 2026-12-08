import type { GoApiRegistry } from './schema.js'

type Package = GoApiRegistry['packages'][string]
type Search = NonNullable<Package['search']>
type RemoteSearch = Extract<Search, { apiKeyEnv: string }>

type Selection = {
  uploadPackage: string | undefined
  searchPackage: string | undefined
  uploads: Package['uploads']
  search: Package['search']
}

function singleProvider(
  registry: GoApiRegistry,
  packages: string[],
  key: 'uploads' | 'search',
): string | undefined {
  const [name, ...others] = packages.filter((name) => registry.packages[name]?.[key])
  if (others.length) throw new Error(`Select one Go ${key} provider.`)
  return name
}

export function goStorageSearchSelection(
  registry: GoApiRegistry,
  packages: string[],
  database: string,
): Selection {
  const uploadPackage = singleProvider(registry, packages, 'uploads')
  const searchPackage = singleProvider(registry, packages, 'search')
  const uploads = registry.packages[uploadPackage ?? '']?.uploads
  const search = registry.packages[searchPackage ?? '']?.search
  if (search && 'database' in search && search.database !== database) {
    throw new Error(
      `Go search provider ${searchPackage} requires ${search.database} as the selected database.`,
    )
  }
  return { uploadPackage, searchPackage, uploads, search }
}

function isRemote(search?: Search): search is RemoteSearch {
  return search !== undefined && 'apiKeyEnv' in search
}

export async function goStorageSearchWiring(
  module: string,
  { uploads, search }: Selection,
  readTemplate: (name: string) => Promise<string>,
): Promise<{
  imports: string
  remote: boolean
  uploadsSetup: string
  searchSetup: string
  searchHelpers: string
}> {
  const remote = isRemote(search)
  const uploadsSetup = uploads
    ? (await readTemplate('uploads_filesystem.go')).replaceAll(
        '{{UPLOAD_DIRECTORY_ENV}}',
        uploads.directoryEnv,
      )
    : ''
  const imports = [
    uploads && `\tuploadsbackend "${module}/${uploads.path}"\n`,
    search && `\tsearchbackend "${module}/${search.path}"\n`,
  ]
    .filter(Boolean)
    .join('')
  let searchSetup = ''
  if (search) {
    let config = search.kind === 'postgres' ? 'searchbackend.Config{Pool: pool}' : 'pool'
    let settings = ''
    if (remote) {
      config =
        'searchbackend.Config{URL: endpoint.String(), APIKey: searchKey, Prefix: searchPrefix}'
      settings = (await readTemplate(`search_${search.kind}.go`))
        .replaceAll('{{SEARCH_KEY_ENV}}', search.apiKeyEnv)
        .replaceAll('{{SEARCH_PREFIX_ENV}}', search.prefixEnv)
      if (search.kind === 'meilisearch') {
        settings = settings
          .replaceAll('{{SEARCH_URL_ENV}}', search.urlEnv)
          .replace('{{SEARCH_DEFAULT_URL}}', JSON.stringify(search.defaultURL))
      } else {
        settings = settings
          .replaceAll('{{SEARCH_HOST_ENV}}', search.hostEnv)
          .replaceAll('{{SEARCH_PORT_ENV}}', search.portEnv)
          .replaceAll('{{SEARCH_PROTOCOL_ENV}}', search.protocolEnv)
          .replace('{{SEARCH_DEFAULT_HOST}}', JSON.stringify(search.defaultHost))
          .replace('{{SEARCH_DEFAULT_PORT}}', JSON.stringify(String(search.defaultPort)))
          .replace('{{SEARCH_DEFAULT_PROTOCOL}}', JSON.stringify(search.defaultProtocol))
      }
    }
    searchSetup =
      settings +
      (await readTemplate('search_provider.go'))
        .replace('{{SEARCH_CONFIG}}', config)
        .replace(
          '{{SEARCH_PING}}\n',
          remote
            ? '\tif err := searchProvider.Ping(ctx); err != nil {\n\t\treturn nil, closeDatabase(errors.New("could not reach the configured search service"))\n\t}\n'
            : '',
        )
  }
  return {
    imports,
    remote,
    uploadsSetup,
    searchSetup,
    searchHelpers: remote ? '\n' + (await readTemplate('search_remote.go')) : '',
  }
}

export function goStorageSearchEnvironment({ uploads, search }: Selection): string[] {
  const lines: string[] = []
  if (uploads) {
    lines.push(
      '',
      '# Optional writable directory for filesystem uploads.',
      `${uploads.directoryEnv}=`,
    )
  }
  if (isRemote(search)) {
    const endpoint =
      search.kind === 'meilisearch'
        ? [search.urlEnv]
        : [search.hostEnv, search.portEnv, search.protocolEnv]
    lines.push(
      '',
      '# Set a search index prefix unique to this application.',
      ...[...endpoint, search.apiKeyEnv, search.prefixEnv].map((name) => `${name}=`),
    )
  }
  return lines
}
