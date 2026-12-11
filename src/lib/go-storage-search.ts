import type { GoApiRegistry } from './schema.js'

type Package = GoApiRegistry['packages'][string]
type Uploads = NonNullable<Package['uploads']>
type FilesystemUploads = Extract<Uploads, { directoryEnv: string }>
type S3Uploads = Extract<Uploads, { kind: 's3' }>
type Search = NonNullable<Package['search']>
type RemoteSearch = Extract<Search, { apiKeyEnv: string }>

type Selection = {
  uploadPackage: string | undefined
  searchPackage: string | undefined
  uploads: Package['uploads']
  mirror: { filesystem: FilesystemUploads; s3: S3Uploads } | undefined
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
  let mirror: Selection['mirror']
  if (uploads && 'filesystem' in uploads) {
    const filesystem = registry.packages[uploads.filesystem]?.uploads
    const s3 = registry.packages[uploads.s3]?.uploads
    if (!filesystem || !('directoryEnv' in filesystem) || !s3 || !('bucketEnv' in s3)) {
      throw new Error('Go mirrored uploads require filesystem and S3 provider definitions.')
    }
    mirror = { filesystem, s3 }
  }
  if (search && 'database' in search && search.database !== database) {
    throw new Error(
      `Go search provider ${searchPackage} requires ${search.database} as the selected database.`,
    )
  }
  return { uploadPackage, searchPackage, uploads, mirror, search }
}

function isRemote(search?: Search): search is RemoteSearch {
  return search !== undefined && 'apiKeyEnv' in search
}

async function uploadWiring(
  uploads: FilesystemUploads | S3Uploads,
  readTemplate: (name: string) => Promise<string>,
  alias: string,
  variable: string,
): Promise<string> {
  const settings =
    'directoryEnv' in uploads
      ? (await readTemplate('uploads_filesystem.go')).replaceAll(
          '{{UPLOAD_DIRECTORY_ENV}}',
          uploads.directoryEnv,
        )
      : (await readTemplate('uploads_s3.go'))
          .replaceAll('{{UPLOAD_BUCKET_ENV}}', uploads.bucketEnv)
          .replaceAll('{{UPLOAD_PREFIX_ENV}}', uploads.prefixEnv)
          .replaceAll('{{UPLOAD_REGION_ENV}}', uploads.regionEnv)
          .replaceAll('{{UPLOAD_ENDPOINT_ENV}}', uploads.endpointEnv)
          .replaceAll('{{UPLOAD_PATH_STYLE_ENV}}', uploads.pathStyleEnv)
          .replaceAll('{{UPLOAD_ACCESS_KEY_ENV}}', uploads.accessKeyEnv)
          .replaceAll('{{UPLOAD_SECRET_KEY_ENV}}', uploads.secretKeyEnv)
          .replaceAll('{{UPLOAD_SESSION_TOKEN_ENV}}', uploads.sessionTokenEnv)
  return settings.replaceAll('{{UPLOAD_ALIAS}}', alias).replaceAll('{{UPLOAD_PROVIDER}}', variable)
}

export async function goStorageSearchWiring(
  module: string,
  { uploads, mirror, search }: Selection,
  readTemplate: (name: string) => Promise<string>,
): Promise<{
  imports: string
  remote: boolean
  uploadsSetup: string
  searchSetup: string
  searchHelpers: string
}> {
  const remote = isRemote(search)
  const imports: string[] = [
    uploads && `\tuploadsbackend "${module}/${uploads.path}"\n`,
    search && `\tsearchbackend "${module}/${search.path}"\n`,
  ].filter((value) => value !== undefined)
  let uploadsSetup = ''
  if (mirror) {
    imports.push(`\tuploadsfilesystem "${module}/${mirror.filesystem.path}"\n`)
    imports.push(`\tuploadss3 "${module}/${mirror.s3.path}"\n`)
    uploadsSetup =
      (await uploadWiring(mirror.filesystem, readTemplate, 'uploadsfilesystem', 'localUploads')) +
      (await uploadWiring(mirror.s3, readTemplate, 'uploadss3', 'remoteUploads')) +
      (await readTemplate('uploads_mirror.go'))
  } else if (uploads && !('filesystem' in uploads)) {
    uploadsSetup =
      (await uploadWiring(uploads, readTemplate, 'uploadsbackend', 'uploadProvider')) +
      '\tconfig.Uploads = uploadProvider\n'
  }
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
    imports: imports.join(''),
    remote,
    uploadsSetup,
    searchSetup,
    searchHelpers: remote ? '\n' + (await readTemplate('search_remote.go')) : '',
  }
}

export function goStorageSearchEnvironment({ uploads, mirror, search }: Selection): string[] {
  const lines: string[] = []
  const filesystem =
    mirror?.filesystem ?? (uploads && 'directoryEnv' in uploads ? uploads : undefined)
  const s3 = mirror?.s3 ?? (uploads && 'bucketEnv' in uploads ? uploads : undefined)
  if (filesystem) {
    lines.push(
      '',
      '# Optional writable directory for filesystem uploads.',
      `${filesystem.directoryEnv}=`,
    )
  }
  if (s3) {
    lines.push(
      '',
      '# S3 requires a private bucket and an application-specific key prefix.',
      ...[
        s3.bucketEnv,
        s3.prefixEnv,
        s3.regionEnv,
        s3.endpointEnv,
        s3.pathStyleEnv,
        s3.accessKeyEnv,
        s3.secretKeyEnv,
        s3.sessionTokenEnv,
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
