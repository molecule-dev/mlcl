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

async function uploadWiring(
  uploads: Package['uploads'],
  readTemplate: (name: string) => Promise<string>,
): Promise<string> {
  if (!uploads) return ''
  if ('directoryEnv' in uploads) {
    return (await readTemplate('uploads_filesystem.go')).replaceAll(
      '{{UPLOAD_DIRECTORY_ENV}}',
      uploads.directoryEnv,
    )
  }
  return (await readTemplate('uploads_s3.go'))
    .replaceAll('{{UPLOAD_BUCKET_ENV}}', uploads.bucketEnv)
    .replaceAll('{{UPLOAD_PREFIX_ENV}}', uploads.prefixEnv)
    .replaceAll('{{UPLOAD_REGION_ENV}}', uploads.regionEnv)
    .replaceAll('{{UPLOAD_ENDPOINT_ENV}}', uploads.endpointEnv)
    .replaceAll('{{UPLOAD_PATH_STYLE_ENV}}', uploads.pathStyleEnv)
    .replaceAll('{{UPLOAD_ACCESS_KEY_ENV}}', uploads.accessKeyEnv)
    .replaceAll('{{UPLOAD_SECRET_KEY_ENV}}', uploads.secretKeyEnv)
    .replaceAll('{{UPLOAD_SESSION_TOKEN_ENV}}', uploads.sessionTokenEnv)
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
  const uploadsSetup = await uploadWiring(uploads, readTemplate)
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
    let readiness = ''
    if (remote) {
      config =
        'searchbackend.Config{URL: endpoint.String(), APIKey: searchKey, Prefix: searchPrefix}'
      settings = (await readTemplate(`search_${search.kind}.go`))
        .replaceAll('{{SEARCH_KEY_ENV}}', search.apiKeyEnv)
        .replaceAll('{{SEARCH_PREFIX_ENV}}', search.prefixEnv)
      if (search.kind !== 'typesense') {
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
      const probe =
        search.kind === 'elasticsearch'
          ? '_, err := searchProvider.Get(ctx, "go-ready", "go-probe")'
          : 'err := searchProvider.Ping(ctx)'
      readiness = `\tif ${probe}; err != nil {\n\t\treturn nil, closeDatabase(errors.New("could not reach the configured search service"))\n\t}\n`
      if (search.kind === 'elasticsearch') {
        config =
          'searchbackend.Config{Node: endpoint.String(), APIKey: searchKey, Username: searchUsername, Password: searchPassword, IndexPrefix: searchPrefix}'
        settings = settings
          .replaceAll('{{SEARCH_USERNAME_ENV}}', search.usernameEnv)
          .replaceAll('{{SEARCH_PASSWORD_ENV}}', search.passwordEnv)
      }
    }
    searchSetup =
      settings +
      (await readTemplate('search_provider.go'))
        .replace('{{SEARCH_CONFIG}}', config)
        .replace('{{SEARCH_PING}}\n', readiness)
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
  if (uploads && 'directoryEnv' in uploads) {
    lines.push(
      '',
      '# Optional writable directory for filesystem uploads.',
      `${uploads.directoryEnv}=`,
    )
  } else if (uploads) {
    lines.push(
      '',
      '# S3 requires a private bucket and an application-specific key prefix.',
      ...[
        uploads.bucketEnv,
        uploads.prefixEnv,
        uploads.regionEnv,
        uploads.endpointEnv,
        uploads.pathStyleEnv,
        uploads.accessKeyEnv,
        uploads.secretKeyEnv,
        uploads.sessionTokenEnv,
      ].map((name) => `${name}=`),
    )
  }
  if (isRemote(search)) {
    const endpoint =
      search.kind === 'typesense'
        ? [search.hostEnv, search.portEnv, search.protocolEnv]
        : [search.urlEnv]
    const credentials =
      search.kind === 'elasticsearch'
        ? [search.apiKeyEnv, search.usernameEnv, search.passwordEnv]
        : [search.apiKeyEnv]
    lines.push(
      '',
      '# Set a search index prefix unique to this application.',
      ...[...endpoint, ...credentials, search.prefixEnv].map((name) => `${name}=`),
    )
  }
  return lines
}
